import { createContext, useContext, useMemo, useState } from 'react';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    const raw = localStorage.getItem('cartItems');
    return raw ? JSON.parse(raw) : [];
  });

  const [restaurantId, setRestaurantId] = useState(() => localStorage.getItem('cartRestaurantId') || '');

  function persist(nextItems, nextRestaurantId) {
    setItems(nextItems);
    setRestaurantId(nextRestaurantId || '');
    localStorage.setItem('cartItems', JSON.stringify(nextItems));
    localStorage.setItem('cartRestaurantId', nextRestaurantId || '');
  }

  function addToCart(restaurant, menuItem) {
    const nextRestaurantId = restaurant.id;
    const effectiveItems = restaurantId && restaurantId !== nextRestaurantId ? [] : items;

    const existing = effectiveItems.find((x) => x.id === menuItem.id);
    let nextItems;
    if (existing) {
      nextItems = effectiveItems.map((x) =>
        x.id === menuItem.id ? { ...x, qty: x.qty + 1 } : x
      );
    } else {
      nextItems = [
        ...effectiveItems,
        {
          id: menuItem.id,
          name: menuItem.name,
          price: menuItem.price,
          qty: 1,
        },
      ];
    }

    persist(nextItems, nextRestaurantId);
  }

  function removeItem(id) {
    const next = items.filter((x) => x.id !== id);
    persist(next, next.length ? restaurantId : '');
  }

  function clearCart() {
    persist([], '');
  }

  const total = items.reduce((sum, x) => sum + x.price * x.qty, 0);

  const value = useMemo(
    () => ({ items, restaurantId, total, addToCart, removeItem, clearCart }),
    [items, restaurantId, total]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
