import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { wsTracking } from '../lib/api';

export default function TrackingPage() {
  const { orderId } = useParams();
  const [events, setEvents] = useState([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!orderId) return;

    const ws = wsTracking(orderId);
    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onerror = () => setConnected(false);
    ws.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data);
        setEvents((prev) => [data, ...prev].slice(0, 25));
      } catch {
        setEvents((prev) => [{ raw: evt.data }, ...prev].slice(0, 25));
      }
    };

    return () => ws.close();
  }, [orderId]);

  const statusText = useMemo(() => (connected ? 'Live stream connected' : 'Disconnected'), [connected]);

  return (
    <section>
      <div className="hero">
        <h1>Live Tracking</h1>
        <p className="muted">Order: {orderId}</p>
        <p className="status">{statusText}</p>
      </div>

      <div className="list">
        {events.length === 0 && <p className="muted">No tracking events yet. Update delivery status to see events here.</p>}
        {events.map((evt, idx) => (
          <article className="card" key={`${idx}-${evt.status || 'event'}`}>
            <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{JSON.stringify(evt, null, 2)}</pre>
          </article>
        ))}
      </div>
    </section>
  );
}
