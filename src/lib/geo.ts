export const DEPOK_DEFAULT_CENTER = {
  lat: -6.4025,
  lng: 106.7942,
} as const;

export const DEPOK_DEFAULT_ZOOM = 15;

export const DEPOK_BOUNDS = {
  minLat: -6.56,
  maxLat: -6.31,
  minLng: 106.67,
  maxLng: 106.91,
} as const;

export interface GeoCoords {
  lat: number;
  lng: number;
}

export function isValidCoordPair(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng)
  );
}

export function isWithinDepokBounds(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return (
    lat >= DEPOK_BOUNDS.minLat &&
    lat <= DEPOK_BOUNDS.maxLat &&
    lng >= DEPOK_BOUNDS.minLng &&
    lng <= DEPOK_BOUNDS.maxLng
  );
}

export function buildGoogleMapsUrl(
  lat: number | null | undefined,
  lng: number | null | undefined
): string | null {
  if (!isValidCoordPair(lat, lng)) return null;
  return `https://www.google.com/maps?q=${(lat as number).toFixed(6)},${(lng as number).toFixed(6)}`;
}

export function formatCoords(
  lat: number | null | undefined,
  lng: number | null | undefined
): string {
  if (!isValidCoordPair(lat, lng)) return '-';
  return `${(lat as number).toFixed(5)}, ${(lng as number).toFixed(5)}`;
}
