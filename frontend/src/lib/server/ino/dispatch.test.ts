import { beforeEach, describe, expect, it } from 'vitest';
import { prismaMock } from '@/test-utils/prisma-mock';
import { dispatchRide } from './dispatch';

const ride = {
  id: 'r1',
  clientId: 'c1',
  status: 'SEARCHING',
  pickupLat: 14.67,
  pickupLng: -17.43,
};

beforeEach(() => {
  prismaMock.$transaction.mockImplementation((async (run: (tx: unknown) => unknown) =>
    run(prismaMock)) as never);
  prismaMock.ride.findUnique.mockResolvedValue(ride as never);
  prismaMock.rideOffer.findFirst.mockResolvedValue(null);
  prismaMock.inoSettings.findUnique.mockResolvedValue(null);
});

describe('dispatchRide', () => {
  it('offers the ride to the rider closest to the parcel, for 90 seconds', async () => {
    prismaMock.riderProfile.findMany.mockResolvedValue([
      { id: 'far', lastLat: 14.75, lastLng: -17.45 },
      { id: 'near', lastLat: 14.671, lastLng: -17.431 },
    ] as never);
    const before = Date.now();
    await dispatchRide(prismaMock, 'r1');
    const { data } = prismaMock.rideOffer.create.mock.calls[0]![0];
    expect(data.riderId).toBe('near');
    expect(new Date(data.expiresAt).getTime() - before).toBeGreaterThanOrEqual(90_000);
  });

  it('waits while an offer is still running', async () => {
    prismaMock.rideOffer.findFirst.mockResolvedValue({ id: 'o1' } as never);
    await dispatchRide(prismaMock, 'r1');
    expect(prismaMock.rideOffer.create).not.toHaveBeenCalled();
  });

  it('does nothing for a ride that is no longer searching', async () => {
    prismaMock.ride.findUnique.mockResolvedValue({ ...ride, status: 'CANCELLED' } as never);
    await dispatchRide(prismaMock, 'r1');
    expect(prismaMock.rideOffer.create).not.toHaveBeenCalled();
  });
});
