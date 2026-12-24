import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Building2, RefreshCw, Save, Trash2, UserPlus, Users } from 'lucide-react';
import {
  addOrganizationMember,
  fetchMyOrganizations,
  fetchOrganizationMembers,
  removeOrganizationMember,
  updateOrganization,
} from '../api/auth';
import { extractApiError } from '../api/client';

export default function OrganizationPage() {
  const [org, setOrg] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [orgMsg, setOrgMsg] = useState({ type: '', text: '' });
  const [memberMsg, setMemberMsg] = useState({ type: '', text: '' });

  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting: savingOrg },
  } = useForm();

  const {
    register: registerMember,
    handleSubmit: handleMemberSubmit,
    reset: resetMemberForm,
    formState: { isSubmitting: addingMember },
  } = useForm({
    defaultValues: { email: '', role: 'member' },
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const orgs = await fetchMyOrganizations();
      if (orgs.length > 0) {
        const current = orgs[0];
        setOrg(current);
        reset({
          name: current.name || '',
          description: current.description || '',
          website: current.website || '',
          contact_email: current.contact_email || '',
          phone_number: current.phone_number || '',
          registration_number: current.registration_number || '',
          address: current.address || '',
          city: current.city || '',
          district: current.district || '',
          state: current.state || '',
          postal_code: current.postal_code || '',
        });
        const memberList = await fetchOrganizationMembers(current.id);
        setMembers(memberList);
      }
    } catch (err) {
      setOrgMsg({ type: 'error', text: extractApiError(err, 'Could not load organization.') });
    } finally {
      setLoading(false);
    }
  }, [reset]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const canManage = org && ['owner', 'admin', 'platform_admin'].includes(org.current_user_role);

  async function onSaveOrg(values) {
    if (!org) return;
    setOrgMsg({ type: '', text: '' });
    try {
      const updated = await updateOrganization(org.id, values);
      setOrg(updated);
      setOrgMsg({ type: 'success', text: 'Organization details updated.' });
    } catch (err) {
      setOrgMsg({ type: 'error', text: extractApiError(err, 'Failed to update organization.') });
    }
  }

  async function onAddMember(values) {
    if (!org) return;
    setMemberMsg({ type: '', text: '' });
    try {
      await addOrganizationMember(org.id, values);
      resetMemberForm();
      const updatedMembers = await fetchOrganizationMembers(org.id);
      setMembers(updatedMembers);
      setMemberMsg({ type: 'success', text: 'Member added successfully.' });
    } catch (err) {
      setMemberMsg({ type: 'error', text: extractApiError(err, 'Could not add member.') });
    }
  }

  async function onRemoveMember(memberId) {
    if (!org) return;
    setMemberMsg({ type: '', text: '' });
    try {
      await removeOrganizationMember(org.id, memberId);
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      setMemberMsg({ type: 'success', text: 'Member removed.' });
    } catch (err) {
      setMemberMsg({ type: 'error', text: extractApiError(err, 'Could not remove member.') });
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-2 text-sm text-[#5B6B63]">
        <RefreshCw className="h-4 w-4 animate-spin text-[#2E7D5B]" />
        Loading organization...
      </div>
    );
  }

  if (!org) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16 text-center">
        <Building2 className="mx-auto h-10 w-10 text-[#2E7D5B]" />
        <h1 className="mt-4 text-2xl font-bold text-[#12372A]">No Organization Linked</h1>
        <p className="mt-2 text-sm text-[#5B6B63]">
          Register an Organization account or ask an organization admin to add your email.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#12372A]">{org.name}</h1>
          <p className="text-sm text-[#5B6B63]">
            {org.organization_type_display} &bull; Your role: {org.current_user_role}
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            org.is_verified ? 'bg-[#E6EFE9] text-[#2E7D5B]' : 'bg-amber-50 text-amber-700'
          }`}
        >
          {org.is_verified ? 'Verified Organization' : 'Verification Pending'}
        </span>
      </div>

      {/* Organization Profile Form */}
      <form
        onSubmit={handleSubmit(onSaveOrg)}
        className="space-y-4 rounded-2xl border border-[#CFE0D5] bg-white p-6 shadow-sm"
      >
        <h2 className="text-base font-bold text-[#12372A]">Organization Profile</h2>
        {orgMsg.text && (
          <div
            className={`rounded-xl border p-3 text-sm ${
              orgMsg.type === 'success'
                ? 'border-[#CFE0D5] bg-[#E6EFE9] text-[#12372A]'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {orgMsg.text}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-[#1F2924]">Organization Name</label>
            <input
              type="text"
              disabled={!canManage}
              className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white disabled:opacity-70"
              {...register('name', { required: true })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1F2924]">
              Registration Number (Private)
            </label>
            <input
              type="text"
              disabled={!canManage}
              className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white disabled:opacity-70"
              {...register('registration_number')}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1F2924]">Contact Email</label>
            <input
              type="email"
              disabled={!canManage}
              className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white disabled:opacity-70"
              {...register('contact_email')}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1F2924]">Website</label>
            <input
              type="url"
              disabled={!canManage}
              placeholder="https://"
              className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white disabled:opacity-70"
              {...register('website')}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#1F2924]">Description</label>
          <textarea
            rows={3}
            disabled={!canManage}
            className="mt-1.5 w-full rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white disabled:opacity-70"
            {...register('description')}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <input
            type="text"
            placeholder="City"
            disabled={!canManage}
            className="rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white disabled:opacity-70"
            {...register('city')}
          />
          <input
            type="text"
            placeholder="District"
            disabled={!canManage}
            className="rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white disabled:opacity-70"
            {...register('district')}
          />
          <input
            type="text"
            placeholder="State"
            disabled={!canManage}
            className="rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white disabled:opacity-70"
            {...register('state')}
          />
          <input
            type="text"
            placeholder="Postal Code"
            disabled={!canManage}
            className="rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white disabled:opacity-70"
            {...register('postal_code')}
          />
        </div>

        {canManage && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingOrg}
              className="inline-flex items-center gap-2 rounded-xl bg-[#12372A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1B4D3A] disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {savingOrg ? 'Saving...' : 'Save Organization'}
            </button>
          </div>
        )}
      </form>

      {/* Organization Members */}
      <section className="space-y-4 rounded-2xl border border-[#CFE0D5] bg-white p-6 shadow-sm">
        <h2 className="flex items-center gap-2 text-base font-bold text-[#12372A]">
          <Users className="h-4 w-4 text-[#2E7D5B]" />
          Members ({members.length})
        </h2>

        {memberMsg.text && (
          <div
            className={`rounded-xl border p-3 text-sm ${
              memberMsg.type === 'success'
                ? 'border-[#CFE0D5] bg-[#E6EFE9] text-[#12372A]'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {memberMsg.text}
          </div>
        )}

        {canManage && (
          <form onSubmit={handleMemberSubmit(onAddMember)} className="flex flex-wrap gap-3">
            <input
              type="email"
              placeholder="Registered user email"
              className="min-w-[220px] flex-1 rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2 text-sm outline-none focus:border-[#2E7D5B] focus:bg-white"
              {...registerMember('email', { required: true })}
            />
            <select
              className="rounded-xl border border-[#CFE0D5] bg-[#F6F8F5] px-3.5 py-2 text-sm outline-none focus:border-[#2E7D5B]"
              {...registerMember('role')}
            >
              <option value="member">Member</option>
              <option value="admin">Org Admin</option>
            </select>
            <button
              type="submit"
              disabled={addingMember}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#12372A] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1B4D3A] disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              Add Member
            </button>
          </form>
        )}

        <div className="divide-y divide-[#E6EFE9]">
          {members.map((m) => (
            <div key={m.id} className="flex items-center justify-between py-3">
              <div>
                <p className="text-sm font-semibold text-[#1F2924]">{m.user_name}</p>
                <p className="text-xs text-[#5B6B63]">{m.user_email}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-[#E6EFE9] px-2.5 py-0.5 text-xs font-semibold text-[#12372A]">
                  {m.role_display}
                </span>
                {canManage && m.role !== 'owner' && (
                  <button
                    type="button"
                    onClick={() => onRemoveMember(m.id)}
                    className="rounded-lg p-1.5 text-red-600 transition hover:bg-red-50"
                    title="Remove member"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
