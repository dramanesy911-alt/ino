// GET /api/mobile/rides/:id — ride state for its client or its rider. The app
// polls this while searching, which also moves on to the next rider after a
// timeout.
export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import { dispatchRide } from '@/lib/server/ino/dispatch';
import { requireUser } from '@/lib/server/ino/guard';
import { apiError, handle } from '@/lib/server/ino/http';
import { prisma } from '@/lib/server/prisma';

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, { params }: Params): Promise<NextResponse> {
  return handle(req, async () => {
    const userId = await requireUser(req);
    if (userId instanceof NextResponse) return userId;
    const { id } = await params;
    const where = { id, OR: [{ clientId: userId }, { rider: { userId } }] };
    const include = {
      client: { select: { name: true, phone: true } },
      rider: { select: { plateNumber: true, user: { select: { name: true, phone: true } } } },
    };

    let ride = await prisma.ride.findFirst({ where, include });
    // 404 for someone else's ride, so ids cannot be probed.
    if (!ride) return apiError(404, 'RIDE_NOT_FOUND', 'Course introuvable.');
    if (ride.status === 'SEARCHING') {
      await dispatchRide(prisma, id);
      ride = (await prisma.ride.findFirst({ where, include })) ?? ride;
    }
    return NextResponse.json({ ride });
  });
}
