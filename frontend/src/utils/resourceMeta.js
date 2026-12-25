import {
  Armchair,
  BookOpen,
  Cpu,
  Dumbbell,
  Factory,
  FlaskConical,
  HardHat,
  Home,
  Package,
  Recycle,
  TreePine,
  Wrench,
} from 'lucide-react';

export const CATEGORY_ICONS = {
  Cpu,
  Armchair,
  BookOpen,
  HardHat,
  Factory,
  FlaskConical,
  Wrench,
  Package,
  TreePine,
  Home,
  Dumbbell,
  Recycle,
};

export function getCategoryIcon(iconName) {
  return CATEGORY_ICONS[iconName] || Package;
}

export const CONDITION_OPTIONS = [
  { value: 'new', label: 'New' },
  { value: 'like_new', label: 'Like New' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
  { value: 'used', label: 'Used' },
];

export const SHARING_TYPE_OPTIONS = [
  { value: 'free_donation', label: 'Free Donation' },
  { value: 'borrow', label: 'Free Borrowing' },
  { value: 'rental', label: 'Paid Rental' },
  { value: 'exchange', label: 'Direct Exchange' },
  { value: 'transfer', label: 'Negotiable Transfer' },
];

export const PRICE_UNIT_OPTIONS = [
  { value: 'total', label: 'Total' },
  { value: 'per_day', label: 'Per Day' },
  { value: 'per_week', label: 'Per Week' },
  { value: 'per_month', label: 'Per Month' },
  { value: 'per_unit', label: 'Per Unit' },
];

export const AVAILABILITY_OPTIONS = [
  { value: 'available', label: 'Available' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'unavailable', label: 'Unavailable' },
  { value: 'exchanged', label: 'Exchanged' },
  { value: 'retired', label: 'Retired' },
];

export function formatPriceLabel(resource) {
  if (!resource) return 'FREE';
  if (
    resource.is_free ||
    resource.sharing_type === 'free_donation' ||
    resource.sharing_type === 'borrow' ||
    Number(resource.price) === 0
  ) {
    return resource.sharing_type === 'exchange' ? 'SWAP' : 'FREE';
  }
  const unitLabels = {
    total: '',
    per_day: '/day',
    per_week: '/wk',
    per_month: '/mo',
    per_unit: '/unit',
  };
  return `₹${Number(resource.price).toLocaleString('en-IN')}${unitLabels[resource.price_unit] || ''}`;
}

export function getSharingBadgeClass(sharingType) {
  switch (sharingType) {
    case 'free_donation':
      return 'bg-[#E6EFE9] text-[#12372A]';
    case 'borrow':
      return 'bg-sky-50 text-sky-800';
    case 'rental':
      return 'bg-amber-50 text-amber-800';
    case 'exchange':
      return 'bg-purple-50 text-purple-800';
    default:
      return 'bg-slate-100 text-slate-700';
  }
}

export function getStatusBadgeClass(status) {
  switch (status) {
    case 'approved':
    case 'available':
      return 'bg-[#E6EFE9] text-[#2E7D5B]';
    case 'pending_review':
    case 'reserved':
      return 'bg-amber-50 text-amber-700';
    case 'rejected':
    case 'unavailable':
      return 'bg-red-50 text-red-700';
    default:
      return 'bg-slate-100 text-slate-600';
  }
}
