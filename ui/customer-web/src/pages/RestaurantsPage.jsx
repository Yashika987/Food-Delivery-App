import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import RestaurantCard from '../components/RestaurantCard';

export default function RestaurantsPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['restaurants'],
    queryFn: api.restaurants,
  });

  return (
    <section>
      <div className="hero">
        <h1>Choose Your Next Meal</h1>
        <p className="muted">One frontend, many microservices, full DevOps playground.</p>
      </div>

      {isLoading && <p>Loading restaurants...</p>}
      {error && <p>Failed to load restaurants: {String(error.message || error)}</p>}

      <div className="grid">
        {(data || []).map((restaurant) => (
          <RestaurantCard key={restaurant.id} restaurant={restaurant} />
        ))}
      </div>
    </section>
  );
}
