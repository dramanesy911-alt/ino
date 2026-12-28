// POST /api/mobile/rides/:id/cancel — by the client, before pickup.
export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import { requireUser } from '@/lib/server/ino/guard';
import { apiError, handle } from '@/lib/server/ino/http';
import { cancelRide } from '@/lib/server/ino/ride-actions';
import { prisma } from '@/lib/server/prisma';

interface Params {
  params: Promise<{ id: string }>;
}

export async function POST(req: NextRequest, { params }: Params): Promise<NextResponse> {
  return handle(req, async () => {
    const userId = await requireUser(req);
    if (userId instanceof NextResponse) return userId;
    const { id } = await params;
    if (!(await cancelRide(prisma, userId, id))) {
      return apiError(409, 'CANNOT_CANCEL', 'Cette course ne peut plus être annulée.');
    }
    return NextResponse.json({ ok: true });
  });
}
