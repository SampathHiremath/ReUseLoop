import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <main className="mx-auto max-w-xl px-6 py-24 text-center">
      <p className="text-sm font-bold uppercase tracking-wider text-[#2E7D5B]">404 Error</p>
      <h1 className="mt-2 text-3xl font-extrabold text-[#12372A]">Page not found</h1>
      <p className="mt-2 text-sm text-[#5B6B63]">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-xl bg-[#12372A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1B4D3A]"
      >
        Back to Home
      </Link>
    </main>
  );
}
