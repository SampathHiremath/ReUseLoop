import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Package, ShieldCheck } from 'lucide-react';
import { formatPriceLabel, getSharingBadgeClass } from '../utils/resourceMeta';

export default function ResourceCard({ resource }) {
  const priceLabel = formatPriceLabel(resource);
  const locationText = [resource.city, resource.state].filter(Boolean).join(', ');

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-sage-border bg-white transition hover:-translate-y-0.5 hover:shadow-md">
      <Link to={`/resources/${resource.id}`} className="relative block aspect-4/3 overflow-hidden bg-sage">
        {resource.primary_image ? (
          <img
            src={resource.primary_image}
            alt={resource.title}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-emerald-brand/70">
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
        <span className="absolute right-3 top-3 rounded-full bg-forest px-2.5 py-1 text-[11px] font-bold text-lime-brand shadow-sm">
          {priceLabel}
        </span>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-muted">
          <span className="truncate">{resource.category_name}</span>
          <span className="shrink-0 rounded-md bg-canvas px-2 py-0.5 text-charcoal">
            {resource.condition_display}
          </span>
        </div>

        <Link to={`/resources/${resource.id}`} className="mt-2">
          <h3 className="line-clamp-1 text-base font-bold text-forest group-hover:text-emerald-brand">
            {resource.title}
          </h3>
        </Link>

        <div className="mt-2 space-y-1 text-xs text-muted">
          <p className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-brand" />
            <span className="truncate">
              {locationText || 'Location provided upon request'}
              {resource.distance_km !== null && resource.distance_km !== undefined
                ? ` • ${resource.distance_km} km away`
                : ''}
            </span>
          </p>
          <p className="flex items-center gap-1.5">
            <Package className="h-3.5 w-3.5 shrink-0 text-emerald-brand" />
            <span>
              {resource.quantity_available} {resource.unit} available
            </span>
          </p>
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-sage pt-3.5 text-xs">
          <span className="flex items-center gap-1 truncate text-muted">
            {resource.organization_name || resource.provider_name}
            {resource.organization_verified && (
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-brand" title="Verified Organization" />
            )}
          </span>
          <Link
            to={`/resources/${resource.id}`}
            className="inline-flex shrink-0 items-center gap-1 font-semibold text-forest hover:text-emerald-brand"
          >
            View
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
