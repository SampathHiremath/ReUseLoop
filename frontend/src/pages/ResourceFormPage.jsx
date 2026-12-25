import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ImagePlus, RefreshCw, Save, Trash2 } from 'lucide-react';
import { extractApiError } from '../api/client';
import {
  createResource,
  deleteResourceImage,
  fetchCategories,
  fetchResourceDetail,
  updateResource,
  uploadResourceImages,
} from '../api/resources';
import { useAuth } from '../context/AuthContext';
import {
  AVAILABILITY_OPTIONS,
  CONDITION_OPTIONS,
  PRICE_UNIT_OPTIONS,
  SHARING_TYPE_OPTIONS,
} from '../utils/resourceMeta';

export default function ResourceFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();

  const [categories, setCategories] = useState([]);
  const [existingImages, setExistingImages] = useState([]);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [loading, setLoading] = useState(isEdit);
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      title: '',
      category: '',
      organization: '',
      brand: '',
      description: '',
      quantity_total: 1,
      unit: 'pieces',
      condition: 'good',
      sharing_type: 'free_donation',
      price: '0.00',
      price_unit: 'total',
      location: '',
      city: user?.profile?.city || '',
      district: user?.profile?.district || '',
      state: user?.profile?.state || '',
      postal_code: user?.profile?.postal_code || '',
      show_exact_address: false,
      availability_status: 'available',
    },
  });

  const sharingType = watch('sharing_type');
  const isFreeSharing = sharingType === 'free_donation' || sharingType === 'borrow';

  useEffect(() => {
    if (isFreeSharing) {
      setValue('price', '0.00');
    }
  }, [isFreeSharing, setValue]);

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    setLoading(true);
    fetchResourceDetail(id)
      .then((data) => {
        reset({
          title: data.title,
          category: String(data.category),
          organization: data.organization ? String(data.organization) : '',
          brand: data.brand || '',
          description: data.description || '',
          quantity_total: data.quantity_total,
          unit: data.unit || 'pieces',
          condition: data.condition,
          sharing_type: data.sharing_type,
          price: data.price,
          price_unit: data.price_unit || 'total',
          location: data.location || '',
          city: data.city || '',
          district: data.district || '',
          state: data.state || '',
          postal_code: data.postal_code || '',
          show_exact_address: Boolean(data.show_exact_address),
          availability_status: data.availability_status,
        });
        setExistingImages(data.images || []);
      })
      .catch((err) => setError(extractApiError(err, 'Could not load resource for editing.')))
      .finally(() => setLoading(false));
  }, [id, isEdit, reset]);

  function handleFileChange(e) {
    const files = Array.from(e.target.files || []);
    const maxAllowed = 6 - existingImages.length;
    if (files.length + selectedFiles.length > maxAllowed) {
      setError(`You can upload at most ${maxAllowed} more image(s) (6 total per resource).`);
      return;
    }
    setError('');
    setSelectedFiles((prev) => [...prev, ...files]);
  }

  async function handleRemoveExistingImage(imageId) {
    try {
      await deleteResourceImage(id, imageId);
      setExistingImages((prev) => prev.filter((img) => img.id !== imageId));
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete image.'));
    }
  }

  async function onSubmit(values) {
    setError('');
    try {
      if (isEdit) {
        const payload = {
          ...values,
          category: Number(values.category),
          quantity_total: Number(values.quantity_total),
          price: isFreeSharing ? '0.00' : values.price,
          organization: values.organization ? Number(values.organization) : null,
        };
        const updated = await updateResource(id, payload);
        if (selectedFiles.length > 0) {
          await uploadResourceImages(id, selectedFiles);
        }
        navigate(`/resources/${updated.id}`, { replace: true });
      } else {
        const formData = new FormData();
        Object.entries(values).forEach(([k, v]) => {
          if (k === 'organization' && !v) return;
          if (k === 'price' && isFreeSharing) {
            formData.append(k, '0.00');
          } else {
            formData.append(k, typeof v === 'boolean' ? String(v) : v ?? '');
          }
        });
        selectedFiles.forEach((f) => formData.append('uploaded_images', f));
        const created = await createResource(formData);
        navigate(`/resources/${created.id}`, { replace: true });
      }
    } catch (err) {
      setError(extractApiError(err, 'Please review your inputs and try again.'));
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-2 text-sm text-[#5B6B63]">
        <RefreshCw className="h-4 w-4 animate-spin text-[#2E7D5B]" />
        Loading listing...
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Link
        to="/my-resources"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5B6B63] hover:text-[#12372A]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to My Resources
      </Link>

      <div className="mt-4 rounded-2xl border border-[#CFE0D5] bg-white p-7 shadow-sm">
        <h1 className="text-2xl font-bold text-[#12372A]">
          {isEdit ? 'Edit Resource Listing' : 'Add Unused Resource'}
        </h1>
        <p className="mt-1 text-sm text-[#5B6B63]">
          Provide clear details and photos so others can find and reuse this resource easily.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5">
          <div>
            <label className="block text-sm font-medium text-[#1F2924]">Resource Name *</label>
            <input
              type="text"
              placeholder="e.g., 20 Unused Office Chairs or Surplus Plywood Boards"
              className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
              {...register('title', { required: 'Resource name is required.' })}
            />
            {errors.title && <p className="mt-1 text-xs text-red-600">{errors.title.message}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#1F2924]">Category *</label>
              <select
                className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                {...register('category', { required: 'Please select a category.' })}
              >
                <option value="">Select a category</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {errors.category && <p className="mt-1 text-xs text-red-600">{errors.category.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1F2924]">Brand / Manufacturer</label>
              <input
                type="text"
                placeholder="Optional"
                className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                {...register('brand')}
              />
            </div>
          </div>

          {user?.organizations?.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-[#1F2924]">
                List Under Organization (Optional)
              </label>
              <select
                className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                {...register('organization')}
              >
                <option value="">Personal Listing ({user.full_name})</option>
                {user.organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({org.role})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#1F2924]">Description *</label>
            <textarea
              rows={4}
              placeholder="Describe dimensions, age, current usability, pickup notes, or why it is unused."
              className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
              {...register('description', { required: 'Description is required.' })}
            />
            {errors.description && <p className="mt-1 text-xs text-red-600">{errors.description.message}</p>}
          </div>

          {/* Quantity & Condition */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-[#1F2924]">Quantity *</label>
              <input
                type="number"
                min="1"
                className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                {...register('quantity_total', { required: true, min: 1 })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1F2924]">Unit *</label>
              <input
                type="text"
                placeholder="pieces, kg, sets"
                className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                {...register('unit', { required: true })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1F2924]">Condition *</label>
              <select
                className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                {...register('condition')}
              >
                {CONDITION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Sharing Type & Price */}
          <div className="grid gap-4 rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] p-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-[#1F2924]">Sharing Type *</label>
              <select
                className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B]"
                {...register('sharing_type')}
              >
                {SHARING_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1F2924]">Price (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                disabled={isFreeSharing}
                className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] disabled:bg-slate-100 disabled:text-slate-500"
                {...register('price')}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1F2924]">Price Unit</label>
              <select
                disabled={isFreeSharing}
                className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] disabled:bg-slate-100 disabled:text-slate-500"
                {...register('price_unit')}
              >
                {PRICE_UNIT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isEdit && (
            <div>
              <label className="block text-sm font-medium text-[#1F2924]">Availability Status</label>
              <select
                className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                {...register('availability_status')}
              >
                {AVAILABILITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Location */}
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-[#12372A]">Resource Location</h2>
            <input
              type="text"
              placeholder="Street / pickup address (private unless allowed below)"
              className="w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
              {...register('location')}
            />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <input
                  type="text"
                  placeholder="City *"
                  className="w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                  {...register('city', { required: 'City is required.' })}
                />
                {errors.city && <p className="mt-1 text-xs text-red-600">{errors.city.message}</p>}
              </div>
              <input
                type="text"
                placeholder="District"
                className="rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                {...register('district')}
              />
              <div>
                <input
                  type="text"
                  placeholder="State *"
                  className="w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                  {...register('state', { required: 'State is required.' })}
                />
                {errors.state && <p className="mt-1 text-xs text-red-600">{errors.state.message}</p>}
              </div>
              <input
                type="text"
                placeholder="Postal Code"
                className="rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
                {...register('postal_code')}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-[#1F2924]">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-[#CFE0D5] text-[#2E7D5B]"
                {...register('show_exact_address')}
              />
              Show exact pickup address publicly
            </label>
          </div>

          {/* Photographs */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-[#12372A]">Photographs (up to 6)</h2>
            <div className="flex flex-wrap gap-3">
              {existingImages.map((img) => (
                <div key={img.id} className="relative h-24 w-24 overflow-hidden rounded-xl border border-[#CFE0D5]">
                  <img src={img.image} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => handleRemoveExistingImage(img.id)}
                    className="absolute right-1 top-1 rounded-md bg-white/90 p-1 text-red-600 shadow"
                    title="Delete photo"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {selectedFiles.map((file, idx) => (
                <div key={idx} className="relative h-24 w-24 overflow-hidden rounded-xl border border-[#CFE0D5]">
                  <img src={URL.createObjectURL(file)} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute right-1 top-1 rounded-md bg-white/90 p-1 text-red-600 shadow"
                    title="Remove"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {existingImages.length + selectedFiles.length < 6 && (
                <label className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#2E7D5B] bg-[#F6F8F5] text-xs font-medium text-[#2E7D5B] hover:bg-[#E6EFE9]">
                  <ImagePlus className="h-5 w-5" />
                  Add Photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Link
              to="/my-resources"
              className="rounded-xl border border-[#CFE0D5] px-5 py-2.5 text-sm font-semibold text-[#12372A] hover:bg-[#F6F8F5]"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-[#12372A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1B4D3A] disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {isSubmitting ? 'Saving...' : isEdit ? 'Update Listing' : 'Publish Resource'}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
