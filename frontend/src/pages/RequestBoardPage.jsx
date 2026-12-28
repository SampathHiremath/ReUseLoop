import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  HandHeart,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  Search,
  Send,
  X,
} from 'lucide-react';
import { extractApiError } from '../api/client';
import { fetchResourceRequests, respondToResourceRequest } from '../api/matching';
import { fetchCategories, fetchMyResources } from '../api/resources';
import { useAuth } from '../context/AuthContext';
import { SHARING_TYPE_OPTIONS } from '../utils/resourceMeta';

export default function RequestBoardPage() {
  const { isAuthenticated, user } = useAuth();
  const [categories, setCategories] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sharingFilter, setSharingFilter] = useState('');

  // Respond modal state
  const [activeRequest, setActiveRequest] = useState(null);
  const [myResources, setMyResources] = useState([]);
  const [selectedResourceId, setSelectedResourceId] = useState('');
  const [offeredQty, setOfferedQty] = useState(1);
  const [offerMessage, setOfferMessage] = useState('');
  const [submittingOffer, setSubmittingOffer] = useState(false);

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => {});
  }, []);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (categoryFilter) params.category = categoryFilter;
      if (sharingFilter) params.preferred_sharing_type = sharingFilter;
      const data = await fetchResourceRequests(params);
      setRequests(data.results || []);
    } catch {
      setError('Could not load resource requests.');
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, sharingFilter]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  async function openRespondModal(reqItem) {
    setActiveRequest(reqItem);
    setError('');
    setSuccessMsg('');
    setOfferMessage('');
    setOfferedQty(Math.max(1, reqItem.quantity_required));
    try {
      const data = await fetchMyResources();
      const available = (data.results || []).filter(
        (r) => r.listing_status === 'approved' && r.availability_status === 'available' && r.quantity_available > 0
      );
      setMyResources(available);
      setSelectedResourceId(available[0] ? String(available[0].id) : '');
    } catch {
      setMyResources([]);
    }
  }

  async function handleSendOffer(e) {
    e.preventDefault();
    if (!activeRequest || !selectedResourceId) return;
    setSubmittingOffer(true);
    setError('');
    try {
      await respondToResourceRequest(activeRequest.id, {
        resource: Number(selectedResourceId),
        offered_quantity: Number(offeredQty),
        message: offerMessage.trim(),
      });
      setSuccessMsg(`Offer sent for "${activeRequest.title}".`);
      setActiveRequest(null);
      loadRequests();
    } catch (err) {
      setError(extractApiError(err, 'Could not submit your offer.'));
    } finally {
      setSubmittingOffer(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-forest">Resource Request Board</h1>
          <p className="mt-1 text-sm text-muted">
            Two-way resource discovery — browse what students, NGOs, startups, and workshops need right now.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {isAuthenticated && (
            <Link
              to="/recommended"
              className="inline-flex items-center gap-1.5 rounded-xl border border-sage-border bg-sage px-4 py-2.5 text-sm font-semibold text-forest hover:bg-sage-border"
            >
              View Smart Matches
            </Link>
          )}
          <Link
            to="/requests/new"
            className="inline-flex items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-light"
          >
            <Plus className="h-4 w-4" />
            Post What You Need
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 flex flex-wrap gap-3 rounded-2xl border border-sage-border bg-white p-4 shadow-sm">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search keyboards, wooden boards, office chairs..."
            className="w-full rounded-xl border border-sage-border bg-canvas py-2.5 pl-10 pr-4 text-sm outline-none focus:border-emerald-brand focus:bg-white"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-sage-border bg-canvas px-3 py-2 text-xs font-medium text-charcoal outline-none"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
        <select
          value={sharingFilter}
          onChange={(e) => setSharingFilter(e.target.value)}
          className="rounded-xl border border-sage-border bg-canvas px-3 py-2 text-xs font-medium text-charcoal outline-none"
        >
          <option value="">All Sharing Types</option>
          <option value="any">Any Sharing Type</option>
          {SHARING_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {successMsg && (
        <div className="mt-4 rounded-xl border border-sage-border bg-sage p-3.5 text-sm font-medium text-forest">
          {successMsg}
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[240px] items-center justify-center gap-2 text-sm text-muted">
          <RefreshCw className="h-4 w-4 animate-spin text-emerald-brand" />
          Loading request board...
        </div>
      ) : requests.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-sage-border bg-white p-14 text-center">
          <HandHeart className="mx-auto h-10 w-10 text-emerald-brand" />
          <h2 className="mt-3 text-lg font-bold text-forest">No open requests yet</h2>
          <p className="mt-1 text-sm text-muted">
            Post what you need and ReUseLoop&apos;s matching engine will find compatible resources.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {requests.map((item) => (
            <article
              key={item.id}
              className="flex flex-col rounded-2xl border border-sage-border bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                <span className="truncate text-emerald-brand">{item.category_name}</span>
                <span className="rounded-full bg-sage px-2.5 py-0.5 text-forest">
                  {item.status_display}
                </span>
              </div>

              <h2 className="mt-2 text-lg font-bold text-forest">{item.title}</h2>
              <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-muted">
                {item.description}
              </p>

              <div className="mt-4 space-y-1.5 text-xs text-muted">
                <p className="flex items-center gap-1.5">
                  <Package className="h-3.5 w-3.5 text-emerald-brand" />
                  <span>
                    Needs <strong className="text-charcoal">{item.quantity_required} {item.unit}</strong> &bull; {item.preferred_sharing_type_display}
                  </span>
                </p>
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-emerald-brand" />
                  <span>{[item.city, item.state].filter(Boolean).join(', ')}</span>
                </p>
                {item.required_by_date && (
                  <p className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-emerald-brand" />
                    <span>Needed by {item.required_by_date}</span>
                  </p>
                )}
              </div>

              <div className="mt-auto flex items-center justify-between border-t border-sage pt-4 text-xs">
                <div>
                  <p className="font-semibold text-charcoal">
                    {item.organization_name || item.requester_name}
                  </p>
                  <p className="text-muted">
                    {Number(item.max_budget) > 0 ? `Max ₹${Number(item.max_budget).toLocaleString('en-IN')}` : 'Free / No budget'}
                    {item.response_count > 0 ? ` • ${item.response_count} offer(s)` : ''}
                  </p>
                </div>

                {isAuthenticated && user?.id !== item.requester ? (
                  <button
                    type="button"
                    onClick={() => openRespondModal(item)}
                    className="inline-flex items-center gap-1 rounded-xl bg-forest px-3 py-2 font-semibold text-white hover:bg-forest-light"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Offer
                  </button>
                ) : (
                  <span className="text-[11px] font-medium text-muted">
                    {user?.id === item.requester ? 'Your Request' : 'Sign in to offer'}
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Respond Modal */}
      {activeRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-sage-border bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-forest">Offer a Resource</h2>
              <button
                type="button"
                onClick={() => setActiveRequest(null)}
                className="rounded-lg p-1 text-muted hover:bg-canvas"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-muted">
              Responding to: <strong className="text-charcoal">{activeRequest.title}</strong>
            </p>

            {myResources.length === 0 ? (
              <div className="mt-5 rounded-xl bg-canvas p-4 text-center text-xs text-muted">
                You don&apos;t have any approved available listings yet.
                <Link
                  to="/resources/new"
                  className="mt-3 block font-semibold text-emerald-brand hover:underline"
                >
                  + List a Resource First
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSendOffer} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-charcoal">Select Your Resource</label>
                  <select
                    value={selectedResourceId}
                    onChange={(e) => setSelectedResourceId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-sage-border bg-canvas px-3 py-2 text-sm outline-none"
                    required
                  >
                    {myResources.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title} ({r.quantity_available} {r.unit} available)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-charcoal">Offered Quantity</label>
                  <input
                    type="number"
                    min="1"
                    value={offeredQty}
                    onChange={(e) => setOfferedQty(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-sage-border bg-canvas px-3 py-2 text-sm outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-charcoal">Message (Optional)</label>
                  <textarea
                    rows={3}
                    value={offerMessage}
                    onChange={(e) => setOfferMessage(e.target.value)}
                    placeholder="Share pickup availability or condition details..."
                    className="mt-1 w-full rounded-xl border border-sage-border bg-canvas px-3 py-2 text-sm outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingOffer}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  {submittingOffer ? 'Sending Offer...' : 'Send Offer'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
