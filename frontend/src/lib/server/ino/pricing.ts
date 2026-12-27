// INO ride pricing. All amounts are integer FCFA.

export interface PricingSettings {
  pricePerKm: number;
  minimumPrice: number;
}

export const DEFAULT_PRICING: PricingSettings = { pricePerKm: 110, minimumPrice: 500 };

const ROUNDING_STEP = 50;

/** Price of a ride from its road distance, rounded to the nearest 50 FCFA. */
export function ridePrice(
  distanceMeters: number,
  settings: PricingSettings = DEFAULT_PRICING,
): number {
  if (!Number.isInteger(distanceMeters) || distanceMeters < 0) {
    throw new RangeError('distanceMeters must be a non-negative integer');
  }
  const raw = (distanceMeters * settings.pricePerKm) / 1000;
  const rounded = Math.round(raw / ROUNDING_STEP) * ROUNDING_STEP;
  return Math.max(rounded, settings.minimumPrice);
}
