import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Layers,
  MapPin,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function DashboardPage() {
  const { user } = useAuth();
  const profile = user?.profile || {};
  const locationText = [profile.city, profile.district, profile.state]
    .filter(Boolean)
    .join(', ');

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-col gap-4 rounded-2xl border border-[#CFE0D5] bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          {profile.avatar ? (
            <img
              src={profile.avatar}
              alt={user.full_name}
              className="h-14 w-14 rounded-2xl object-cover ring-2 ring-[#E6EFE9]"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#12372A] text-lg font-bold text-[#84CC16]">
              {user.full_name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold text-[#12372A]">
              Welcome, {user.full_name}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5B6B63]">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E6EFE9] px-2.5 py-0.5 font-semibold text-[#12372A]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#2E7D5B]" />
                {user.role_display}
              </span>
              {locationText && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {locationText}
                </span>
              )}
              <span>{user.email}</span>
            </div>
          </div>
        </div>
        <Link
          to="/profile"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#CFE0D5] px-4 py-2.5 text-sm font-semibold text-[#12372A] transition hover:bg-[#E6EFE9]"
        >
          <User className="h-4 w-4" />
          Manage Profile
        </Link>
      </div>

      {/* Organization Summary */}
      {user.organizations?.length > 0 && (
        <section className="mt-6 rounded-2xl border border-[#CFE0D5] bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#12372A]">
              <Building2 className="h-5 w-5 text-[#2E7D5B]" />
              Your Organizations
            </h2>
            <Link
              to="/organization"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#2E7D5B] hover:underline"
            >
              Manage
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {user.organizations.map((org) => (
              <div
                key={org.id}
                className="flex items-center justify-between rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] p-4"
              >
                <div>
                  <p className="text-sm font-semibold text-[#12372A]">{org.name}</p>
                  <p className="text-xs capitalize text-[#5B6B63]">
                    {org.organization_type} &bull; Role: {org.role}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    org.is_verified
                      ? 'bg-[#E6EFE9] text-[#2E7D5B]'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {org.is_verified ? 'Verified' : 'Pending Verification'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick Actions */}
      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link
          to="/resources/new"
          className="rounded-2xl border border-[#CFE0D5] bg-white p-6 transition hover:border-[#2E7D5B] hover:shadow-sm"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#12372A] text-[#84CC16]">
            <Layers className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-base font-bold text-[#12372A]">Add a Resource</h3>
          <p className="mt-1 text-sm text-[#5B6B63]">
            Publish unused items with multiple photographs, categories, quantities, and sharing types.
          </p>
        </Link>
        <Link
          to="/my-resources"
          className="rounded-2xl border border-[#CFE0D5] bg-white p-6 transition hover:border-[#2E7D5B] hover:shadow-sm"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6EFE9] text-[#2E7D5B]">
            <ArrowRight className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-base font-bold text-[#12372A]">My Resources</h3>
          <p className="mt-1 text-sm text-[#5B6B63]">
            Manage your active inventory, update stock availability, and review listing status.
          </p>
        </Link>
        <Link
          to="/resources"
          className="rounded-2xl border border-[#CFE0D5] bg-white p-6 transition hover:border-[#2E7D5B] hover:shadow-sm"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6EFE9] text-[#2E7D5B]">
            <Sparkles className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-base font-bold text-[#12372A]">Explore Marketplace</h3>
          <p className="mt-1 text-sm text-[#5B6B63]">
            Browse reusable items across 12 categories and filter by condition, sharing type, and price.
          </p>
        </Link>
      </section>
    </main>
  );
}
