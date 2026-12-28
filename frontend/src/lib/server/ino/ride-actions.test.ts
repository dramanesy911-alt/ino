import { beforeEach, describe, expect, it } from 'vitest';
import { prismaMock } from '@/test-utils/prisma-mock';
import { acceptOffer, markDelivered } from './ride-actions';

beforeEach(() => {
  prismaMock.$transaction.mockImplementation((async (run: (tx: unknown) => unknown) =>
    run(prismaMock)) as never);
  prismaMock.inoSettings.findUnique.mockResolvedValue(null);
  prismaMock.rideOffer.findFirst.mockResolvedValue({ rideId: 'r1' } as never);
  prismaMock.ride.findFirst.mockResolvedValue(null);
  prismaMock.ride.updateMany.mockResolvedValue({ count: 1 });
});

const rider = (extra: object) =>
  ({ id: 'm1', status: 'APPROVED', debtAmount: 0, subscriptionUntil: null, ...extra }) as never;

describe('acceptOffer', () => {
  it('records whether the rider was subscribed when accepting', async () => {
    prismaMock.riderProfile.findUniqueOrThrow.mockResolvedValue(
      rider({ subscriptionUntil: new Date(Date.now() + 60_000) }),
    );
    expect(await acceptOffer(prismaMock, 'm1', 'o1')).toBe('OK');
    expect(prismaMock.ride.updateMany.mock.calls[0]![0].data).toMatchObject({
      commissionFree: true,
    });
  });

  it('refuses a rider at the debt limit', async () => {
    prismaMock.riderProfile.findUniqueOrThrow.mockResolvedValue(rider({ debtAmount: 5000 }));
    expect(await acceptOffer(prismaMock, 'm1', 'o1')).toBe('DEBT_LIMIT');
    expect(prismaMock.ride.updateMany).not.toHaveBeenCalled();
  });

  it('refuses an expired or foreign offer', async () => {
    prismaMock.rideOffer.findFirst.mockResolvedValue(null);
    expect(await acceptOffer(prismaMock, 'm1', 'o1')).toBe('OFFER_UNAVAILABLE');
  });
});

describe('markDelivered', () => {
  it('adds the commission of a cash ride to the debt, with a ledger line', async () => {
    prismaMock.ride.findUniqueOrThrow.mockResolvedValue({
      price: 1850,
      commissionFree: false,
    } as never);
    prismaMock.riderProfile.findUniqueOrThrow.mockResolvedValue(rider({ debtAmount: 100 }));
    expect(await markDelivered(prismaMock, 'm1', 'r1')).toBe(true);
    expect(prismaMock.riderProfile.update.mock.calls[0]![0].data).toEqual({ debtAmount: 322 });
    expect(prismaMock.riderLedgerEntry.create).toHaveBeenCalledOnce();
  });

  it('charges nothing when the ride was already delivered', async () => {
    prismaMock.ride.updateMany.mockResolvedValue({ count: 0 });
    expect(await markDelivered(prismaMock, 'm1', 'r1')).toBe(false);
    expect(prismaMock.riderLedgerEntry.create).not.toHaveBeenCalled();
  });
});
