// INO ride pricing. All amounts are integer FCFA.

export interface PricingSettings {
  /** Price of the first kilometre, which is also the minimum price. */
  minimumPrice: number;
  /** Rate after the first kilometre, up to `longDistanceKm`. */
  pricePerKm: number;
  longDistanceKm: number;
  /** Rate beyond `longDistanceKm`. */
  longDistancePricePerKm: number;
}

export const DEFAULT_PRICING: PricingSettings = {
  minimumPrice: 550,
  pricePerKm: 200,
  longDistanceKm: 5,
  longDistancePricePerKm: 170,
};

const ROUNDING_STEP = 50;

/** Price of a ride from its road distance, rounded to the nearest 50 FCFA. */
export function ridePrice(
  distanceMeters: number,
  settings: PricingSettings = DEFAULT_PRICING,
): number {
  if (!Number.isInteger(distanceMeters) || distanceMeters < 0) {
    throw new RangeError('distanceMeters must be a non-negative integer');
  }
  const longFrom = settings.longDistanceKm * 1000;
  const nearMeters = Math.max(Math.min(distanceMeters, longFrom) - 1000, 0);
  const farMeters = Math.max(distanceMeters - longFrom, 0);
  const raw =
    settings.minimumPrice +
    (nearMeters * settings.pricePerKm + farMeters * settings.longDistancePricePerKm) / 1000;
  return Math.round(raw / ROUNDING_STEP) * ROUNDING_STEP;
}
