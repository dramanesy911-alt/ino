import { describe, expect, it } from 'vitest';
import { estimateRoute, haversineMeters, isInServiceZone } from './distance';

const plateau = { lat: 14.6708, lng: -17.4381 };
const ouakam = { lat: 14.7247, lng: -17.4903 };

describe('distance', () => {
  it('measures and estimates a Dakar trip', () => {
    expect(haversineMeters(plateau, ouakam)).toBeGreaterThan(8000);
    expect(haversineMeters(plateau, ouakam)).toBeLessThan(8500);
    const route = estimateRoute(plateau, ouakam);
    expect(route.distanceMeters).toBeGreaterThan(10000);
    expect(route.durationSeconds).toBeGreaterThan(0);
  });

  it('limits the service to the Dakar region', () => {
    expect(isInServiceZone(plateau)).toBe(true);
    expect(isInServiceZone({ lat: 14.79, lng: -16.93 })).toBe(false); // Thiès
  });
});
