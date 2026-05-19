import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from '../state/AuthContext';

export default function OwnerDashboardPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [restaurantForm, setRestaurantForm] = useState({
    name: 'Spice Harbor',
    city: 'Bangalore',
    cuisine: 'Indian,Street Food',
  });
  const [menuForm, setMenuForm] = useState({
    name: 'Paneer Roll',
    price: '4.99',
    category: 'Wraps',
  });
  const [msg, setMsg] = useState('');

  const restaurantsQ = useQuery({
    queryKey: ['owner-restaurants', user?.id],
    queryFn: api.restaurants,
  });

  const owned = useMemo(
    () => (restaurantsQ.data || []).filter((r) => r.owner_id === user.id),
    [restaurantsQ.data, user.id]
  );

  async function createRestaurant() {
    setMsg('');
    try {
      await api.createRestaurant({
        owner_id: user.id,
        name: restaurantForm.name,
        address: {
          street: 'Demo Street 1',
          city: restaurantForm.city,
          state: 'KA',
          zip: '560001',
          lat: 12.9716,
          lng: 77.5946,
        },
        cuisine_type: restaurantForm.cuisine.split(',').map((x) => x.trim()),
        is_open: true,
      });
      setMsg('Restaurant created');
      qc.invalidateQueries({ queryKey: ['owner-restaurants', user.id] });
    } catch (err) {
      setMsg(`Create failed: ${String(err.message || err)}`);
    }
  }

  async function addItem(restaurantId) {
    setMsg('');
    try {
      await api.addMenuItem(restaurantId, {
        name: menuForm.name,
        price: Number(menuForm.price),
        category: menuForm.category,
      });
      setMsg('Menu item added');
      qc.invalidateQueries({ queryKey: ['owner-restaurants', user.id] });
    } catch (err) {
      setMsg(`Add item failed: ${String(err.message || err)}`);
    }
  }

  async function toggleOpen(restaurant) {
    setMsg('');
    try {
      await api.setRestaurantStatus(restaurant.id, { is_open: !restaurant.is_open });
      qc.invalidateQueries({ queryKey: ['owner-restaurants', user.id] });
    } catch (err) {
      setMsg(`Status update failed: ${String(err.message || err)}`);
    }
  }

  return (
    <section>
      <div className="hero">
        <h1>Owner Dashboard</h1>
        <p className="muted">Create restaurants, manage status, and add menu items locally.</p>
      </div>

      <article className="card" style={{ marginBottom: '1rem' }}>
        <h3>Create Restaurant</h3>
        <div className="list">
          <input
            value={restaurantForm.name}
            onChange={(e) => setRestaurantForm((s) => ({ ...s, name: e.target.value }))}
            placeholder="Restaurant name"
          />
          <input
            value={restaurantForm.city}
            onChange={(e) => setRestaurantForm((s) => ({ ...s, city: e.target.value }))}
            placeholder="City"
          />
          <input
            value={restaurantForm.cuisine}
            onChange={(e) => setRestaurantForm((s) => ({ ...s, cuisine: e.target.value }))}
            placeholder="Cuisine list"
          />
          <button className="btn btn-primary" onClick={createRestaurant}>Create</button>
        </div>
      </article>

      <div className="grid">
        {(owned || []).map((restaurant) => (
          <article className="card" key={restaurant.id}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h3>{restaurant.name}</h3>
              <span className="pill">{restaurant.is_open ? 'Open' : 'Closed'}</span>
            </div>
            <p className="muted">{restaurant.address?.city}</p>
            <div className="row" style={{ marginBottom: '0.6rem' }}>
              <button className="btn btn-muted" onClick={() => toggleOpen(restaurant)}>
                Toggle Open
              </button>
            </div>

            <div className="list">
              <input
                value={menuForm.name}
                onChange={(e) => setMenuForm((s) => ({ ...s, name: e.target.value }))}
                placeholder="Menu item name"
              />
              <input
                value={menuForm.price}
                onChange={(e) => setMenuForm((s) => ({ ...s, price: e.target.value }))}
                placeholder="Price"
              />
              <input
                value={menuForm.category}
                onChange={(e) => setMenuForm((s) => ({ ...s, category: e.target.value }))}
                placeholder="Category"
              />
              <button className="btn btn-primary" onClick={() => addItem(restaurant.id)}>
                Add Menu Item
              </button>
            </div>
          </article>
        ))}
      </div>

      {restaurantsQ.isLoading && <p>Loading restaurants...</p>}
      {msg && <p>{msg}</p>}
    </section>
  );
}
