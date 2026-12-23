import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Database,
  Layers,
  Leaf,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { checkApiHealth } from './api/client';

const MODULES = [
  { name: 'Auth & Role Profiles', status: 'Phase 2', icon: ShieldCheck },
  { name: 'Resource Marketplace & CRUD', status: 'Phase 3', icon: Layers },
  { name: 'Smart Discovery & Location', status: 'Phase 4', icon: Sparkles },
  { name: 'Intelligent Matching Engine', status: 'Phase 5', icon: Activity },
  { name: 'Exchanges & Inventory Locks', status: 'Phase 6', icon: RefreshCw },
  { name: 'Sustainability Analytics', status: 'Phase 8', icon: Leaf },
];

export default function App() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function fetchHealth() {
    setLoading(true);
    setError('');
    try {
      const result = await checkApiHealth();
      setHealth(result.data);
    } catch (err) {
      setHealth(null);
      setError(
        err.message || 'Could not reach the Django backend at http://127.0.0.1:8000.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchHealth();
  }, []);

  const dbConnected = health?.database?.status === 'connected';

  return (
    <div className="min-h-screen bg-[#F6F8F5] text-[#1F2924]">
      {/* Navbar */}
      <header className="sticky top-0 z-10 border-b border-[#CFE0D5] bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#12372A] text-[#84CC16]">
              <Leaf className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display text-xl font-bold tracking-tight text-[#12372A]">
                ReUseLoop
              </span>
              <p className="text-[11px] font-medium text-[#5B6B63]">
                Give Resources a Second Life
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CFE0D5] bg-[#E6EFE9] px-3 py-1 text-xs font-semibold text-[#12372A]">
            Phase 1 Foundation Ready
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-6 py-14">
        <section className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#E6EFE9] px-3.5 py-1.5 text-xs font-semibold text-[#2E7D5B]">
              <Sparkles className="h-3.5 w-3.5" />
              Intelligent Unused Resource Exchange Platform
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight text-[#12372A] sm:text-5xl">
              Don&apos;t Waste It. <span className="text-[#2E7D5B]">Reuse It.</span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#5B6B63] sm:text-lg">
              Connecting individuals, students, colleges, startups, workshops, and NGOs
              to exchange, borrow, donate, and repurpose unused resources through
              intelligent rule-based matching and circular economy analytics.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={fetchHealth}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-[#12372A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#1B4D3A] disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                Re-check Backend Status
              </button>
              <a
                href="http://127.0.0.1:8000/api/docs/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-[#CFE0D5] bg-white px-5 py-3 text-sm font-semibold text-[#12372A] transition hover:bg-[#E6EFE9]"
              >
                OpenAPI Docs
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Live System Diagnostics Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[#CFE0D5] bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#12372A]">
                  System Connectivity
                </h2>
                <span className="text-xs font-medium text-[#5B6B63]">
                  React + DRF + MySQL
                </span>
              </div>

              <div className="mt-5 space-y-3">
                {/* Django API Status */}
                <div className="flex items-start justify-between rounded-xl bg-[#F6F8F5] p-3.5">
                  <div className="flex items-center gap-3">
                    <Server className="h-5 w-5 text-[#2E7D5B]" />
                    <div>
                      <p className="text-sm font-semibold text-[#1F2924]">
                        Django REST API
                      </p>
                      <p className="text-xs text-[#5B6B63]">
                        {loading
                          ? 'Checking /api/health/...'
                          : health
                            ? `v${health.version} (Django ${health.django_version})`
                            : 'Backend unreachable'}
                      </p>
                    </div>
                  </div>
                  {loading ? (
                    <RefreshCw className="h-5 w-5 animate-spin text-[#5B6B63]" />
                  ) : health ? (
                    <CheckCircle2 className="h-5 w-5 text-[#2E7D5B]" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-600" />
                  )}
                </div>

                {/* MySQL Status */}
                <div className="flex items-start justify-between rounded-xl bg-[#F6F8F5] p-3.5">
                  <div className="flex items-center gap-3">
                    <Database className="h-5 w-5 text-[#2E7D5B]" />
                    <div>
                      <p className="text-sm font-semibold text-[#1F2924]">
                        MySQL Database
                      </p>
                      <p className="text-xs text-[#5B6B63]">
                        {loading
                          ? 'Testing database cursor...'
                          : dbConnected
                            ? 'Connected (utf8mb4, strict mode)'
                            : health?.database?.detail || 'Configure credentials in backend/.env'}
                      </p>
                    </div>
                  </div>
                  {loading ? (
                    <RefreshCw className="h-5 w-5 animate-spin text-[#5B6B63]" />
                  ) : dbConnected ? (
                    <CheckCircle2 className="h-5 w-5 text-[#2E7D5B]" />
                  ) : (
                    <XCircle className="h-5 w-5 text-amber-600" />
                  )}
                </div>
              </div>

              {error && (
                <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  {error}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Architecture Roadmap */}
        <section className="mt-14">
          <h2 className="text-lg font-bold text-[#12372A]">Platform Architecture</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.name}
                  className="flex items-center gap-4 rounded-2xl border border-[#CFE0D5] bg-white p-5"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6EFE9] text-[#2E7D5B]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#1F2924]">{mod.name}</p>
                    <p className="text-xs text-[#5B6B63]">{mod.status}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
