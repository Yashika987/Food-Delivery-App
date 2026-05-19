import { Link } from 'react-router-dom';

export default function OrderCard({ order }) {
  return (
    <article className="card">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <strong>Order {order.id?.slice(0, 8)}</strong>
        <span className="status">{order.status}</span>
      </div>
      <p className="muted">Restaurant: {order.restaurantId}</p>
      <p>Total: ${Number(order.totalAmount || 0).toFixed(2)}</p>
      <div className="row">
        <Link className="btn btn-muted" to={`/tracking/${order.id}`}>Track</Link>
      </div>
    </article>
  );
}
