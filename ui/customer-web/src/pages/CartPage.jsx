import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../state/AuthContext';
import { useCart } from '../state/CartContext';
import { useState } from 'react';

export default function CartPage() {
  const { user } = useAuth();
  const { items, restaurantId, total, removeItem, clearCart } = useCart();
  const [address, setAddress] = useState('221B Baker Street');
  const [msg, setMsg] = useState('');
  const navigate = useNavigate();

  async function checkout() {
    setMsg('');
    try {
      const payload = {
        customerId: user.id,
        restaurantId,
        deliveryAddress: address,
        items: items.map((x) => ({
          menuItemId: x.id,
          name: x.name,
          price: x.price,
          quantity: x.qty,
        })),
      };

      const order = await api.placeOrder(payload);
      clearCart();
      setMsg(`Order placed: ${order.id}`);
      navigate('/orders');
    } catch (err) {
      setMsg(`Checkout failed: ${String(err.message || err)}`);
    }
  }

  return (
    <section>
      <div className="hero">
        <h1>Your Cart</h1>
        <p className="muted">Validate order-service and payment-service behavior from the UI.</p>
      </div>

      {items.length === 0 ? (
        <p>No items in cart.</p>
      ) : (
        <div className="list">
          {items.map((x) => (
            <article className="card" key={x.id}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong>{x.name}</strong>
                <span>${(x.price * x.qty).toFixed(2)}</span>
              </div>
              <p className="muted">Qty: {x.qty}</p>
              <button className="btn btn-muted" onClick={() => removeItem(x.id)}>
                Remove
              </button>
            </article>
          ))}

          <article className="card">
            <h3>Total: ${total.toFixed(2)}</h3>
            <label>
              Delivery address
              <input value={address} onChange={(e) => setAddress(e.target.value)} />
            </label>
            <div className="row" style={{ marginTop: '0.6rem' }}>
              <button className="btn btn-primary" onClick={checkout}>Place order</button>
              <button className="btn btn-muted" onClick={clearCart}>Clear</button>
            </div>
          </article>
        </div>
      )}

      {msg && <p>{msg}</p>}
    </section>
  );
}
