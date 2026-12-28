// POST /api/mobile/rider/rides/:id — "parcel picked up" then "delivered".
export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireRider } from '@/lib/server/ino/guard';
import { apiError, handle } from '@/lib/server/ino/http';
import { markDelivered, markPickedUp } from '@/lib/server/ino/ride-actions';
import { prisma } from '@/lib/server/prisma';

interface Params {
  params: Promise<{ id: string }>;
}

const Body = z.object({ step: z.enum(['picked-up', 'delivered']) });

export async function POST(req: NextRequest, { params }: Params): Promise<NextResponse> {
  return handle(req, async () => {
    const riderId = await requireRider(req, { anyStatus: true });
    if (riderId instanceof NextResponse) return riderId;
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return apiError(400, 'VALIDATION_FAILED', 'Étape invalide.');
    const { id } = await params;
    const action = parsed.data.step === 'picked-up' ? markPickedUp : markDelivered;
    if (!(await action(prisma, riderId, id))) {
      return apiError(409, 'INVALID_STEP', "Cette étape n'est pas possible.");
    }
    return NextResponse.json({ ok: true });
  });
}
