// GET /api/mobile/rider/offer — the ride currently proposed to this rider, or
// null. Phone numbers are only shown after acceptance.
export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import { requireRider } from '@/lib/server/ino/guard';
import { handle } from '@/lib/server/ino/http';
import { prisma } from '@/lib/server/prisma';

export async function GET(req: NextRequest): Promise<NextResponse> {
  return handle(req, async () => {
    const riderId = await requireRider(req);
    if (riderId instanceof NextResponse) return riderId;
    const offer = await prisma.rideOffer.findFirst({
      where: {
        riderId,
        status: 'PENDING',
        expiresAt: { gt: new Date() },
        ride: { status: 'SEARCHING' },
      },
      select: {
        id: true,
        expiresAt: true,
        ride: {
          select: {
            pickupAddress: true,
            dropoffAddress: true,
            parcelType: true,
            distanceMeters: true,
            durationSeconds: true,
            price: true,
            paymentMethod: true,
          },
        },
      },
    });
    return NextResponse.json({ offer });
  });
}
