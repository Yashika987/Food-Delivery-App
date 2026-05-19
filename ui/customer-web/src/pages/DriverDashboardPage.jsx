import { useState } from 'react';
import { useAuth } from '../state/AuthContext';
import { api } from '../lib/api';

export default function DriverDashboardPage() {
  const { user } = useAuth();
  const [loc, setLoc] = useState({ lat: '12.9716', lng: '77.5946' });
  const [delivery, setDelivery] = useState({ deliveryId: '', status: 'IN_TRANSIT' });
  const [msg, setMsg] = useState('');

  async function sendLocation() {
    setMsg('');
    try {
      await api.updateDriverLocation(user.id, {
        lat: Number(loc.lat),
        lng: Number(loc.lng),
      });
      setMsg('Location updated');
    } catch (err) {
      setMsg(`Location update failed: ${String(err.message || err)}`);
    }
  }

  async function updateStatus() {
    setMsg('');
    try {
      await api.updateDeliveryStatus(delivery.deliveryId, { status: delivery.status });
      setMsg('Delivery status updated and pushed to tracking stream');
    } catch (err) {
      setMsg(`Status update failed: ${String(err.message || err)}`);
    }
  }

  return (
    <section>
      <div className="hero">
        <h1>Driver Dashboard</h1>
        <p className="muted">Update GPS and delivery status to test real-time tracking.</p>
      </div>

      <div className="grid">
        <article className="card">
          <h3>Driver Location</h3>
          <div className="list">
            <input
              value={loc.lat}
              onChange={(e) => setLoc((s) => ({ ...s, lat: e.target.value }))}
              placeholder="Latitude"
            />
            <input
              value={loc.lng}
              onChange={(e) => setLoc((s) => ({ ...s, lng: e.target.value }))}
              placeholder="Longitude"
            />
            <button className="btn btn-primary" onClick={sendLocation}>Send Location</button>
          </div>
        </article>

        <article className="card">
          <h3>Delivery Status</h3>
          <div className="list">
            <input
              value={delivery.deliveryId}
              onChange={(e) => setDelivery((s) => ({ ...s, deliveryId: e.target.value }))}
              placeholder="Delivery ID"
            />
            <select
              value={delivery.status}
              onChange={(e) => setDelivery((s) => ({ ...s, status: e.target.value }))}
            >
              <option value="ASSIGNED">ASSIGNED</option>
              <option value="PICKED_UP">PICKED_UP</option>
              <option value="IN_TRANSIT">IN_TRANSIT</option>
              <option value="DELIVERED">DELIVERED</option>
            </select>
            <button className="btn btn-primary" onClick={updateStatus}>Update Status</button>
          </div>
        </article>
      </div>

      {msg && <p>{msg}</p>}
    </section>
  );
}
