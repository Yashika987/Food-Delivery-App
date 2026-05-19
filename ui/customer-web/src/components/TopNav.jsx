import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../state/AuthContext';
import { useCart } from '../state/CartContext';

export default function TopNav() {
  const { user, logout } = useAuth();
  const { items } = useCart();
  const navigate = useNavigate();

  return (
    <header className="top-nav">
      <div className="top-nav-inner">
        <Link to="/" className="brand">DineFlow</Link>
        <nav className="nav-links">
          {user ? (
            <>
              <Link to="/">Discover</Link>
              <Link to="/orders">My Orders</Link>
              {user.role === 'RESTAURANT_OWNER' && <Link to="/owner">Owner</Link>}
              {user.role === 'DRIVER' && <Link to="/driver">Driver</Link>}
              <Link className="accent" to="/cart">Cart ({items.length})</Link>
              <button
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
              >
                Logout
              </button>
            </>
          ) : (
            <Link to="/login">Login</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
