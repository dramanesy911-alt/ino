import { describe, expect, it } from 'vitest';
import { isBlockedByDebt, isSubscribed, settleRide, subscriptionEnd } from './commission';

const now = new Date('2026-12-26T12:00:00Z');
const later = new Date('2026-12-26T13:00:00Z');
const base = { debt: 0, commissionFree: false } as const;

describe('settleRide', () => {
  it('turns the commission of a cash ride into debt', () => {
    expect(settleRide({ ...base, price: 2000, paymentMethod: 'CASH' })).toEqual({
      commission: 240,
      debtRecovered: 0,
      payout: 0,
      debtAfter: 240,
    });
  });

  it('recovers commission then old debt from an app payment', () => {
    expect(settleRide({ ...base, price: 3000, paymentMethod: 'APP', debt: 240 })).toEqual({
      commission: 360,
      debtRecovered: 240,
      payout: 2400,
      debtAfter: 0,
    });
  });

  it('keeps the rest of a debt larger than the ride', () => {
    const result = settleRide({ ...base, price: 500, paymentMethod: 'APP', debt: 1000 });
    expect(result).toEqual({ commission: 60, debtRecovered: 440, payout: 0, debtAfter: 560 });
  });

  it('charges no commission on a ride accepted while subscribed, but old debt stays due', () => {
    const result = settleRide({
      price: 2000,
      paymentMethod: 'CASH',
      debt: 300,
      commissionFree: true,
    });
    expect(result.commission).toBe(0);
    expect(result.debtAfter).toBe(300);
  });
});

describe('isSubscribed', () => {
  it('is true only before the end of the subscription', () => {
    expect(isSubscribed(later, now)).toBe(true);
    expect(isSubscribed(now, now)).toBe(false);
    expect(isSubscribed(null, now)).toBe(false);
  });
});

describe('subscriptionEnd', () => {
  it('lasts 24 hours from approval', () => {
    expect(subscriptionEnd(null, now).toISOString()).toBe('2026-12-27T12:00:00.000Z');
  });

  it('extends a running subscription', () => {
    expect(subscriptionEnd(later, now).toISOString()).toBe('2026-12-27T13:00:00.000Z');
  });
});

describe('isBlockedByDebt', () => {
  it('blocks from 5 000 FCFA', () => {
    expect(isBlockedByDebt(4999)).toBe(false);
    expect(isBlockedByDebt(5000)).toBe(true);
  });
});
