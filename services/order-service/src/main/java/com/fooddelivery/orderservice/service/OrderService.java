package com.fooddelivery.orderservice.service;

import com.fooddelivery.orderservice.dto.CreateOrderRequest;
import com.fooddelivery.orderservice.dto.OrderItemRequest;
import com.fooddelivery.orderservice.model.Order;
import com.fooddelivery.orderservice.model.OrderItem;
import com.fooddelivery.orderservice.model.OrderStatus;
import com.fooddelivery.orderservice.repository.OrderRepository;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;

@Service
public class OrderService {

    private final OrderRepository orderRepository;
    private final KafkaTemplate<String, Object> kafkaTemplate;

    // Valid state transitions
    private static final Map<OrderStatus, Set<OrderStatus>> VALID_TRANSITIONS = Map.of(
        OrderStatus.PLACED, Set.of(OrderStatus.ACCEPTED, OrderStatus.CANCELLED),
        OrderStatus.ACCEPTED, Set.of(OrderStatus.PREPARING, OrderStatus.REJECTED),
        OrderStatus.PREPARING, Set.of(OrderStatus.READY),
        OrderStatus.READY, Set.of(OrderStatus.PICKED_UP),
        OrderStatus.PICKED_UP, Set.of(OrderStatus.DELIVERED)
    );

    public OrderService(OrderRepository orderRepository, KafkaTemplate<String, Object> kafkaTemplate) {
        this.orderRepository = orderRepository;
        this.kafkaTemplate = kafkaTemplate;
    }

    @Transactional
    public Order createOrder(CreateOrderRequest request) {
        Order order = new Order();
        order.setCustomerId(request.getCustomerId());
        order.setRestaurantId(request.getRestaurantId());
        order.setDeliveryAddress(request.getDeliveryAddress());
        order.setDeliveryLat(request.getDeliveryLat());
        order.setDeliveryLng(request.getDeliveryLng());
        order.setNotes(request.getNotes());

        List<OrderItem> mappedItems = request.getItems().stream().map(this::toOrderItem).toList();
        order.setItems(mappedItems);

        // Calculate total from items
        BigDecimal total = order.getItems().stream()
            .map(item -> item.getPrice().multiply(BigDecimal.valueOf(item.getQuantity())))
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        order.setTotalAmount(total);
        order.setStatus(OrderStatus.PLACED);

        // Link items to order
        for (OrderItem item : order.getItems()) {
            item.setOrder(order);
        }

        Order saved = orderRepository.save(order);

        // Publish event
        publishEvent("order.placed", saved);

        return saved;
    }

    private OrderItem toOrderItem(OrderItemRequest requestItem) {
        OrderItem item = new OrderItem();
        item.setMenuItemId(requestItem.getMenuItemId());
        item.setName(requestItem.getName());
        item.setPrice(requestItem.getPrice());
        item.setQuantity(requestItem.getQuantity());
        return item;
    }

    public Optional<Order> getOrder(UUID orderId) {
        return orderRepository.findById(orderId);
    }

    public List<Order> getCustomerOrders(UUID customerId) {
        return orderRepository.findByCustomerIdOrderByCreatedAtDesc(customerId);
    }

    @Transactional
    public Order updateStatus(UUID orderId, OrderStatus newStatus) {
        Order order = orderRepository.findById(orderId)
            .orElseThrow(() -> new NoSuchElementException("Order not found"));

        Set<OrderStatus> allowed = VALID_TRANSITIONS.getOrDefault(order.getStatus(), Set.of());
        if (!allowed.contains(newStatus)) {
            throw new IllegalStateException(
                "Cannot transition from " + order.getStatus() + " to " + newStatus
            );
        }

        order.setStatus(newStatus);
        Order saved = orderRepository.save(order);

        // Publish status change event
        String topic = "order." + newStatus.name().toLowerCase();
        publishEvent(topic, saved);

        return saved;
    }

    @Transactional
    public Order assignDriver(UUID orderId, UUID driverId) {
        Order order = orderRepository.findById(orderId)
            .orElseThrow(() -> new NoSuchElementException("Order not found"));

        order.setDriverId(driverId);
        return orderRepository.save(order);
    }

    private void publishEvent(String topic, Order order) {
        Map<String, Object> event = new HashMap<>();
        event.put("orderId", order.getId().toString());
        event.put("customerId", order.getCustomerId().toString());
        event.put("restaurantId", order.getRestaurantId());
        event.put("status", order.getStatus().name());
        event.put("totalAmount", order.getTotalAmount());

        if (order.getDriverId() != null) {
            event.put("driverId", order.getDriverId().toString());
        }

        kafkaTemplate.send(topic, order.getId().toString(), event);
    }
}
