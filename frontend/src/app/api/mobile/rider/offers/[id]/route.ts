// POST /api/mobile/rider/offers/:id — accept or refuse a proposed ride.
export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { dispatchRide } from '@/lib/server/ino/dispatch';
import { requireRider } from '@/lib/server/ino/guard';
import { apiError, handle } from '@/lib/server/ino/http';
import { acceptOffer } from '@/lib/server/ino/ride-actions';
import { prisma } from '@/lib/server/prisma';

interface Params {
  params: Promise<{ id: string }>;
}

const Body = z.object({ action: z.enum(['accept', 'refuse']) });

const ERRORS = {
  OFFER_UNAVAILABLE: "Cette course n'est plus disponible.",
  RIDER_BUSY: 'Terminez votre course en cours.',
  DEBT_LIMIT: 'Réglez votre dette pour recevoir des courses.',
} as const;

export async function POST(req: NextRequest, { params }: Params): Promise<NextResponse> {
  return handle(req, async () => {
    const riderId = await requireRider(req);
    if (riderId instanceof NextResponse) return riderId;
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return apiError(400, 'VALIDATION_FAILED', 'Action invalide.');
    const { id } = await params;

    if (parsed.data.action === 'accept') {
      const result = await acceptOffer(prisma, riderId, id);
      if (result !== 'OK') return apiError(409, result, ERRORS[result]);
      return NextResponse.json({ ok: true });
    }

    const offer = await prisma.rideOffer.findFirst({
      where: { id, riderId, status: 'PENDING' },
      select: { rideId: true },
    });
    if (!offer) return apiError(409, 'OFFER_UNAVAILABLE', ERRORS.OFFER_UNAVAILABLE);
    await prisma.rideOffer.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: 'REFUSED' },
    });
    await dispatchRide(prisma, offer.rideId);
    return NextResponse.json({ ok: true });
  });
}
