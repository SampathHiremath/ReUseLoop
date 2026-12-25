import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Compass,
  Plus,
  Sparkles,
} from 'lucide-react';
import { fetchCategories, fetchFeaturedResources } from '../api/resources';
import ResourceCard from '../components/ResourceCard';
import { useAuth } from '../context/AuthContext';
import { getCategoryIcon } from '../utils/resourceMeta';

export default function HomePage() {
  const { isAuthenticated } = useAuth();
  const [categories, setCategories] = useState([]);
  const [featured, setFeatured] = useState([]);

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => {});
    fetchFeaturedResources().then(setFeatured).catch(() => {});
  }, []);

  return (
    <main className="mx-auto max-w-6xl px-6 py-14">
      {/* Hero Section */}
      <section className="grid gap-10 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-8">
          <span className="inline-flex items-center gap-2 rounded-full bg-sage px-3.5 py-1.5 text-xs font-semibold text-emerald-brand">
            <Sparkles className="h-3.5 w-3.5" />
            Intelligent Unused Resource Exchange Platform
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight text-forest sm:text-5xl">
            Don&apos;t Waste It. <span className="text-emerald-brand">Reuse It.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
            Connecting individuals, students, colleges, startups, workshops, and NGOs
            to exchange, borrow, donate, and repurpose unused resources through
            intelligent matching and circular economy analytics.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              to="/resources"
              className="inline-flex items-center gap-2 rounded-xl bg-forest px-5 py-3 text-sm font-semibold text-white transition hover:bg-forest-light"
            >
              <Compass className="h-4 w-4" />
              Explore Resources
            </Link>
            {isAuthenticated ? (
              <Link
                to="/resources/new"
                className="inline-flex items-center gap-2 rounded-xl border border-sage-border bg-white px-5 py-3 text-sm font-semibold text-forest transition hover:bg-sage"
              >
                <Plus className="h-4 w-4" />
                List Unused Resource
              </Link>
            ) : (
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl border border-sage-border bg-white px-5 py-3 text-sm font-semibold text-forest transition hover:bg-sage"
              >
                Join ReUseLoop Free
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
        <div className="lg:col-span-4">
          <div className="rounded-2xl border border-sage-border bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-brand">
              Why ReUseLoop
            </p>
            <ul className="mt-4 space-y-3 text-sm text-charcoal">
              <li className="flex items-start gap-2.5">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-lime-brand" />
                Donate, borrow, rent, swap, or transfer surplus resources safely.
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-lime-brand" />
                12 structured categories covering electronics, wood, lab gear, and more.
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-lime-brand" />
                Private pickup addresses stay protected until exchanges are approved.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Browse Categories */}
      {categories.length > 0 && (
        <section className="mt-14">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-forest">Browse Categories</h2>
            <Link
              to="/resources"
              className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-brand hover:underline"
            >
              View all
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {categories.map((cat) => {
              const Icon = getCategoryIcon(cat.icon_name);
              return (
                <Link
                  key={cat.id}
                  to={`/resources?category=${cat.id}`}
                  className="flex items-center gap-3.5 rounded-2xl border border-sage-border bg-white p-4 transition hover:border-emerald-brand hover:shadow-sm"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sage text-emerald-brand">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-forest">{cat.name}</p>
                    <p className="text-xs text-muted">
                      {cat.resource_count || 0} available
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Featured / Recent Resources */}
      <section className="mt-14">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-forest">Featured &amp; Recent Resources</h2>
          <Link
            to="/resources"
            className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-brand hover:underline"
          >
            Explore marketplace
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {featured.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-sage-border bg-white p-10 text-center">
            <p className="text-sm text-muted">
              No resources published yet. Sign in and list your first unused resource!
            </p>
          </div>
        ) : (
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((item) => (
              <ResourceCard key={item.id} resource={item} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
