// PUT /api/mobile/rider/status — available or not, with the current position.
// The app repeats it every minute or so while available.
export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireRider } from '@/lib/server/ino/guard';
import { apiError, handle } from '@/lib/server/ino/http';
import { zPoint } from '@/lib/server/ino/ride-input';
import { prisma } from '@/lib/server/prisma';

const Body = z.object({ isAvailable: z.boolean(), position: zPoint.optional() });

export async function PUT(req: NextRequest): Promise<NextResponse> {
  return handle(req, async () => {
    const riderId = await requireRider(req);
    if (riderId instanceof NextResponse) return riderId;
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success || (parsed.data.isAvailable && !parsed.data.position)) {
      return apiError(400, 'VALIDATION_FAILED', 'Statut ou position invalide.');
    }
    const { isAvailable, position } = parsed.data;
    await prisma.riderProfile.update({
      where: { id: riderId },
      data: {
        isAvailable,
        ...(position
          ? { lastLat: position.lat, lastLng: position.lng, lastSeenAt: new Date() }
          : {}),
      },
    });
    return NextResponse.json({ ok: true });
  });
}
