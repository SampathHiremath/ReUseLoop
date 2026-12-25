import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <main className="mx-auto max-w-xl px-6 py-24 text-center">
      <p className="text-sm font-bold uppercase tracking-wider text-emerald-brand">404 Error</p>
      <h1 className="mt-2 text-3xl font-extrabold text-forest">Page not found</h1>
      <p className="mt-2 text-sm text-muted">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest-light"
      >
        Back to Home
      </Link>
    </main>
  );
}
