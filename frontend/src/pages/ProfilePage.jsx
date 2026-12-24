import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Camera, CheckCircle2, Lock, Save } from 'lucide-react';
import { changePassword, updateProfile } from '../api/auth';
import { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(user?.profile?.avatar || '');
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });
  const [pwMsg, setPwMsg] = useState({ type: '', text: '' });

  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting: savingProfile },
  } = useForm();

  const {
    register: registerPw,
    handleSubmit: handlePwSubmit,
    watch: watchPw,
    reset: resetPw,
    formState: { errors: pwErrors, isSubmitting: savingPw },
  } = useForm({
    defaultValues: { old_password: '', new_password: '', confirm_new_password: '' },
  });

  useEffect(() => {
    if (user) {
      reset({
        full_name: user.full_name || '',
        phone_number: user.profile?.phone_number || '',
        bio: user.profile?.bio || '',
        address: user.profile?.address || '',
        city: user.profile?.city || '',
        district: user.profile?.district || '',
        state: user.profile?.state || '',
        postal_code: user.profile?.postal_code || '',
        show_exact_address: Boolean(user.profile?.show_exact_address),
      });
      setAvatarPreview(user.profile?.avatar || '');
    }
  }, [user, reset]);

  function handleAvatarSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  }

  async function onSaveProfile(values) {
    setProfileMsg({ type: '', text: '' });
    try {
      let updated;
      if (avatarFile) {
        const formData = new FormData();
        Object.entries(values).forEach(([k, v]) => {
          formData.append(k, typeof v === 'boolean' ? String(v) : v ?? '');
        });
        formData.append('avatar', avatarFile);
        updated = await updateProfile(formData, true);
      } else {
        updated = await updateProfile(values, false);
      }
      setUser(updated);
      setAvatarFile(null);
      setProfileMsg({ type: 'success', text: 'Profile updated successfully.' });
    } catch (err) {
      setProfileMsg({ type: 'error', text: extractApiError(err, 'Failed to update profile.') });
    }
  }

  async function onChangePassword(values) {
    setPwMsg({ type: '', text: '' });
    try {
      await changePassword(values);
      resetPw();
      setPwMsg({ type: 'success', text: 'Password changed successfully.' });
    } catch (err) {
      setPwMsg({ type: 'error', text: extractApiError(err, 'Failed to change password.') });
    }
  }

  const newPwValue = watchPw('new_password');

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-bold text-[#12372A]">Account Profile</h1>
        <p className="text-sm text-[#5B6B63]">
          Manage your personal details, location preferences, and account security.
        </p>
      </div>

      {/* Profile Form */}
      <form
        onSubmit={handleSubmit(onSaveProfile)}
        className="space-y-5 rounded-2xl border border-[#CFE0D5] bg-white p-6 shadow-sm"
      >
        <div className="flex flex-wrap items-center gap-5">
          <div className="relative h-20 w-20 overflow-hidden rounded-2xl bg-[#E6EFE9]">
            {avatarPreview ? (
              <img src={avatarPreview} alt="Avatar" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-[#12372A]">
                {user?.full_name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
            )}
          </div>
          <div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-4 py-2 text-sm font-semibold text-[#12372A] transition hover:bg-[#E6EFE9]">
              <Camera className="h-4 w-4 text-[#2E7D5B]" />
              Upload Photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarSelect}
                className="hidden"
              />
            </label>
            <p className="mt-1.5 text-xs text-[#5B6B63]">JPG, PNG, or WEBP. Max 5 MB.</p>
          </div>
        </div>

        {profileMsg.text && (
          <div
            className={`flex items-center gap-2 rounded-xl border p-3 text-sm ${
              profileMsg.type === 'success'
                ? 'border-[#CFE0D5] bg-[#E6EFE9] text-[#12372A]'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {profileMsg.type === 'success' && <CheckCircle2 className="h-4 w-4 text-[#2E7D5B]" />}
            {profileMsg.text}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-[#1F2924]">Full Name</label>
            <input
              type="text"
              className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
              {...register('full_name', { required: true })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1F2924]">Phone Number</label>
            <input
              type="tel"
              className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
              {...register('phone_number')}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#1F2924]">Bio</label>
          <textarea
            rows={3}
            className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
            placeholder="Share a short note about yourself or the resources you reuse."
            {...register('bio')}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[#1F2924]">Street Address (Private by default)</label>
          <input
            type="text"
            className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
            {...register('address')}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-sm font-medium text-[#1F2924]">City</label>
            <input
              type="text"
              className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
              {...register('city')}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1F2924]">District</label>
            <input
              type="text"
              className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
              {...register('district')}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1F2924]">State</label>
            <input
              type="text"
              className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
              {...register('state')}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1F2924]">Postal Code</label>
            <input
              type="text"
              className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
              {...register('postal_code')}
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-[#1F2924]">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-[#CFE0D5] text-[#2E7D5B] focus:ring-[#2E7D5B]"
            {...register('show_exact_address')}
          />
          Allow displaying my exact street address on public resource listings
        </label>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-xl bg-[#12372A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1B4D3A] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingProfile ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Change Password */}
      <form
        onSubmit={handlePwSubmit(onChangePassword)}
        className="space-y-4 rounded-2xl border border-[#CFE0D5] bg-white p-6 shadow-sm"
      >
        <h2 className="flex items-center gap-2 text-base font-bold text-[#12372A]">
          <Lock className="h-4 w-4 text-[#2E7D5B]" />
          Change Password
        </h2>

        {pwMsg.text && (
          <div
            className={`rounded-xl border p-3 text-sm ${
              pwMsg.type === 'success'
                ? 'border-[#CFE0D5] bg-[#E6EFE9] text-[#12372A]'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {pwMsg.text}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-sm font-medium text-[#1F2924]">Current Password</label>
            <input
              type="password"
              className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
              {...registerPw('old_password', { required: 'Required' })}
            />
            {pwErrors.old_password && (
              <p className="mt-1 text-xs text-red-600">{pwErrors.old_password.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1F2924]">New Password</label>
            <input
              type="password"
              className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
              {...registerPw('new_password', {
                required: 'Required',
                minLength: { value: 8, message: 'Min 8 characters' },
              })}
            />
            {pwErrors.new_password && (
              <p className="mt-1 text-xs text-red-600">{pwErrors.new_password.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1F2924]">Confirm New Password</label>
            <input
              type="password"
              className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
              {...registerPw('confirm_new_password', {
                required: 'Required',
                validate: (v) => v === newPwValue || 'Passwords do not match',
              })}
            />
            {pwErrors.confirm_new_password && (
              <p className="mt-1 text-xs text-red-600">{pwErrors.confirm_new_password.message}</p>
            )}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPw}
            className="inline-flex items-center gap-2 rounded-xl border border-[#CFE0D5] bg-[#E6EFE9] px-5 py-2.5 text-sm font-semibold text-[#12372A] transition hover:bg-[#CFE0D5] disabled:opacity-60"
          >
            {savingPw ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>
    </main>
  );
}
