import 'server-only';
import type { PrismaClient } from '@prisma/client';
import { isBlockedByDebt, isSubscribed, settleRide } from './commission';
import { lockDispatch } from './dispatch';
import { getInoSettings } from './settings';

export type AcceptResult = 'OK' | 'OFFER_UNAVAILABLE' | 'RIDER_BUSY' | 'DEBT_LIMIT';

export async function acceptOffer(
  prisma: PrismaClient,
  riderId: string,
  offerId: string,
): Promise<AcceptResult> {
  return prisma.$transaction(async (tx) => {
    await lockDispatch(tx);
    const now = new Date();
    const offer = await tx.rideOffer.findFirst({
      where: { id: offerId, riderId, status: 'PENDING', expiresAt: { gt: now } },
      select: { rideId: true },
    });
    if (!offer) return 'OFFER_UNAVAILABLE';

    const rider = await tx.riderProfile.findUniqueOrThrow({ where: { id: riderId } });
    if (rider.status !== 'APPROVED') return 'OFFER_UNAVAILABLE';
    const settings = await getInoSettings(tx);
    if (isBlockedByDebt(rider.debtAmount, settings)) return 'DEBT_LIMIT';
    const active = await tx.ride.findFirst({
      where: { riderId, status: { in: ['ACCEPTED', 'PICKED_UP'] } },
      select: { id: true },
    });
    if (active) return 'RIDER_BUSY';

    const taken = await tx.ride.updateMany({
      where: { id: offer.rideId, status: 'SEARCHING' },
      data: {
        status: 'ACCEPTED',
        riderId,
        acceptedAt: now,
        commissionFree: isSubscribed(rider.subscriptionUntil, now),
      },
    });
    if (taken.count === 0) return 'OFFER_UNAVAILABLE';
    await tx.rideOffer.update({ where: { id: offerId }, data: { status: 'ACCEPTED' } });
    return 'OK';
  });
}

export async function markPickedUp(
  prisma: PrismaClient,
  riderId: string,
  rideId: string,
): Promise<boolean> {
  const updated = await prisma.ride.updateMany({
    where: { id: rideId, riderId, status: 'ACCEPTED' },
    data: { status: 'PICKED_UP', pickedUpAt: new Date() },
  });
  return updated.count === 1;
}

/** Closes the ride and charges the commission, once. */
export async function markDelivered(
  prisma: PrismaClient,
  riderId: string,
  rideId: string,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    await lockDispatch(tx);
    const updated = await tx.ride.updateMany({
      where: { id: rideId, riderId, status: 'PICKED_UP' },
      data: { status: 'DELIVERED', deliveredAt: new Date() },
    });
    if (updated.count !== 1) return false;

    const ride = await tx.ride.findUniqueOrThrow({ where: { id: rideId } });
    const rider = await tx.riderProfile.findUniqueOrThrow({ where: { id: riderId } });
    // Only cash rides exist until in-app payments are added.
    const settlement = settleRide({
      price: ride.price,
      paymentMethod: 'CASH',
      debt: rider.debtAmount,
      commissionFree: ride.commissionFree,
      settings: await getInoSettings(tx),
    });
    await tx.ride.update({ where: { id: rideId }, data: { commission: settlement.commission } });
    if (settlement.commission > 0) {
      await tx.riderProfile.update({
        where: { id: riderId },
        data: { debtAmount: settlement.debtAfter },
      });
      await tx.riderLedgerEntry.create({
        data: { riderId, rideId, type: 'COMMISSION', amount: settlement.commission },
      });
    }
    return true;
  });
}

/** The client may cancel until the parcel is picked up. */
export async function cancelRide(
  prisma: PrismaClient,
  clientId: string,
  rideId: string,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    await lockDispatch(tx);
    const updated = await tx.ride.updateMany({
      where: { id: rideId, clientId, status: { in: ['SEARCHING', 'ACCEPTED'] } },
      data: { status: 'CANCELLED', cancelledAt: new Date() },
    });
    if (updated.count !== 1) return false;
    await tx.rideOffer.updateMany({
      where: { rideId, status: 'PENDING' },
      data: { status: 'EXPIRED' },
    });
    return true;
  });
}
