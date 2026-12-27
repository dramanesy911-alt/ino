import { describe, expect, it } from 'vitest';
import { ridePrice } from './pricing';

describe('ridePrice', () => {
  it('charges 110 FCFA per km, rounded to the nearest 50', () => {
    expect(ridePrice(8000)).toBe(900); // 880
    expect(ridePrice(10000)).toBe(1100);
  });

  it('never goes below 500 FCFA', () => {
    expect(ridePrice(0)).toBe(500);
    expect(ridePrice(2000)).toBe(500);
  });

  it('uses the settings chosen by the admin', () => {
    expect(ridePrice(8000, { pricePerKm: 150, minimumPrice: 500 })).toBe(1200);
  });

  it('rejects invalid distances', () => {
    expect(() => ridePrice(-1)).toThrow(RangeError);
    expect(() => ridePrice(1.5)).toThrow(RangeError);
  });
});
