import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  Package,
  RefreshCw,
} from 'lucide-react';
import { extractApiError } from '../api/client';
import {
  cancelExchange,
  fetchExchangeDetail,
  updateExchangeStatus,
} from '../api/exchanges';

const ACTION_META = {
  accepted: { label: 'Accept & Reserve Stock', style: 'bg-forest text-white hover:bg-forest-light' },
  rejected: { label: 'Reject Request', style: 'border border-red-200 text-red-700 hover:bg-red-50' },
  reserved: { label: 'Confirm Reserved', style: 'bg-sage text-forest hover:bg-sage-border' },
  ready_for_pickup: { label: 'Mark Ready for Pickup', style: 'bg-forest text-white hover:bg-forest-light' },
  in_transit: { label: 'Mark Handed Over / In Transit', style: 'bg-forest text-white hover:bg-forest-light' },
  received: { label: 'Confirm Receipt', style: 'bg-emerald-brand text-white hover:bg-forest' },
  ongoing: { label: 'Mark Ongoing Use', style: 'bg-sage text-forest hover:bg-sage-border' },
  return_pending: { label: 'Initiate Return', style: 'bg-amber-600 text-white hover:bg-amber-700' },
  returned: { label: 'Confirm Return (Restore Stock)', style: 'bg-emerald-brand text-white hover:bg-forest' },
  completed: { label: 'Mark Exchange Completed', style: 'bg-forest text-lime-brand hover:bg-forest-light' },
  cancelled: { label: 'Cancel Exchange', style: 'border border-red-200 text-red-700 hover:bg-red-50' },
};

