import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, Eye, Package, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { extractApiError } from '../api/client';
import { deleteResource, fetchMyResources } from '../api/resources';
import { formatPriceLabel, getStatusBadgeClass } from '../utils/resourceMeta';

export default function MyResourcesPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMine = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchMyResources();
      setItems(data.results || []);
    } catch (err) {
      setError(extractApiError(err, 'Could not load your resources.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMine();
  }, [loadMine]);

  async function handleDelete(id) {
    if (!window.confirm('Delete this resource listing permanently?')) return;
    setError('');
    try {
      await deleteResource(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(extractApiError(err, 'Could not delete resource.'));
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#12372A]">My Resources</h1>
          <p className="text-sm text-[#5B6B63]">
            Manage your listed unused resources, photos, stock quantities, and availability.
          </p>
        </div>
        <Link
          to="/resources/new"
          className="inline-flex items-center gap-2 rounded-xl bg-[#12372A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1B4D3A]"
        >
          <Plus className="h-4 w-4" />
          Add Resource
        </Link>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[240px] items-center justify-center gap-2 text-sm text-[#5B6B63]">
          <RefreshCw className="h-4 w-4 animate-spin text-[#2E7D5B]" />
          Loading your inventory...
        </div>
      ) : items.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[#CFE0D5] bg-white p-14 text-center">
          <Package className="mx-auto h-10 w-10 text-[#2E7D5B]" />
          <h2 className="mt-3 text-lg font-bold text-[#12372A]">No resources listed yet</h2>
          <p className="mt-1 text-sm text-[#5B6B63]">
            Share unused items, tools, books, furniture, or surplus materials to help others reuse them.
          </p>
          <Link
            to="/resources/new"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#12372A] px-5 py-2.5 text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            Create First Listing
          </Link>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-[#CFE0D5] bg-white shadow-sm">
          <table className="min-w-full divide-y divide-[#E6EFE9] text-left text-sm">
            <thead className="bg-[#F6F8F5] text-xs font-semibold uppercase tracking-wide text-[#5B6B63]">
              <tr>
                <th className="px-4 py-3.5">Resource</th>
                <th className="px-4 py-3.5">Sharing</th>
                <th className="px-4 py-3.5">Stock</th>
                <th className="px-4 py-3.5">Availability</th>
                <th className="px-4 py-3.5">Moderation</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6EFE9]">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-[#F6F8F5]/60">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-14 shrink-0 overflow-hidden rounded-lg bg-[#E6EFE9]">
                        {item.primary_image ? (
                          <img src={item.primary_image} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[#2E7D5B]">
                            <Package className="h-4 w-4" />
                          </div>
                        )}
                      </div>
                      <div>
                        <Link
                          to={`/resources/${item.id}`}
                          className="font-semibold text-[#12372A] hover:underline"
                        >
                          {item.title}
                        </Link>
                        <p className="text-xs text-[#5B6B63]">{item.category_name}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    <p className="font-medium text-[#1F2924]">{item.sharing_type_display}</p>
                    <p className="text-[#2E7D5B]">{formatPriceLabel(item)}</p>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#1F2924]">
                    {item.quantity_available} / {item.quantity_total} {item.unit}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${getStatusBadgeClass(item.availability_status)}`}>
                      {item.availability_status_display}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${getStatusBadgeClass(item.listing_status)}`}>
                      {item.listing_status_display}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <Link
                        to={`/resources/${item.id}`}
                        className="rounded-lg p-1.5 text-[#5B6B63] hover:bg-[#E6EFE9] hover:text-[#12372A]"
                        title="View"
                      >
                        <Eye className="h-4 w-4" />
                      </Link>
                      <Link
                        to={`/resources/${item.id}/edit`}
                        className="rounded-lg p-1.5 text-[#5B6B63] hover:bg-[#E6EFE9] hover:text-[#12372A]"
                        title="Edit"
                      >
                        <Edit3 className="h-4 w-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
