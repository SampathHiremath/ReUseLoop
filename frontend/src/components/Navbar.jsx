import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  Compass,
  HandHeart,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  Package,
  Repeat,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const isActive = (path) =>
    location.pathname === path
      ? 'text-forest bg-sage'
      : 'text-muted hover:text-forest hover:bg-canvas';

  async function handleLogout() {
    await logout();
    setMenuOpen(false);
    navigate('/');
  }

  const hasOrg = isAuthenticated && (user?.account_type === 'organization' || user?.organizations?.length > 0);

  return (
    <header className="sticky top-0 z-20 border-b border-sage-border bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest text-lime-brand">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <span className="font-display text-xl font-bold tracking-tight text-forest">
              ReUseLoop
            </span>
            <p className="text-[11px] font-medium text-muted">
              Give Resources a Second Life
            </p>
          </div>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1.5 md:flex">
          <Link
            to="/"
            className={`rounded-lg px-3 py-2 text-sm font-medium transition ${isActive('/')}`}
          >
            Home
          </Link>
          <Link
            to="/resources"
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive('/resources')}`}
          >
            <Compass className="h-4 w-4" />
            Explore
          </Link>
          <Link
            to="/requests"
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive('/requests')}`}
          >
            <HandHeart className="h-4 w-4" />
            Requests
          </Link>
          {isAuthenticated ? (
            <>
              <Link
                to="/recommended"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive('/recommended')}`}
              >
                <Sparkles className="h-4 w-4" />
                Matches
              </Link>
              <Link
                to="/exchanges"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive('/exchanges')}`}
              >
                <Repeat className="h-4 w-4" />
                Exchanges
              </Link>
              <Link
                to="/my-resources"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive('/my-resources')}`}
              >
                <Package className="h-4 w-4" />
                My Resources
              </Link>
              <Link
                to="/dashboard"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive('/dashboard')}`}
              >
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </Link>
              {hasOrg && (
                <Link
                  to="/organization"
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive('/organization')}`}
                >
                  <Building2 className="h-4 w-4" />
                  Organization
                </Link>
              )}
              <Link
                to="/profile"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive('/profile')}`}
              >
                <User className="h-4 w-4" />
                Profile
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="ml-2 inline-flex items-center gap-1.5 rounded-lg border border-sage-border px-3.5 py-2 text-sm font-semibold text-forest transition hover:bg-sage"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </>
          ) : (
            <div className="ml-2 flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-lg px-4 py-2 text-sm font-semibold text-forest transition hover:bg-sage"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-forest px-4 py-2 text-sm font-semibold text-white transition hover:bg-forest-light"
              >
                Get Started
              </Link>
            </div>
          )}
        </nav>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-lg p-2 text-forest hover:bg-sage md:hidden"
          aria-label="Toggle navigation"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="border-t border-sage-border bg-white px-6 py-4 md:hidden">
          <div className="flex flex-col gap-1.5">
            <Link to="/" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-sage">
              Home
            </Link>
            <Link to="/resources" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-sage">
              Explore Resources
            </Link>
            <Link to="/requests" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-sage">
              Request Board
            </Link>
            {isAuthenticated ? (
              <>
                <Link to="/recommended" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-sage">
                  Smart Matches
                </Link>
                <Link to="/exchanges" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-sage">
                  Exchanges
                </Link>
                <Link to="/my-resources" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-sage">
                  My Resources
                </Link>
                <Link to="/dashboard" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-sage">
                  Dashboard
                </Link>
                {hasOrg && (
                  <Link to="/organization" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-sage">
                    Organization
                  </Link>
                )}
                <Link to="/profile" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal hover:bg-sage">
                  Profile
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-2 rounded-lg border border-sage-border px-3 py-2 text-left text-sm font-semibold text-forest"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm font-semibold text-forest hover:bg-sage">
                  Sign In
                </Link>
                <Link to="/register" onClick={() => setMenuOpen(false)} className="rounded-xl bg-forest px-3 py-2.5 text-center text-sm font-semibold text-white">
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
