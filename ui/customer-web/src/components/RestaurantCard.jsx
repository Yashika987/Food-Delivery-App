import { Link } from 'react-router-dom';

export default function RestaurantCard({ restaurant }) {
  return (
    <article className="card">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h3>{restaurant.name}</h3>
        <span className="pill">{restaurant.is_open ? 'Open' : 'Closed'}</span>
      </div>
      <p>{restaurant.address?.city || 'Unknown city'}</p>
      <p className="muted">Cuisine: {(restaurant.cuisine_type || []).join(', ') || 'N/A'}</p>
      <div className="row">
        <Link className="btn btn-primary" to={`/restaurants/${restaurant.id}`}>View Menu</Link>
      </div>
    </article>
  );
}
