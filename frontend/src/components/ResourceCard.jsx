import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Package, ShieldCheck } from 'lucide-react';
import { formatPriceLabel, getSharingBadgeClass } from '../utils/resourceMeta';

export default function ResourceCard({ resource }) {
  const priceLabel = formatPriceLabel(resource);
  const locationText = [resource.city, resource.state].filter(Boolean).join(', ');

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#CFE0D5] bg-white transition hover:-translate-y-0.5 hover:shadow-md">
      <Link to={`/resources/${resource.id}`} className="relative block aspect-[4/3] overflow-hidden bg-[#E6EFE9]">
        {resource.primary_image ? (
          <img
            src={resource.primary_image}
            alt={resource.title}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#2E7D5B]/70">
            <Package className="h-10 w-10" />
            <span className="text-xs font-medium">No photo uploaded</span>
          </div>
        )}
        <span
          className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm ${getSharingBadgeClass(
            resource.sharing_type
          )}`}
        >
          {resource.sharing_type_display}
        </span>
        <span className="absolute right-3 top-3 rounded-full bg-[#12372A] px-2.5 py-1 text-[11px] font-bold text-[#84CC16] shadow-sm">
          {priceLabel}
        </span>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#5B6B63]">
          <span className="truncate">{resource.category_name}</span>
          <span className="shrink-0 rounded-md bg-[#F6F8F5] px-2 py-0.5 text-[#1F2924]">
            {resource.condition_display}
          </span>
        </div>

        <Link to={`/resources/${resource.id}`} className="mt-2">
          <h3 className="line-clamp-1 text-base font-bold text-[#12372A] group-hover:text-[#2E7D5B]">
            {resource.title}
          </h3>
        </Link>

        <div className="mt-2 space-y-1 text-xs text-[#5B6B63]">
          <p className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#2E7D5B]" />
            <span className="truncate">{locationText || 'Location provided upon request'}</span>
          </p>
          <p className="flex items-center gap-1.5">
            <Package className="h-3.5 w-3.5 shrink-0 text-[#2E7D5B]" />
            <span>
              {resource.quantity_available} {resource.unit} available
            </span>
          </p>
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-[#E6EFE9] pt-3.5 text-xs">
          <span className="flex items-center gap-1 truncate text-[#5B6B63]">
            {resource.organization_name || resource.provider_name}
            {resource.organization_verified && (
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#2E7D5B]" title="Verified Organization" />
            )}
          </span>
          <Link
            to={`/resources/${resource.id}`}
            className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#12372A] hover:text-[#2E7D5B]"
          >
            View
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
