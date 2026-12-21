const EARTH_RADIUS_M = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in metres. */
export function distanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

export interface GeoPoint { id: string; latitude?: number | null; longitude?: number | null; geofenceRadiusM?: number | null; radiusM?: number | null }

/** Locations whose geofence contains the given coordinates, nearest first. */
export function locationsContaining<T extends GeoPoint>(locations: T[], lat: number, lng: number): (T & { distanceM: number })[] {
  return locations
    .filter((l) => l.latitude != null && l.longitude != null)
    .map((l) => ({ ...l, distanceM: distanceMeters(lat, lng, l.latitude!, l.longitude!) }))
    .filter((l) => l.distanceM <= (l.radiusM ?? l.geofenceRadiusM ?? 200))
    .sort((a, b) => a.distanceM - b.distanceM);
}
