import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Edit3,
  Eye,
  MapPin,
  Package,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { extractApiError } from '../api/client';
import { createExchange } from '../api/exchanges';
import { deleteResource, fetchResourceDetail } from '../api/resources';
import { useAuth } from '../context/AuthContext';
import {
  formatPriceLabel,
  getSharingBadgeClass,
  getStatusBadgeClass,
} from '../utils/resourceMeta';

export default function ResourceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [resource, setResource] = useState(null);
  const [activeImage, setActiveImage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  // Request exchange form state
  const [reqQty, setReqQty] = useState(1);
  const [reqPurpose, setReqPurpose] = useState('');
  const [pickupDate, setPickupDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [requesting, setRequesting] = useState(false);
  const [reqError, setReqError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    fetchResourceDetail(id)
      .then((data) => {
        setResource(data);
        setActiveImage(data.images?.[0]?.image || '');
      })
      .catch((err) => {
        setError(extractApiError(err, 'Resource not found.'));
      })
      .finally(() => setLoading(false));
  }, [id]);

  async function handleRequestExchange(e) {
    e.preventDefault();
    setRequesting(true);
    setReqError('');
    try {
      const created = await createExchange({
        resource: resource.id,
        quantity: Number(reqQty),
        exchange_type: resource.sharing_type,
        purpose: reqPurpose.trim(),
        expected_pickup_date: pickupDate || null,
        expected_return_date: returnDate || null,
      });
      navigate(`/exchanges/${created.id}`);
    } catch (err) {
      setReqError(extractApiError(err, 'Could not submit exchange request.'));
    } finally {
      setRequesting(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm('Are you sure you want to delete this resource listing?')) return;
    setDeleting(true);
    setError('');
    try {
      await deleteResource(resource.id);
      navigate('/my-resources', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Could not delete this resource.'));
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-2 text-sm text-muted">
        <RefreshCw className="h-4 w-4 animate-spin text-emerald-brand" />
        Loading resource details...
      </div>
    );
  }

  if (!resource) {
    return (
      <main className="mx-auto max-w-xl px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-forest">Resource Unavailable</h1>
        <p className="mt-2 text-sm text-muted">{error || 'This listing may have been removed.'}</p>
        <Link
          to="/resources"
          className="mt-6 inline-block rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white"
        >
          Back to Marketplace
        </Link>
      </main>
    );
  }

  const locationParts = [resource.location, resource.city, resource.district, resource.state, resource.postal_code].filter(Boolean);

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <Link
        to="/resources"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-forest"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Marketplace
      </Link>

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mt-5 grid gap-8 lg:grid-cols-12">
        {/* Image Gallery */}
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-sage-border bg-white">
            <div className="aspect-[4/3] bg-sage">
              {activeImage ? (
                <img
                  src={activeImage}
                  alt={resource.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-emerald-brand/70">
                  <Package className="h-14 w-14" />
                  <span className="text-sm font-medium">No photographs attached</span>
                </div>
              )}
            </div>
            {resource.images?.length > 1 && (
              <div className="flex gap-2 overflow-x-auto border-t border-sage p-3">
                {resource.images.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActiveImage(img.image)}
                    className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2 ${
                      activeImage === img.image ? 'border-forest' : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={img.image} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <section className="mt-6 rounded-2xl border border-sage-border bg-white p-6">
            <h2 className="text-base font-bold text-forest">Description</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted">
              {resource.description}
            </p>
          </section>
        </div>

        {/* Details & Actions */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-sage-border bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${getSharingBadgeClass(resource.sharing_type)}`}>
                {resource.sharing_type_display}
              </span>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusBadgeClass(resource.availability_status)}`}>
                {resource.availability_status_display}
              </span>
              {resource.listing_status !== 'approved' && (
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusBadgeClass(resource.listing_status)}`}>
                  {resource.listing_status_display}
                </span>
              )}
            </div>

            <h1 className="mt-4 text-2xl font-extrabold text-forest">{resource.title}</h1>
            <p className="mt-1 text-sm font-medium text-emerald-brand">{resource.category_name}</p>

            <div className="mt-4 rounded-xl bg-canvas p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted">
                Exchange Terms
              </p>
              <p className="mt-1 text-2xl font-extrabold text-forest">
                {formatPriceLabel(resource)}
              </p>
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border border-sage p-3">
                <dt className="text-xs text-muted">Condition</dt>
                <dd className="mt-0.5 font-semibold text-charcoal">{resource.condition_display}</dd>
              </div>
              <div className="rounded-xl border border-sage p-3">
                <dt className="text-xs text-muted">Available Quantity</dt>
                <dd className="mt-0.5 font-semibold text-charcoal">
                  {resource.quantity_available} / {resource.quantity_total} {resource.unit}
                </dd>
              </div>
              {resource.brand && (
                <div className="col-span-2 rounded-xl border border-sage p-3">
                  <dt className="text-xs text-muted">Brand / Manufacturer</dt>
                  <dd className="mt-0.5 font-semibold text-charcoal">{resource.brand}</dd>
                </div>
              )}
            </dl>

            <div className="mt-5 space-y-2 border-t border-sage pt-4 text-xs text-muted">
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-emerald-brand" />
                <span>{locationParts.join(', ')}</span>
              </p>
              {!resource.show_exact_address && !resource.can_manage && (
                <p className="pl-6 text-[11px] italic">
                  Exact pickup address is kept private until an exchange is accepted.
                </p>
              )}
              <p className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-emerald-brand" />
                <span>{resource.views_count} views</span>
              </p>
            </div>

            {resource.can_manage ? (
              <div className="mt-6 flex gap-3">
                <Link
                  to={`/resources/${resource.id}/edit`}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-light"
                >
                  <Edit3 className="h-4 w-4" />
                  Edit Listing
                </Link>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </button>
              </div>
            ) : !isAuthenticated ? (
              <Link
                to="/login"
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white hover:bg-forest-light"
              >
                Sign In to Request This Resource
              </Link>
            ) : resource.availability_status !== 'available' || resource.quantity_available < 1 ? (
              <div className="mt-6 rounded-xl bg-amber-50 p-3.5 text-center text-xs font-medium text-amber-800">
                This resource is currently unavailable or fully reserved.
              </div>
            ) : (
              <form onSubmit={handleRequestExchange} className="mt-6 space-y-3 border-t border-sage pt-5">
                <h2 className="text-sm font-bold text-forest">Request This Resource</h2>
                {reqError && (
                  <p className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                    {reqError}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-charcoal">Quantity *</label>
                    <input
                      type="number"
                      min="1"
                      max={resource.quantity_available}
                      value={reqQty}
                      onChange={(e) => setReqQty(e.target.value)}
                      required
                      className="mt-1 w-full rounded-xl border border-sage-border bg-canvas px-3 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-charcoal">Pickup Date</label>
                    <input
                      type="date"
                      value={pickupDate}
                      onChange={(e) => setPickupDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-sage-border bg-canvas px-3 py-2 text-sm outline-none"
                    />
                  </div>
                </div>
                {(resource.sharing_type === 'borrow' || resource.sharing_type === 'rental') && (
                  <div>
                    <label className="block text-xs font-medium text-charcoal">
                      Expected Return Date *
                    </label>
                    <input
                      type="date"
                      value={returnDate}
                      onChange={(e) => setReturnDate(e.target.value)}
                      required
                      className="mt-1 w-full rounded-xl border border-sage-border bg-canvas px-3 py-2 text-sm outline-none"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-charcoal">
                    Why do you need this? *
                  </label>
                  <textarea
                    rows={2}
                    value={reqPurpose}
                    onChange={(e) => setReqPurpose(e.target.value)}
                    required
                    placeholder="Briefly explain your intended reuse..."
                    className="mt-1 w-full rounded-xl border border-sage-border bg-canvas px-3 py-2 text-sm outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={requesting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  {requesting ? 'Submitting Request...' : 'Submit Exchange Request'}
                </button>
                <p className="text-[11px] text-muted">
                  Final rental or transfer fees are calculated securely on the backend.
                </p>
              </form>
            )}
          </div>

          {/* Provider Card */}
          <div className="rounded-2xl border border-sage-border bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Shared By
            </p>
            <div className="mt-3 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sage font-bold text-forest">
                {resource.organization_name ? (
                  <Building2 className="h-5 w-5 text-emerald-brand" />
                ) : (
                  resource.provider_name?.charAt(0)?.toUpperCase() || 'P'
                )}
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-sm font-bold text-forest">
                  {resource.organization_name || resource.provider_name}
                  {resource.organization_verified && (
                    <ShieldCheck className="h-4 w-4 text-emerald-brand" />
                  )}
                </p>
                <p className="text-xs text-muted">
                  {[resource.provider_city, resource.provider_state].filter(Boolean).join(', ') || 'Community Member'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
