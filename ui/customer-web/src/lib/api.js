const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost';

async function request(path, options = {}) {
  const token = localStorage.getItem('accessToken');
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed: ${res.status}`);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) return res.json();
  return res.text();
}

export const api = {
  login: (payload) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  register: (payload) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  restaurants: () => request('/api/restaurants/'),
  restaurant: (id) => request(`/api/restaurants/${id}`),
  createRestaurant: (payload) => request('/api/restaurants/', { method: 'POST', body: JSON.stringify(payload) }),
  addMenuItem: (restaurantId, payload) => request(`/api/restaurants/${restaurantId}/menu`, { method: 'POST', body: JSON.stringify(payload) }),
  setRestaurantStatus: (restaurantId, payload) => request(`/api/restaurants/${restaurantId}/status`, { method: 'PATCH', body: JSON.stringify(payload) }),
  placeOrder: (payload) => request('/api/orders/', { method: 'POST', body: JSON.stringify(payload) }),
  myOrders: (customerId) => request(`/api/orders/my?customerId=${customerId}`),
  updateDriverLocation: (driverId, payload) => request(`/api/delivery/drivers/${driverId}/location`, { method: 'PATCH', body: JSON.stringify(payload) }),
  updateDeliveryStatus: (deliveryId, payload) => request(`/api/delivery/deliveries/${deliveryId}/status`, { method: 'PATCH', body: JSON.stringify(payload) }),
};

export function wsTracking(orderId) {
  const wsBase = API_BASE.replace('http://', 'ws://').replace('https://', 'wss://');
  return new WebSocket(`${wsBase}/ws/tracking/${orderId}`);
}
