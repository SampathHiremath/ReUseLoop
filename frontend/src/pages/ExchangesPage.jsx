import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Package, RefreshCw, Repeat } from 'lucide-react';
import { fetchExchanges } from '../api/exchanges';

const STATUS_STYLES = {
  pending: 'bg-amber-50 text-amber-800',
  accepted: 'bg-sky-50 text-sky-800',
  reserved: 'bg-sky-50 text-sky-800',
  ready_for_pickup: 'bg-indigo-50 text-indigo-800',
  in_transit: 'bg-purple-50 text-purple-800',
  received: 'bg-sage text-forest',
  ongoing: 'bg-sage text-emerald-brand',
  return_pending: 'bg-amber-50 text-amber-800',
  returned: 'bg-sage text-emerald-brand',
  completed: 'bg-forest text-lime-brand',
  rejected: 'bg-red-50 text-red-700',
  cancelled: 'bg-slate-100 text-slate-600',
};

export default function ExchangesPage() {
  const [tab, setTab] = useState('incoming');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadExchanges = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchExchanges({ role: tab });
      setItems(data.results || []);
    } catch {
      setError('Could not load exchanges.');
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    loadExchanges();
  }, [loadExchanges]);

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div>
        <h1 className="text-3xl font-extrabold text-forest">Exchanges &amp; Reservations</h1>
        <p className="mt-1 text-sm text-muted">
          Track incoming requests for your resources, outgoing requests you submitted, inventory reservations, and returns.
        </p>
      </div>

      <div className="mt-6 flex gap-2 border-b border-sage-border pb-3">
        <button
          type="button"
          onClick={() => setTab('incoming')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'incoming' ? 'bg-forest text-white' : 'bg-white text-muted hover:text-forest'
          }`}
        >
          Incoming Requests (Provider)
        </button>
        <button
          type="button"
          onClick={() => setTab('outgoing')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'outgoing' ? 'bg-forest text-white' : 'bg-white text-muted hover:text-forest'
          }`}
        >
          My Requests (Requester)
        </button>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[240px] items-center justify-center gap-2 text-sm text-muted">
          <RefreshCw className="h-4 w-4 animate-spin text-emerald-brand" />
          Loading exchanges...
        </div>
      ) : items.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-sage-border bg-white p-14 text-center">
          <Repeat className="mx-auto h-10 w-10 text-emerald-brand" />
          <h2 className="mt-3 text-lg font-bold text-forest">
            No {tab === 'incoming' ? 'incoming' : 'outgoing'} exchanges yet
          </h2>
          <p className="mt-1 text-sm text-muted">
            {tab === 'incoming'
              ? 'When requesters ask for your resources, they will appear here for approval.'
              : 'Explore the marketplace and request a resource to start an exchange.'}
          </p>
          <Link
            to="/resources"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white"
          >
            Explore Resources
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {items.map((ex) => (
            <Link
              key={ex.id}
              to={`/exchanges/${ex.id}`}
              className="flex flex-col gap-4 rounded-2xl border border-sage-border bg-white p-5 transition hover:border-emerald-brand hover:shadow-sm sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[ex.status] || 'bg-slate-100 text-slate-700'}`}>
                    {ex.status_display}
                  </span>
                  <span className="text-xs font-medium text-emerald-brand">
                    {ex.exchange_type_display}
                  </span>
                  <span className="text-xs text-muted">Exchange #{ex.id}</span>
                </div>
                <h2 className="text-lg font-bold text-forest">{ex.resource_title}</h2>
                <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Package className="h-3.5 w-3.5 text-emerald-brand" />
                    {ex.quantity} {ex.resource_unit}
                  </span>
                  <span>
                    {tab === 'incoming' ? `From: ${ex.requester_name}` : `Provider: ${ex.provider_name}`}
                  </span>
                  {ex.expected_pickup_date && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-emerald-brand" />
                      Pickup: {ex.expected_pickup_date}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                <span className="text-sm font-bold text-forest">
                  {Number(ex.calculated_amount) > 0
                    ? `₹${Number(ex.calculated_amount).toLocaleString('en-IN')}`
                    : 'FREE'}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-brand">
                  Manage
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
