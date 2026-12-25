import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Leaf, LogIn } from 'lucide-react';
import { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: { email: '', password: '' },
  });

  const redirectTo = location.state?.from?.pathname || '/dashboard';

  async function onSubmit(values) {
    setServerError('');
    try {
      await login({
        email: values.email.trim(),
        password: values.password,
      });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setServerError(extractApiError(err, 'Unable to sign in. Please check your credentials.'));
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center px-6 py-16">
      <div className="rounded-2xl border border-sage-border bg-white p-8 shadow-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-forest text-lime-brand">
            <Leaf className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-forest">Welcome Back</h1>
          <p className="mt-1 text-sm text-muted">
            Sign in to continue sharing and discovering resources.
          </p>
        </div>

        {serverError && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-charcoal">
              Email Address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              className="mt-1.5 w-full rounded-xl border border-sage-border bg-canvas px-3.5 py-2.5 text-sm outline-none transition focus:border-emerald-brand focus:bg-white focus:ring-2 focus:ring-emerald-brand/15"
              placeholder="you@example.com"
              {...register('email', {
                required: 'Email address is required.',
                pattern: {
                  value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                  message: 'Enter a valid email address.',
                },
              })}
            />
            {errors.email && (
              <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-charcoal">
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="w-full rounded-xl border border-sage-border bg-canvas px-3.5 py-2.5 pr-10 text-sm outline-none transition focus:border-emerald-brand focus:bg-white focus:ring-2 focus:ring-emerald-brand/15"
                placeholder="Enter your password"
                {...register('password', {
                  required: 'Password is required.',
                })}
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted hover:text-forest"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white transition hover:bg-forest-light disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            {isSubmitting ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          New to ReUseLoop?{' '}
          <Link to="/register" className="font-semibold text-emerald-brand hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
