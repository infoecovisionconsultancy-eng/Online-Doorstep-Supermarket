import type { GpsCoordinate } from '../shared/types';

/** General viewport center for Nairobi, Kenya. */
export const NAIROBI_CENTER: GpsCoordinate = {
  lat: -1.2921,
  lng: 36.8219,
};

/** Validates that latitude and longitude are finite and within WGS84 bounds. */
export function isValidCoordinate(lat: unknown, lng: unknown): boolean {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

/** Computes great-circle distance in kilometers between two GPS coordinates. */
export function calculateHaversineKm(a: GpsCoordinate, b: GpsCoordinate): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Estimates arrival minutes from distance and speed (uses urban motorbike default). */
export function estimateEtaMinutes(distanceKm: number, speedKmh?: number | null): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0.05) return 1;
  const effectiveSpeed =
    typeof speedKmh === 'number' && Number.isFinite(speedKmh) && speedKmh >= 5
      ? Math.min(speedKmh, 80)
      : 22;
  return Math.max(1, Math.round((distanceKm / effectiveSpeed) * 60));
}

/** Formats an ISO timestamp into a concise relative update string. */
export function formatGpsUpdatedAgo(isoString: string, nowMs = Date.now()): string {
  const parsed = Date.parse(isoString);
  if (!Number.isFinite(parsed)) return 'Recently';
  const diffSec = Math.max(0, Math.floor((nowMs - parsed) / 1000));
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(parsed).toLocaleDateString();
}

/** Formats a GPS coordinate pair cleanly for display. */
export function formatCoordPair(coord: GpsCoordinate): string {
  return `${coord.lat.toFixed(5)}, ${coord.lng.toFixed(5)}`;
}

/** Checks whether an error message or object represents a Maps quota / rate limit issue. */
export function isMapsQuotaError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  return (
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.includes('OVER_QUERY_LIMIT') ||
    raw.includes('OverQuotaMapError') ||
    raw.includes('QuotaExceededError') ||
    raw.includes('429')
  );
}
