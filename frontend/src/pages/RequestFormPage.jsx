import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Send } from 'lucide-react';
import { extractApiError } from '../api/client';
import { createResourceRequest } from '../api/matching';
import { fetchCategories } from '../api/resources';
import { useAuth } from '../context/AuthContext';
import { CONDITION_OPTIONS, SHARING_TYPE_OPTIONS } from '../utils/resourceMeta';

export default function RequestFormPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      title: '',
      category: '',
      description: '',
      quantity_required: 1,
      unit: 'pieces',
      preferred_condition: 'any',
      preferred_sharing_type: 'free_donation',
      max_budget: '0.00',
      city: user?.profile?.city || '',
      district: user?.profile?.district || '',
      state: user?.profile?.state || '',
      postal_code: user?.profile?.postal_code || '',
      required_by_date: '',
    },
  });

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => {});
  }, []);

  async function onSubmit(values) {
    setError('');
    try {
      const payload = {
        ...values,
        category: Number(values.category),
        quantity_required: Number(values.quantity_required),
        max_budget: values.max_budget || '0.00',
        required_by_date: values.required_by_date || null,
      };
      await createResourceRequest(payload);
      navigate('/recommended', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Could not publish your request.'));
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <Link
        to="/requests"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-forest"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Request Board
      </Link>

      <div className="mt-4 rounded-2xl border border-sage-border bg-white p-7 shadow-sm">
        <h1 className="text-2xl font-bold text-forest">Post What You Need</h1>
        <p className="mt-1 text-sm text-muted">
          Our rule-based matching engine will immediately recommend compatible available resources.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-charcoal">Request Title *</label>
            <input
              type="text"
              placeholder="e.g., Need 10 used desktop keyboards for college project"
              className="mt-1.5 w-full rounded-xl border border-sage-border bg-canvas px-3.5 py-2.5 text-sm outline-none focus:border-emerald-brand focus:bg-white"
              {...register('title', { required: 'Title is required.' })}
            />
            {errors.title && <p className="mt-1 text-xs text-red-600">{errors.title.message}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-charcoal">Category *</label>
              <select
                className="mt-1.5 w-full rounded-xl border border-sage-border bg-canvas px-3.5 py-2.5 text-sm outline-none focus:border-emerald-brand"
                {...register('category', { required: 'Category is required.' })}
              >
                <option value="">Select category</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal">Required By Date</label>
              <input
                type="date"
                className="mt-1.5 w-full rounded-xl border border-sage-border bg-canvas px-3.5 py-2.5 text-sm outline-none focus:border-emerald-brand"
                {...register('required_by_date')}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-charcoal">Description *</label>
            <textarea
              rows={3}
              placeholder="Explain why you need this resource and any preferred specifications."
              className="mt-1.5 w-full rounded-xl border border-sage-border bg-canvas px-3.5 py-2.5 text-sm outline-none focus:border-emerald-brand focus:bg-white"
              {...register('description', { required: 'Description is required.' })}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-charcoal">Quantity *</label>
              <input
                type="number"
                min="1"
                className="mt-1.5 w-full rounded-xl border border-sage-border bg-canvas px-3.5 py-2.5 text-sm outline-none"
                {...register('quantity_required', { required: true, min: 1 })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal">Unit</label>
              <input
                type="text"
                className="mt-1.5 w-full rounded-xl border border-sage-border bg-canvas px-3.5 py-2.5 text-sm outline-none"
                {...register('unit')}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal">Max Budget (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="mt-1.5 w-full rounded-xl border border-sage-border bg-canvas px-3.5 py-2.5 text-sm outline-none"
                {...register('max_budget')}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-charcoal">Preferred Condition</label>
              <select
                className="mt-1.5 w-full rounded-xl border border-sage-border bg-canvas px-3.5 py-2.5 text-sm outline-none"
                {...register('preferred_condition')}
              >
                <option value="any">Any Condition</option>
                {CONDITION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal">Preferred Sharing Type</label>
              <select
                className="mt-1.5 w-full rounded-xl border border-sage-border bg-canvas px-3.5 py-2.5 text-sm outline-none"
                {...register('preferred_sharing_type')}
              >
                <option value="any">Any Sharing Type</option>
                {SHARING_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              placeholder="City *"
              className="rounded-xl border border-sage-border bg-canvas px-3.5 py-2.5 text-sm outline-none"
              {...register('city', { required: 'City is required.' })}
            />
            <input
              type="text"
              placeholder="District"
              className="rounded-xl border border-sage-border bg-canvas px-3.5 py-2.5 text-sm outline-none"
              {...register('district')}
            />
            <input
              type="text"
              placeholder="State *"
              className="rounded-xl border border-sage-border bg-canvas px-3.5 py-2.5 text-sm outline-none"
              {...register('state', { required: 'State is required.' })}
            />
            <input
              type="text"
              placeholder="Postal Code"
              className="rounded-xl border border-sage-border bg-canvas px-3.5 py-2.5 text-sm outline-none"
              {...register('postal_code')}
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-5 py-3 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {isSubmitting ? 'Publishing Request...' : 'Publish Request & Find Matches'}
          </button>
        </form>
      </div>
    </main>
  );
}
