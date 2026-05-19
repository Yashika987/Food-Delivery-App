const API_BASE = process.env.API_BASE_URL || 'http://localhost';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });

  const text = await res.text();
  const data = safeJson(text);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${path}: ${text}`);
  }
  return data;
}

function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function ensureUser({ email, password, name, role }) {
  try {
    const created = await request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name, role }),
    });
    return created.user;
  } catch {
    const logged = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    return logged.user;
  }
}

async function main() {
  console.log('Seeding demo users...');

  const customer = await ensureUser({
    email: 'customer@demo.local',
    password: 'Pass@123',
    name: 'Demo Customer',
    role: 'CUSTOMER',
  });

  const owner = await ensureUser({
    email: 'owner@demo.local',
    password: 'Pass@123',
    name: 'Demo Owner',
    role: 'RESTAURANT_OWNER',
  });

  const driver = await ensureUser({
    email: 'driver@demo.local',
    password: 'Pass@123',
    name: 'Demo Driver',
    role: 'DRIVER',
  });

  console.log('Seeding restaurants and menu...');

  const restaurantA = await request('/api/restaurants/', {
    method: 'POST',
    body: JSON.stringify({
      owner_id: owner.id,
      name: 'Spice Harbor',
      address: {
        street: '42 Market Road',
        city: 'Bangalore',
        state: 'KA',
        zip: '560001',
        lat: 12.9716,
        lng: 77.5946,
      },
      cuisine_type: ['Indian', 'Street Food'],
      is_open: true,
    }),
  });

  const restaurantB = await request('/api/restaurants/', {
    method: 'POST',
    body: JSON.stringify({
      owner_id: owner.id,
      name: 'Lakeview Bites',
      address: {
        street: '7 Horizon Ave',
        city: 'Bangalore',
        state: 'KA',
        zip: '560048',
        lat: 12.9352,
        lng: 77.6245,
      },
      cuisine_type: ['Continental', 'Healthy'],
      is_open: true,
    }),
  });

  const menuSeeds = [
    { restaurantId: restaurantA.id, name: 'Paneer Kathi Roll', price: 5.99, category: 'Rolls' },
    { restaurantId: restaurantA.id, name: 'Chili Garlic Noodles', price: 6.49, category: 'Noodles' },
    { restaurantId: restaurantB.id, name: 'Grilled Chicken Bowl', price: 7.99, category: 'Bowls' },
    { restaurantId: restaurantB.id, name: 'Avocado Citrus Salad', price: 6.29, category: 'Salads' },
  ];

  for (const item of menuSeeds) {
    await request(`/api/restaurants/${item.restaurantId}/menu`, {
      method: 'POST',
      body: JSON.stringify({
        name: item.name,
        price: item.price,
        category: item.category,
      }),
    });
  }

  console.log('Seed complete. Demo credentials:');
  console.log('customer@demo.local / Pass@123');
  console.log('owner@demo.local / Pass@123');
  console.log('driver@demo.local / Pass@123');
  console.log('Created users:', { customerId: customer.id, ownerId: owner.id, driverId: driver.id });
}

main().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
