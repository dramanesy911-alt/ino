// POST /api/mobile/rides/quote — price and duration before ordering.
export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import { estimateRoute } from '@/lib/server/ino/distance';
import { requireUser } from '@/lib/server/ino/guard';
import { apiError, handle } from '@/lib/server/ino/http';
import { ridePrice } from '@/lib/server/ino/pricing';
import { isRouteInZone, zRoute } from '@/lib/server/ino/ride-input';
import { getInoSettings } from '@/lib/server/ino/settings';
import { prisma } from '@/lib/server/prisma';

export async function POST(req: NextRequest): Promise<NextResponse> {
  return handle(req, async () => {
    const userId = await requireUser(req);
    if (userId instanceof NextResponse) return userId;
    const parsed = zRoute.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return apiError(400, 'VALIDATION_FAILED', 'Trajet invalide.');
    if (!isRouteInZone(parsed.data)) {
      return apiError(400, 'OUT_OF_ZONE', 'INO est disponible à Dakar pour le moment.');
    }
    const route = estimateRoute(parsed.data.pickup, parsed.data.dropoff);
    const price = ridePrice(route.distanceMeters, await getInoSettings(prisma));
    return NextResponse.json({ ...route, price });
  });
}
