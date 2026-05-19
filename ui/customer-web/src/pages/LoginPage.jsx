import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../state/AuthContext';

export default function LoginPage() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    email: '',
    password: '',
    name: '',
    role: 'CUSTOMER',
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const { login, register } = useAuth();
  const navigate = useNavigate();

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
      } else {
        await register({
          email: form.email,
          password: form.password,
          name: form.name,
          role: form.role,
        });
      }
      navigate('/');
    } catch (err) {
      setMsg(err.message || 'Authentication failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="form-box">
      <div className="hero">
        <h1>Welcome to DineFlow</h1>
        <p className="muted">Sign in and simulate full delivery workflows locally.</p>
      </div>

      <div className="row" style={{ marginBottom: '0.8rem' }}>
        <button className={mode === 'login' ? 'btn btn-primary' : 'btn btn-muted'} onClick={() => setMode('login')}>
          Login
        </button>
        <button className={mode === 'register' ? 'btn btn-primary' : 'btn btn-muted'} onClick={() => setMode('register')}>
          Register
        </button>
      </div>

      <form onSubmit={onSubmit} className="list">
        {mode === 'register' && (
          <input
            placeholder="Full name"
            value={form.name}
            onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
            required
          />
        )}
        <input
          type="email"
          placeholder="Email"
          value={form.email}
          onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))}
          required
        />
        <input
          type="password"
          placeholder="Password"
          value={form.password}
          onChange={(e) => setForm((s) => ({ ...s, password: e.target.value }))}
          required
        />
        {mode === 'register' && (
          <select value={form.role} onChange={(e) => setForm((s) => ({ ...s, role: e.target.value }))}>
            <option value="CUSTOMER">Customer</option>
            <option value="RESTAURANT_OWNER">Restaurant Owner</option>
            <option value="DRIVER">Driver</option>
          </select>
        )}
        <button disabled={busy} className="btn btn-primary" type="submit">
          {busy ? 'Please wait...' : mode === 'login' ? 'Login' : 'Create account'}
        </button>
      </form>

      {msg && <p style={{ color: '#8b2e16' }}>{msg}</p>}
    </section>
  );
}
