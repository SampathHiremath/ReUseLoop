import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, RefreshCw, Search, SlidersHorizontal, X } from 'lucide-react';
import { fetchCategories, fetchResources } from '../api/resources';
import ResourceCard from '../components/ResourceCard';
import { useAuth } from '../context/AuthContext';
import { CONDITION_OPTIONS, SHARING_TYPE_OPTIONS } from '../utils/resourceMeta';

export default function ExploreResourcesPage() {
  const { isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [categories, setCategories] = useState([]);
  const [resources, setResources] = useState([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const activeCategory = searchParams.get('category') || '';
  const activeSharing = searchParams.get('sharing_type') || '';
  const activeCondition = searchParams.get('condition') || '';
  const activeOrdering = searchParams.get('ordering') || '-created_at';
  const activePage = Number(searchParams.get('page') || 1);

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => {});
  }, []);

  const loadResources = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page: activePage,
        ordering: activeOrdering,
      };
      const search = searchParams.get('search');
      if (search) params.search = search;
      if (activeCategory) params.category = activeCategory;
      if (activeSharing) params.sharing_type = activeSharing;
      if (activeCondition) params.condition = activeCondition;

      const data = await fetchResources(params);
      setResources(data.results || []);
      setCount(data.count || 0);
    } catch {
      setError('Could not load resources right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [searchParams, activeCategory, activeSharing, activeCondition, activeOrdering, activePage]);

  useEffect(() => {
    loadResources();
  }, [loadResources]);

  function updateFilter(key, value) {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    updateFilter('search', searchInput.trim());
  }

  function clearFilters() {
    setSearchInput('');
    setSearchParams({});
  }

  const hasFilters = Boolean(
    searchParams.get('search') || activeCategory || activeSharing || activeCondition
  );
  const totalPages = Math.max(1, Math.ceil(count / 12));

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-[#12372A]">Explore Resources</h1>
          <p className="mt-1 text-sm text-[#5B6B63]">
            Discover reusable electronics, furniture, raw materials, tools, and surplus supplies near you.
          </p>
        </div>
        {isAuthenticated && (
          <Link
            to="/resources/new"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#12372A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1B4D3A]"
          >
            <Plus className="h-4 w-4" />
            List a Resource
          </Link>
        )}
      </div>

      {/* Search & Filter Bar */}
      <div className="mt-6 space-y-4 rounded-2xl border border-[#CFE0D5] bg-white p-4 shadow-sm">
        <form onSubmit={handleSearchSubmit} className="flex flex-wrap gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B6B63]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search wooden boards, monitors, chairs, city..."
              className="w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#12372A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1B4D3A]"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B6B63]">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters:
          </span>

          <select
            value={activeCategory}
            onChange={(e) => updateFilter('category', e.target.value)}
            className="rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3 py-2 text-xs font-medium text-[#1F2924] outline-none focus:border-[#2E7D5B]"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            value={activeSharing}
            onChange={(e) => updateFilter('sharing_type', e.target.value)}
            className="rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3 py-2 text-xs font-medium text-[#1F2924] outline-none focus:border-[#2E7D5B]"
          >
            <option value="">All Sharing Types</option>
            {SHARING_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={activeCondition}
            onChange={(e) => updateFilter('condition', e.target.value)}
            className="rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3 py-2 text-xs font-medium text-[#1F2924] outline-none focus:border-[#2E7D5B]"
          >
            <option value="">All Conditions</option>
            {CONDITION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={activeOrdering}
            onChange={(e) => updateFilter('ordering', e.target.value)}
            className="ml-auto rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3 py-2 text-xs font-medium text-[#1F2924] outline-none focus:border-[#2E7D5B]"
          >
            <option value="-created_at">Newest First</option>
            <option value="price">Price: Low to High</option>
            <option value="-price">Price: High to Low</option>
            <option value="-views_count">Most Popular</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
            >
              <X className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Results Header */}
      <div className="mt-6 flex items-center justify-between text-sm text-[#5B6B63]">
        <span>{loading ? 'Loading resources...' : `${count} resource${count === 1 ? '' : 's'} available`}</span>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[260px] items-center justify-center gap-2 text-sm text-[#5B6B63]">
          <RefreshCw className="h-4 w-4 animate-spin text-[#2E7D5B]" />
          Loading marketplace...
        </div>
      ) : resources.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[#CFE0D5] bg-white p-14 text-center">
          <h2 className="text-lg font-bold text-[#12372A]">No matching resources found</h2>
          <p className="mt-1 text-sm text-[#5B6B63]">
            {hasFilters
              ? 'Try clearing or widening your search filters.'
              : 'Be the first to share an unused resource with the community!'}
          </p>
          {isAuthenticated && (
            <Link
              to="/resources/new"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#12372A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1B4D3A]"
            >
              <Plus className="h-4 w-4" />
              List a Resource
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {resources.map((item) => (
              <ResourceCard key={item.id} resource={item} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={activePage <= 1}
                onClick={() => updateFilter('page', String(activePage - 1))}
                className="rounded-xl border border-[#CFE0D5] bg-white px-4 py-2 text-sm font-medium text-[#12372A] disabled:opacity-40"
              >
                Previous
              </button>
              <span className="px-3 text-sm text-[#5B6B63]">
                Page {activePage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={activePage >= totalPages}
                onClick={() => updateFilter('page', String(activePage + 1))}
                className="rounded-xl border border-[#CFE0D5] bg-white px-4 py-2 text-sm font-medium text-[#12372A] disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}
