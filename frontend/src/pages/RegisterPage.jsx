import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Eye, EyeOff, User, UserPlus } from 'lucide-react';
import { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';

const ORG_TYPES = [
  { value: 'college', label: 'College / Educational Institution' },
  { value: 'ngo', label: 'NGO / Non-Profit' },
  { value: 'startup', label: 'Startup' },
  { value: 'workshop', label: 'Workshop / Makerspace' },
  { value: 'company', label: 'Company / Business' },
  { value: 'government', label: 'Government Body' },
  { value: 'other', label: 'Other Organization' },
];

export default function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      account_type: 'individual',
      preferred_role: 'provider',
      full_name: '',
      email: '',
      phone_number: '',
      city: '',
      district: '',
      state: '',
      postal_code: '',
      organization_name: '',
      organization_type: 'college',
      password: '',
      confirm_password: '',
    },
  });

  const accountType = watch('account_type');
  const passwordValue = watch('password');

  async function onSubmit(values) {
    setServerError('');
    const payload = {
      account_type: values.account_type,
      full_name: values.full_name.trim(),
      email: values.email.trim(),
      password: values.password,
      confirm_password: values.confirm_password,
      phone_number: values.phone_number.trim(),
      city: values.city.trim(),
      district: values.district.trim(),
      state: values.state.trim(),
      postal_code: values.postal_code.trim(),
    };

    if (values.account_type === 'individual') {
      payload.preferred_role = values.preferred_role;
    } else {
      payload.organization_name = values.organization_name.trim();
      payload.organization_type = values.organization_type;
    }

    try {
      await registerAccount(payload);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(extractApiError(err, 'Registration failed. Please review your details.'));
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-12">
      <div className="rounded-2xl border border-[#CFE0D5] bg-white p-8 shadow-sm">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-[#12372A]">Create Your ReUseLoop Account</h1>
          <p className="mt-1 text-sm text-[#5B6B63]">
            Join as an individual or register your college, NGO, startup, workshop, or company.
          </p>
        </div>

        {serverError && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          {/* Account Type Selector */}
          <div>
            <p className="mb-2 text-sm font-semibold text-[#1F2924]">Account Type</p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setValue('account_type', 'individual')}
                className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                  accountType === 'individual'
                    ? 'border-[#12372A] bg-[#E6EFE9] text-[#12372A]'
                    : 'border-[#CFE0D5] bg-white text-[#5B6B63] hover:bg-[#F6F8F5]'
                }`}
              >
                <User className="h-5 w-5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold">Individual</p>
                  <p className="text-xs opacity-80">Student, maker, or citizen</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setValue('account_type', 'organization')}
                className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                  accountType === 'organization'
                    ? 'border-[#12372A] bg-[#E6EFE9] text-[#12372A]'
                    : 'border-[#CFE0D5] bg-white text-[#5B6B63] hover:bg-[#F6F8F5]'
                }`}
              >
                <Building2 className="h-5 w-5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold">Organization</p>
                  <p className="text-xs opacity-80">College, NGO, startup, company</p>
                </div>
              </button>
            </div>
          </div>

          {accountType === 'individual' ? (
            <div>
              <label htmlFor="preferred_role" className="block text-sm font-medium text-[#1F2924]">
                Primary Activity
              </label>
              <select
                id="preferred_role"
                className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                {...register('preferred_role')}
              >
                <option value="provider">Resource Provider (I have unused resources to share)</option>
                <option value="requester">Resource Requester (I am looking for reusable resources)</option>
              </select>
            </div>
          ) : (
            <div className="grid gap-4 rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] p-4 sm:grid-cols-2">
              <div>
                <label htmlFor="organization_name" className="block text-sm font-medium text-[#1F2924]">
                  Organization Name *
                </label>
                <input
                  id="organization_name"
                  type="text"
                  className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B]"
                  placeholder="e.g., GreenLab Makerspace"
                  {...register('organization_name', {
                    validate: (v) =>
                      accountType !== 'organization' || Boolean(v.trim()) || 'Organization name is required.',
                  })}
                />
                {errors.organization_name && (
                  <p className="mt-1 text-xs text-red-600">{errors.organization_name.message}</p>
                )}
              </div>
              <div>
                <label htmlFor="organization_type" className="block text-sm font-medium text-[#1F2924]">
                  Organization Type *
                </label>
                <select
                  id="organization_type"
                  className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B]"
                  {...register('organization_type')}
                >
                  {ORG_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Personal & Contact Info */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="full_name" className="block text-sm font-medium text-[#1F2924]">
                Full Name *
              </label>
              <input
                id="full_name"
                type="text"
                className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                placeholder="Your full name"
                {...register('full_name', { required: 'Full name is required.' })}
              />
              {errors.full_name && (
                <p className="mt-1 text-xs text-red-600">{errors.full_name.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="phone_number" className="block text-sm font-medium text-[#1F2924]">
                Phone Number
              </label>
              <input
                id="phone_number"
                type="tel"
                className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                placeholder="+91 98765 43210"
                {...register('phone_number')}
              />
            </div>
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-[#1F2924]">
              Email Address *
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
              placeholder="name@domain.com"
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

          {/* Location */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="city" className="block text-sm font-medium text-[#1F2924]">
                City
              </label>
              <input
                id="city"
                type="text"
                className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                placeholder="e.g., Bengaluru"
                {...register('city')}
              />
            </div>
            <div>
              <label htmlFor="state" className="block text-sm font-medium text-[#1F2924]">
                State
              </label>
              <input
                id="state"
                type="text"
                className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                placeholder="e.g., Karnataka"
                {...register('state')}
              />
            </div>
            <div>
              <label htmlFor="district" className="block text-sm font-medium text-[#1F2924]">
                District
              </label>
              <input
                id="district"
                type="text"
                className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                placeholder="District"
                {...register('district')}
              />
            </div>
            <div>
              <label htmlFor="postal_code" className="block text-sm font-medium text-[#1F2924]">
                Postal Code
              </label>
              <input
                id="postal_code"
                type="text"
                className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                placeholder="560001"
                {...register('postal_code')}
              />
            </div>
          </div>

          {/* Password */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-[#1F2924]">
                Password *
              </label>
              <div className="relative mt-1.5">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  className="w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 pr-10 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                  placeholder="Min. 8 characters"
                  {...register('password', {
                    required: 'Password is required.',
                    minLength: { value: 8, message: 'Password must be at least 8 characters.' },
                  })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-[#5B6B63]"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="confirm_password" className="block text-sm font-medium text-[#1F2924]">
                Confirm Password *
              </label>
              <input
                id="confirm_password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                placeholder="Repeat password"
                {...register('confirm_password', {
                  required: 'Please confirm your password.',
                  validate: (v) => v === passwordValue || 'Passwords do not match.',
                })}
              />
              {errors.confirm_password && (
                <p className="mt-1 text-xs text-red-600">{errors.confirm_password.message}</p>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#12372A] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#1B4D3A] disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" />
            {isSubmitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#5B6B63]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#2E7D5B] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
