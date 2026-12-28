import 'server-only';
import type { Prisma, PrismaClient } from '@prisma/client';
import { haversineMeters } from './distance';
import { getInoSettings } from './settings';

/** A rider whose position is older than this is considered gone. */
export const POSITION_MAX_AGE_MS = 5 * 60 * 1000;

/**
 * One lock for everything that assigns riders or moves their debt, so a rider
 * can never get two offers or two rides at once. Enough for a city launch.
 * Transactions must stay at the default isolation level: reads made after the
 * lock then see what the previous holder committed.
 */
export async function lockDispatch(tx: Prisma.TransactionClient): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('ino-dispatch'))`;
}

/**
 * Offers a searching ride to the available rider closest to the parcel (the
 * pickup point), one rider at a time. Safe to call repeatedly: it does nothing
 * while an offer is still running. Call it again to move on after a timeout.
 */
export async function dispatchRide(prisma: PrismaClient, rideId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await lockDispatch(tx);
    const now = new Date();
    await tx.rideOffer.updateMany({
      where: { status: 'PENDING', expiresAt: { lte: now } },
      data: { status: 'EXPIRED' },
    });

    const ride = await tx.ride.findUnique({ where: { id: rideId } });
    if (!ride || ride.status !== 'SEARCHING') return;
    if (await tx.rideOffer.findFirst({ where: { rideId, status: 'PENDING' } })) return;

    const settings = await getInoSettings(tx);
    const riders = await tx.riderProfile.findMany({
      where: {
        status: 'APPROVED',
        isAvailable: true,
        lastSeenAt: { gte: new Date(now.getTime() - POSITION_MAX_AGE_MS) },
        lastLat: { not: null },
        lastLng: { not: null },
        debtAmount: { lt: settings.maxDebt },
        userId: { not: ride.clientId },
        user: { status: 'ACTIVE' },
        rides: { none: { status: { in: ['ACCEPTED', 'PICKED_UP'] } } },
        offers: { none: { OR: [{ rideId }, { status: 'PENDING' }] } },
      },
      select: { id: true, lastLat: true, lastLng: true },
    });

    const pickup = { lat: ride.pickupLat, lng: ride.pickupLng };
    const distance = (r: (typeof riders)[number]) =>
      haversineMeters(pickup, { lat: r.lastLat!, lng: r.lastLng! });
    const nearest = riders.sort((a, b) => distance(a) - distance(b))[0];
    if (!nearest) return;

    await tx.rideOffer.create({
      data: {
        rideId,
        riderId: nearest.id,
        expiresAt: new Date(now.getTime() + settings.offerTimeoutSeconds * 1000),
      },
    });
  });
}
