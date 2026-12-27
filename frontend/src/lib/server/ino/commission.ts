// INO commission, rider debt and daily subscription. All amounts are integer FCFA.

export interface CommissionSettings {
  commissionPercent: number;
  maxDebt: number;
}

export const DEFAULT_COMMISSION: CommissionSettings = { commissionPercent: 12, maxDebt: 5000 };

const SUBSCRIPTION_MS = 24 * 60 * 60 * 1000;

export interface Settlement {
  /** Commission charged on this ride (0 while subscribed). */
  commission: number;
  /** Amount of the older debt recovered from this ride. */
  debtRecovered: number;
  /** Amount INO must pay out to the rider (app payments only). */
  payout: number;
  /** Rider's debt after this ride. */
  debtAfter: number;
}

export function isSubscribed(subscriptionUntil: Date | null, at: Date): boolean {
  return subscriptionUntil !== null && at.getTime() < subscriptionUntil.getTime();
}

/** End of a 24 h subscription; extends a running one instead of overwriting it. */
export function subscriptionEnd(current: Date | null, approvedAt: Date): Date {
  const start = current !== null && isSubscribed(current, approvedAt) ? current : approvedAt;
  return new Date(start.getTime() + SUBSCRIPTION_MS);
}

/** Money movements for one delivered ride. */
export function settleRide(input: {
  price: number;
  paymentMethod: 'CASH' | 'APP';
  debt: number;
  /**
   * Recorded on the ride when the rider accepts it (`isSubscribed` at that
   * moment), so a subscription bought mid-ride does not cancel the commission.
   */
  commissionFree: boolean;
  settings?: CommissionSettings;
}): Settlement {
  const { price, paymentMethod, debt, commissionFree } = input;
  const settings = input.settings ?? DEFAULT_COMMISSION;
  const commission = commissionFree ? 0 : Math.round((price * settings.commissionPercent) / 100);

  // Cash: the rider already holds the money, so the commission becomes debt.
  if (paymentMethod === 'CASH') {
    return { commission, debtRecovered: 0, payout: 0, debtAfter: debt + commission };
  }

  // App: INO holds the money, keeps the commission, then recovers old debt.
  const afterCommission = price - commission;
  const debtRecovered = Math.min(debt, afterCommission);
  return {
    commission,
    debtRecovered,
    payout: afterCommission - debtRecovered,
    debtAfter: debt - debtRecovered,
  };
}

/** A rider whose debt reached the limit receives no new rides. */
export function isBlockedByDebt(
  debt: number,
  settings: CommissionSettings = DEFAULT_COMMISSION,
): boolean {
  return debt >= settings.maxDebt;
}
