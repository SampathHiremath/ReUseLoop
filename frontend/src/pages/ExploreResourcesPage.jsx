import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  LocateFixed,
  Map as MapIcon,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { fetchCategories, fetchResourceLocations, fetchResources } from '../api/resources';
import ResourceCard from '../components/ResourceCard';
import ResourceMap from '../components/ResourceMap';
import { useAuth } from '../context/AuthContext';
import { CONDITION_OPTIONS, SHARING_TYPE_OPTIONS } from '../utils/resourceMeta';

const RADIUS_OPTIONS = ['5', '10', '25', '50', '100'];

export default function ExploreResourcesPage() {
  const { isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [categories, setCategories] = useState([]);
  const [locationStats, setLocationStats] = useState({ cities: [], states: [] });
  const [resources, setResources] = useState([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [geoMessage, setGeoMessage] = useState('');
  const [viewMode, setViewMode] = useState('list');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const activeCategory = searchParams.get('category') || '';
  const activeSharing = searchParams.get('sharing_type') || '';
  const activeCondition = searchParams.get('condition') || '';
  const activeOrdering = searchParams.get('ordering') || '-created_at';
  const activeCity = searchParams.get('city') || '';
  const activeDistrict = searchParams.get('district') || '';
  const activeState = searchParams.get('state') || '';
  const activePostal = searchParams.get('postal_code') || '';
  const activeMinPrice = searchParams.get('min_price') || '';
  const activeMaxPrice = searchParams.get('max_price') || '';
  const activeMinQty = searchParams.get('min_quantity') || '';
  const activeIsFree = searchParams.get('is_free') || '';
  const activeLat = searchParams.get('lat') || '';
  const activeLng = searchParams.get('lng') || '';
  const activeRadius = searchParams.get('max_distance_km') || '';
  const activePage = Number(searchParams.get('page') || 1);

  const userCoords =
    activeLat && activeLng
      ? { lat: Number(activeLat), lng: Number(activeLng) }
      : null;

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => {});
    fetchResourceLocations().then(setLocationStats).catch(() => {});
  }, []);

  const loadResources = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page: activePage,
        ordering: activeOrdering,
      };
      const keys = [
        'search',
        'category',
        'sharing_type',
        'condition',
        'city',
        'district',
        'state',
        'postal_code',
        'min_price',
        'max_price',
        'min_quantity',
        'is_free',
        'lat',
        'lng',
        'max_distance_km',
      ];
      keys.forEach((k) => {
        const val = searchParams.get(k);
        if (val) params[k] = val;
      });

      const data = await fetchResources(params);
      setResources(data.results || []);
      setCount(data.count || 0);
    } catch {
      setError('Could not load resources right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [searchParams, activePage, activeOrdering]);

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

  function handleUseMyLocation() {
    setGeoMessage('');
    if (!navigator.geolocation) {
      setGeoMessage('Geolocation is not supported in your browser.');
      return;
    }
    setGeoMessage('Requesting your location...');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const next = new URLSearchParams(searchParams);
        next.set('lat', position.coords.latitude.toFixed(6));
        next.set('lng', position.coords.longitude.toFixed(6));
        next.set('ordering', 'distance');
        next.delete('page');
        setSearchParams(next);
        setGeoMessage('Sorted by distance from your current location.');
      },
      () => {
        setGeoMessage('Location access was denied. You can still filter by city, district, state, or postal code.');
      },
      { timeout: 10000 }
    );
  }

  function clearLocationFilter() {
    const next = new URLSearchParams(searchParams);
    next.delete('lat');
    next.delete('lng');
    next.delete('max_distance_km');
    if (next.get('ordering') === 'distance') next.set('ordering', '-created_at');
    setSearchParams(next);
    setGeoMessage('');
  }

  function clearFilters() {
    setSearchInput('');
    setGeoMessage('');
    setSearchParams({});
  }

  const hasFilters = Boolean(
    searchParams.get('search') ||
      activeCategory ||
      activeSharing ||
      activeCondition ||
      activeCity ||
      activeDistrict ||
      activeState ||
      activePostal ||
      activeMinPrice ||
      activeMaxPrice ||
      activeMinQty ||
      activeIsFree ||
      userCoords
  );
  const totalPages = Math.max(1, Math.ceil(count / 12));

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-forest">Explore Resources</h1>
          <p className="mt-1 text-sm text-muted">
            Discover reusable electronics, furniture, raw materials, tools, and surplus supplies near you.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {/* List / Map View Toggle */}
          <div className="inline-flex rounded-xl border border-sage-border bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'list' ? 'bg-forest text-white' : 'text-muted hover:text-forest'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'map' ? 'bg-forest text-white' : 'text-muted hover:text-forest'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Map
            </button>
          </div>

          {isAuthenticated && (
            <Link
              to="/resources/new"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-forest-light"
            >
              <Plus className="h-4 w-4" />
              List a Resource
            </Link>
          )}
        </div>
      </div>

      {/* Search & Filter Panel */}
      <div className="mt-6 space-y-4 rounded-2xl border border-sage-border bg-white p-4 shadow-sm">
        <form onSubmit={handleSearchSubmit} className="flex flex-wrap gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, category, brand, city, postal code..."
              className="w-full rounded-xl border border-sage-border bg-canvas py-2.5 pl-10 pr-4 text-sm outline-none focus:border-emerald-brand focus:bg-white"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-forest-light"
          >
            Search
          </button>
          <button
            type="button"
            onClick={handleUseMyLocation}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sage-border bg-sage px-3.5 py-2.5 text-xs font-semibold text-forest transition hover:bg-sage-border"
          >
            <LocateFixed className="h-4 w-4 text-emerald-brand" />
            Near Me
          </button>
        </form>

        {geoMessage && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-sage px-3 py-2 text-xs text-forest">
            <span>{geoMessage}</span>
            {userCoords && (
              <button
                type="button"
                onClick={clearLocationFilter}
                className="font-semibold text-emerald-brand hover:underline"
              >
                Clear GPS
              </button>
            )}
          </div>
        )}

        {/* Primary Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters:
          </span>

          <select
            value={activeCategory}
            onChange={(e) => updateFilter('category', e.target.value)}
            className="rounded-xl border border-sage-border bg-canvas px-3 py-2 text-xs font-medium text-charcoal outline-none focus:border-emerald-brand"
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
            className="rounded-xl border border-sage-border bg-canvas px-3 py-2 text-xs font-medium text-charcoal outline-none focus:border-emerald-brand"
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
            className="rounded-xl border border-sage-border bg-canvas px-3 py-2 text-xs font-medium text-charcoal outline-none focus:border-emerald-brand"
          >
            <option value="">All Conditions</option>
            {CONDITION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {userCoords && (
            <select
              value={activeRadius}
              onChange={(e) => updateFilter('max_distance_km', e.target.value)}
              className="rounded-xl border border-emerald-brand bg-sage px-3 py-2 text-xs font-semibold text-forest outline-none"
            >
              <option value="">Any Distance</option>
              {RADIUS_OPTIONS.map((km) => (
                <option key={km} value={km}>
                  Within {km} km
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setShowAdvanced((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-xl border border-sage-border px-3 py-2 text-xs font-semibold text-forest hover:bg-canvas"
          >
            More Filters
            {showAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>

          <select
            value={activeOrdering}
            onChange={(e) => updateFilter('ordering', e.target.value)}
            className="ml-auto rounded-xl border border-sage-border bg-canvas px-3 py-2 text-xs font-medium text-charcoal outline-none focus:border-emerald-brand"
          >
            <option value="-created_at">Newest First</option>
            {userCoords && <option value="distance">Closest First</option>}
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

        {/* Advanced Filters Drawer */}
        {showAdvanced && (
          <div className="grid gap-3 border-t border-sage pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              value={activeCity}
              list="reuseloop-cities"
              onChange={(e) => updateFilter('city', e.target.value)}
              placeholder="City (e.g., Bengaluru)"
              className="rounded-xl border border-sage-border bg-canvas px-3 py-2 text-xs outline-none focus:border-emerald-brand focus:bg-white"
            />
            <datalist id="reuseloop-cities">
              {locationStats.cities.map((c) => (
                <option key={`${c.city}-${c.state}`} value={c.city} />
              ))}
            </datalist>

            <input
              type="text"
              value={activeDistrict}
              onChange={(e) => updateFilter('district', e.target.value)}
              placeholder="District"
              className="rounded-xl border border-sage-border bg-canvas px-3 py-2 text-xs outline-none focus:border-emerald-brand focus:bg-white"
            />

            <input
              type="text"
              value={activeState}
              list="reuseloop-states"
              onChange={(e) => updateFilter('state', e.target.value)}
              placeholder="State"
              className="rounded-xl border border-sage-border bg-canvas px-3 py-2 text-xs outline-none focus:border-emerald-brand focus:bg-white"
            />
            <datalist id="reuseloop-states">
              {locationStats.states.map((s) => (
                <option key={s.state} value={s.state} />
              ))}
            </datalist>

            <input
              type="text"
              value={activePostal}
              onChange={(e) => updateFilter('postal_code', e.target.value)}
              placeholder="Postal Code prefix"
              className="rounded-xl border border-sage-border bg-canvas px-3 py-2 text-xs outline-none focus:border-emerald-brand focus:bg-white"
            />

            <input
              type="number"
              min="0"
              value={activeMinPrice}
              onChange={(e) => updateFilter('min_price', e.target.value)}
              placeholder="Min Price (₹)"
              className="rounded-xl border border-sage-border bg-canvas px-3 py-2 text-xs outline-none focus:border-emerald-brand focus:bg-white"
            />

            <input
              type="number"
              min="0"
              value={activeMaxPrice}
              onChange={(e) => updateFilter('max_price', e.target.value)}
              placeholder="Max Price (₹)"
              className="rounded-xl border border-sage-border bg-canvas px-3 py-2 text-xs outline-none focus:border-emerald-brand focus:bg-white"
            />

            <input
              type="number"
              min="1"
              value={activeMinQty}
              onChange={(e) => updateFilter('min_quantity', e.target.value)}
              placeholder="Min Available Quantity"
              className="rounded-xl border border-sage-border bg-canvas px-3 py-2 text-xs outline-none focus:border-emerald-brand focus:bg-white"
            />

            <label className="flex items-center gap-2 rounded-xl border border-sage-border bg-canvas px-3 py-2 text-xs font-medium text-charcoal">
              <input
                type="checkbox"
                checked={activeIsFree === 'true'}
                onChange={(e) => updateFilter('is_free', e.target.checked ? 'true' : '')}
                className="h-3.5 w-3.5 rounded border-sage-border text-emerald-brand"
              />
              Free Resources Only
            </label>
          </div>
        )}
      </div>

      {/* Results Header */}
      <div className="mt-6 flex items-center justify-between text-sm text-muted">
        <span>{loading ? 'Loading resources...' : `${count} resource${count === 1 ? '' : 's'} available`}</span>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[260px] items-center justify-center gap-2 text-sm text-muted">
          <RefreshCw className="h-4 w-4 animate-spin text-emerald-brand" />
          Loading marketplace...
        </div>
      ) : resources.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-sage-border bg-white p-14 text-center">
          <h2 className="text-lg font-bold text-forest">No matching resources found</h2>
          <p className="mt-1 text-sm text-muted">
            {hasFilters
              ? 'Try clearing or widening your search filters.'
              : 'Be the first to share an unused resource with the community!'}
          </p>
          {isAuthenticated && (
            <Link
              to="/resources/new"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest-light"
            >
              <Plus className="h-4 w-4" />
              List a Resource
            </Link>
          )}
        </div>
      ) : viewMode === 'map' ? (
        <div className="mt-5">
          <ResourceMap resources={resources} userCoords={userCoords} />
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
                className="rounded-xl border border-sage-border bg-white px-4 py-2 text-sm font-medium text-forest disabled:opacity-40"
              >
                Previous
              </button>
              <span className="px-3 text-sm text-muted">
                Page {activePage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={activePage >= totalPages}
                onClick={() => updateFilter('page', String(activePage + 1))}
                className="rounded-xl border border-sage-border bg-white px-4 py-2 text-sm font-medium text-forest disabled:opacity-40"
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
