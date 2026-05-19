import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from '../state/AuthContext';
import OrderCard from '../components/OrderCard';

export default function OrdersPage() {
  const { user } = useAuth();

  const { data, isLoading, error } = useQuery({
    queryKey: ['orders', user?.id],
    queryFn: () => api.myOrders(user.id),
    enabled: Boolean(user?.id),
  });

  return (
    <section>
      <div className="hero">
        <h1>My Orders</h1>
        <p className="muted">Observe order state changes while you test events and workflows.</p>
      </div>

      {isLoading && <p>Loading orders...</p>}
      {error && <p>Failed to load orders: {String(error.message || error)}</p>}

      <div className="list">
        {(data || []).map((order) => (
          <OrderCard key={order.id} order={order} />
        ))}
      </div>
    </section>
  );
}