export default function ExchangeDetailPage() {
  const { id } = useParams();
  const [exchange, setExchange] = useState(null);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadExchange = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchExchangeDetail(id);
      setExchange(data);
    } catch (err) {
      setError(extractApiError(err, 'Could not load exchange details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadExchange();
  }, [loadExchange]);

  async function handleAction(targetStatus) {
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const updated =
        targetStatus === 'cancelled'
          ? await cancelExchange(exchange.id, note.trim() || 'Cancelled by participant.')
          : await updateExchangeStatus(exchange.id, targetStatus, note.trim());
      setExchange(updated);
      setNote('');
      setSuccess(`Exchange status updated to ${updated.status_display}.`);
    } catch (err) {
      setError(extractApiError(err, 'Could not update exchange status.'));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-2 text-sm text-muted">
        <RefreshCw className="h-4 w-4 animate-spin text-emerald-brand" />
        Loading exchange...
      </div>
    );
  }

  if (!exchange) {
    return (
      <main className="mx-auto max-w-xl px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-forest">Exchange Not Found</h1>
        <p className="mt-2 text-sm text-muted">{error || 'You may not have access to this exchange.'}</p>
        <Link to="/exchanges" className="mt-5 inline-block rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white">
          Back to Exchanges
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <Link
        to="/exchanges"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-forest"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Exchanges
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-12">
        {/* Main Exchange Card */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-sage-border bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-forest px-3 py-1 text-xs font-bold text-lime-brand">
                {exchange.status_display}
              </span>
              <span className="text-xs font-medium text-muted">
                Exchange #{exchange.id} &bull; Your role: <strong className="capitalize text-charcoal">{exchange.viewer_role}</strong>
              </span>
            </div>

            <Link to={`/resources/${exchange.resource}`} className="mt-3 block text-2xl font-extrabold text-forest hover:underline">
              {exchange.resource_title}
            </Link>
            <p className="text-sm font-medium text-emerald-brand">
              {exchange.exchange_type_display} &bull; {exchange.resource_city}, {exchange.resource_state}
            </p>

            <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-canvas p-3">
                <dt className="text-xs text-muted">Quantity</dt>
                <dd className="mt-0.5 flex items-center gap-1 font-bold text-charcoal">
                  <Package className="h-4 w-4 text-emerald-brand" />
                  {exchange.quantity} {exchange.resource_unit}
                </dd>
              </div>
              <div className="rounded-xl bg-canvas p-3">
                <dt className="text-xs text-muted">Calculated Amount</dt>
                <dd className="mt-0.5 font-bold text-forest">
                  {Number(exchange.calculated_amount) > 0
                    ? `₹${Number(exchange.calculated_amount).toLocaleString('en-IN')}`
                    : 'FREE'}
                </dd>
              </div>
              <div className="rounded-xl bg-canvas p-3">
                <dt className="text-xs text-muted">Provider</dt>
                <dd className="mt-0.5 font-semibold text-charcoal">{exchange.provider_name}</dd>
              </div>
              <div className="rounded-xl bg-canvas p-3">
                <dt className="text-xs text-muted">Requester</dt>
                <dd className="mt-0.5 font-semibold text-charcoal">{exchange.requester_name}</dd>
              </div>
              {exchange.expected_pickup_date && (
                <div className="rounded-xl bg-canvas p-3">
                  <dt className="text-xs text-muted">Expected Pickup</dt>
                  <dd className="mt-0.5 flex items-center gap-1 font-semibold text-charcoal">
                    <Calendar className="h-3.5 w-3.5 text-emerald-brand" />
                    {exchange.expected_pickup_date}
                  </dd>
                </div>
              )}
              {exchange.expected_return_date && (
                <div className="rounded-xl bg-canvas p-3">
                  <dt className="text-xs text-muted">Expected Return</dt>
                  <dd className="mt-0.5 flex items-center gap-1 font-semibold text-charcoal">
                    <Calendar className="h-3.5 w-3.5 text-amber-600" />
                    {exchange.expected_return_date}
                  </dd>
                </div>
              )}
            </dl>

            <div className="mt-4 rounded-xl border border-sage p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Purpose</p>
              <p className="mt-1 text-sm text-charcoal">{exchange.purpose}</p>
            </div>

            {exchange.reservation && (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-sage px-4 py-3 text-xs font-medium text-forest">
                <Lock className="h-4 w-4 text-emerald-brand" />
                Inventory Reservation: <strong>{exchange.reservation.quantity_reserved} {exchange.resource_unit}</strong> &bull; Status: <strong>{exchange.reservation.status_display}</strong>
              </div>
            )}
          </div>

          {/* Action Panel */}
          {exchange.allowed_transitions?.length > 0 && (
            <div className="rounded-2xl border border-sage-border bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-forest">Available Actions</h2>
              {success && (
                <div className="mt-3 flex items-center gap-2 rounded-xl bg-sage p-3 text-sm text-forest">
                  <CheckCircle2 className="h-4 w-4 text-emerald-brand" />
                  {success}
                </div>
              )}
              {error && (
                <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional note or handover instructions..."
                className="mt-4 w-full rounded-xl border border-sage-border bg-canvas px-3.5 py-2.5 text-sm outline-none focus:border-emerald-brand focus:bg-white"
              />

              <div className="mt-4 flex flex-wrap gap-2.5">
                {exchange.allowed_transitions.map((target) => {
                  const meta = ACTION_META[target] || {
                    label: target,
                    style: 'bg-forest text-white',
                  };
                  return (
                    <button
                      key={target}
                      type="button"
                      disabled={submitting}
                      onClick={() => handleAction(target)}
                      className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-60 ${meta.style}`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Status Timeline */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-sage-border bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 text-base font-bold text-forest">
              <Clock className="h-4 w-4 text-emerald-brand" />
              Exchange Timeline
            </h2>
            <ol className="mt-5 space-y-4 border-l-2 border-sage pl-5">
              {exchange.status_history?.map((entry) => (
                <li key={entry.id} className="relative">
                  <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white bg-emerald-brand" />
                  <p className="text-xs font-bold uppercase tracking-wide text-forest">
                    {entry.to_status.replaceAll('_', ' ')}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">{entry.note}</p>
                  <p className="mt-1 text-[11px] text-muted/80">
                    {entry.changed_by_name} &bull; {new Date(entry.created_at).toLocaleString()}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </main>
  );
}
