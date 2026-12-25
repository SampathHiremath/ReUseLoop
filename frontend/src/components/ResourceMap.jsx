import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Info, MapPin } from 'lucide-react';
import { formatPriceLabel } from '../utils/resourceMeta';

function escapeHtml(text = '') {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function createPinIcon(isUser = false) {
  const bg = isUser ? '#2563EB' : '#12372A';
  const dot = isUser ? '#FFFFFF' : '#84CC16';
  return L.divIcon({
    className: 'reuseloop-map-pin',
    html: `<div style="width:28px;height:28px;border-radius:9999px 9999px 9999px 0;background:${bg};transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;border:2px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.28);"><div style="width:9px;height:9px;border-radius:9999px;background:${dot};transform:rotate(45deg);"></div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -26],
  });
}

export default function ResourceMap({ resources, userCoords }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);

  const mappedResources = resources.filter(
    (r) => r.latitude !== null && r.latitude !== undefined && r.longitude !== null && r.longitude !== undefined
  );
  const unmappedCount = resources.length - mappedResources.length;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [20.5937, 78.9629],
      zoom: 5,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const bounds = [];

    if (userCoords) {
      const marker = L.marker([userCoords.lat, userCoords.lng], {
        icon: createPinIcon(true),
      }).bindPopup('<strong>Your Search Location</strong>');
      layer.addLayer(marker);
      bounds.push([userCoords.lat, userCoords.lng]);
    }

    mappedResources.forEach((item) => {
      const lat = Number(item.latitude);
      const lng = Number(item.longitude);
      if (Number.isNaN(lat) || Number.isNaN(lng)) return;

      const distLine =
        item.distance_km !== null && item.distance_km !== undefined
          ? `<div style="font-size:11px;color:#2E7D5B;font-weight:600;margin-top:2px;">${item.distance_km} km away</div>`
          : '';
      const approxLine = item.is_location_approximate
        ? '<div style="font-size:10px;color:#5B6B63;font-style:italic;margin-top:2px;">Approximate area shown</div>'
        : '';

      const popupHtml = `
        <div style="min-width:190px;font-family:Inter,sans-serif;">
          <div style="font-size:11px;color:#5B6B63;">${escapeHtml(item.category_name)}</div>
          <div style="font-weight:700;color:#12372A;font-size:13px;margin:2px 0;">${escapeHtml(item.title)}</div>
          <div style="font-size:12px;font-weight:600;color:#1F2924;">${escapeHtml(formatPriceLabel(item))} &bull; ${escapeHtml(item.condition_display)}</div>
          <div style="font-size:11px;color:#5B6B63;margin-top:2px;">${escapeHtml([item.city, item.state].filter(Boolean).join(', '))}</div>
          ${distLine}
          ${approxLine}
          <a href="/resources/${item.id}" style="display:inline-block;margin-top:8px;padding:4px 10px;background:#12372A;color:#FFFFFF;border-radius:6px;text-decoration:none;font-size:11px;font-weight:600;">View Details</a>
        </div>
      `;

      const marker = L.marker([lat, lng], { icon: createPinIcon(false) }).bindPopup(popupHtml);
      layer.addLayer(marker);
      bounds.push([lat, lng]);
    });

    if (bounds.length === 1) {
      map.setView(bounds[0], 12);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 });
    }
  }, [mappedResources, userCoords]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sage-border bg-white px-4 py-2.5 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5 font-medium text-charcoal">
          <MapPin className="h-4 w-4 text-emerald-brand" />
          Showing {mappedResources.length} pinned resource{mappedResources.length === 1 ? '' : 's'} on OpenStreetMap
        </span>
        {unmappedCount > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 text-amber-600" />
            {unmappedCount} result{unmappedCount === 1 ? '' : 's'} did not include coordinates and appear in List view.
          </span>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-sage-border bg-white shadow-sm">
        <div ref={containerRef} className="h-[480px] w-full z-0" />
      </div>

      <p className="text-[11px] text-muted">
        Privacy note: Coordinates for listings without public street addresses are automatically rounded to an approximate ~1.1 km zone.
      </p>
    </div>
  );
}
