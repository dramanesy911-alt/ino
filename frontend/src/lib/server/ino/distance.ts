// Simulated route until a map service is chosen: straight line times a detour
// factor, ridden at an average city speed. Replace `estimateRoute` only.

export interface Point {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_M = 6_371_000;
const DETOUR_FACTOR = 1.3;
const METERS_PER_SECOND = 20 / 3.6;

/** Straight-line distance in metres. */
export function haversineMeters(a: Point, b: Point): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

export function estimateRoute(from: Point, to: Point) {
  const distanceMeters = Math.round(haversineMeters(from, to) * DETOUR_FACTOR);
  return { distanceMeters, durationSeconds: Math.round(distanceMeters / METERS_PER_SECOND) };
}

/** Launch zone: the Dakar region, as a simple box. */
export function isInServiceZone(p: Point): boolean {
  return p.lat >= 14.55 && p.lat <= 14.9 && p.lng >= -17.56 && p.lng <= -17.05;
}
