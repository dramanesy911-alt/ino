// POST /api/mobile/rides — order a ride (price computed by the server).
// GET  /api/mobile/rides — the client's history.
export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import { dispatchRide } from '@/lib/server/ino/dispatch';
import { estimateRoute } from '@/lib/server/ino/distance';
import { requireUser } from '@/lib/server/ino/guard';
import { apiError, handle } from '@/lib/server/ino/http';
import { normalizePhone } from '@/lib/server/ino/phone';
import { ridePrice } from '@/lib/server/ino/pricing';
import { isRouteInZone, zNewRide } from '@/lib/server/ino/ride-input';
import { getInoSettings } from '@/lib/server/ino/settings';
import { prisma } from '@/lib/server/prisma';

const MAX_OPEN_RIDES = 3;

export async function POST(req: NextRequest): Promise<NextResponse> {
  return handle(req, async () => {
    const userId = await requireUser(req);
    if (userId instanceof NextResponse) return userId;
    const parsed = zNewRide.safeParse(await req.json().catch(() => null));
    const contactPhone = parsed.success ? normalizePhone(parsed.data.contactPhone) : null;
    if (!parsed.success || !contactPhone) {
      return apiError(400, 'VALIDATION_FAILED', 'Course invalide.');
    }
    const { pickup, dropoff, direction, pickupAddress, dropoffAddress, parcelType } = parsed.data;
    if (!isRouteInZone(parsed.data)) {
      return apiError(400, 'OUT_OF_ZONE', 'INO est disponible à Dakar pour le moment.');
    }
    const open = await prisma.ride.count({
      where: { clientId: userId, status: { in: ['SEARCHING', 'ACCEPTED', 'PICKED_UP'] } },
    });
    if (open >= MAX_OPEN_RIDES) {
      return apiError(409, 'TOO_MANY_OPEN_RIDES', 'Vous avez déjà 3 courses en cours.');
    }

    const route = estimateRoute(pickup, dropoff);
    const ride = await prisma.ride.create({
      data: {
        clientId: userId,
        direction,
        pickupAddress,
        pickupLat: pickup.lat,
        pickupLng: pickup.lng,
        dropoffAddress,
        dropoffLat: dropoff.lat,
        dropoffLng: dropoff.lng,
        contactPhone,
        parcelType,
        ...route,
        price: ridePrice(route.distanceMeters, await getInoSettings(prisma)),
      },
    });
    await dispatchRide(prisma, ride.id);
    return NextResponse.json({ ride }, { status: 201 });
  });
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  return handle(req, async () => {
    const userId = await requireUser(req);
    if (userId instanceof NextResponse) return userId;
    const rides = await prisma.ride.findMany({
      where: { clientId: userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return NextResponse.json({ rides });
  });
}
