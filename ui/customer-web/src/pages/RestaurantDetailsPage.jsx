import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useCart } from '../state/CartContext';

export default function RestaurantDetailsPage() {
  const { id } = useParams();
  const { addToCart } = useCart();
  const { data, isLoading, error } = useQuery({
    queryKey: ['restaurant', id],
    queryFn: () => api.restaurant(id),
    enabled: Boolean(id),
  });

  if (isLoading) return <p>Loading menu...</p>;
  if (error) return <p>Failed to load restaurant: {String(error.message || error)}</p>;

  const menu = data?.menu || [];

  return (
    <section>
      <div className="hero">
        <h1>{data?.name || 'Restaurant'}</h1>
        <p className="muted">{data?.address?.city || ''}</p>
      </div>

      <div className="grid">
        {menu.map((item) => (
          <article className="card" key={item.id}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h3>{item.name}</h3>
              <span className="pill">${Number(item.price).toFixed(2)}</span>
            </div>
            <p className="muted">{item.description || 'Chef special'}</p>
            <button className="btn btn-primary" onClick={() => addToCart(data, item)}>
              Add to cart
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
