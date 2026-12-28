import { describe, expect, it } from 'vitest';
import { DEFAULT_PRICING, ridePrice } from './pricing';

describe('ridePrice', () => {
  it.each([
    [1, 550],
    [3, 950],
    [5, 1350],
    [10, 2200],
    [13, 2700],
    [15, 3050],
    [20, 3900],
  ])('charges %i km at %i FCFA', (km, price) => {
    expect(ridePrice(km * 1000)).toBe(price);
  });

  it('never goes below the first kilometre price', () => {
    expect(ridePrice(0)).toBe(550);
    expect(ridePrice(400)).toBe(550);
  });

  it('rounds intermediate distances to the nearest 50', () => {
    expect(ridePrice(8000)).toBe(1850); // 1860
  });

  it('uses the settings chosen by the admin', () => {
    expect(ridePrice(8000, { ...DEFAULT_PRICING, longDistancePricePerKm: 200 })).toBe(1950);
  });

  it('rejects invalid distances', () => {
    expect(() => ridePrice(-1)).toThrow(RangeError);
    expect(() => ridePrice(1.5)).toThrow(RangeError);
  });
});
