// POST /api/mobile/rider/profile — apply as a rider (or fix the plate number).
// GET  /api/mobile/rider/profile — application state.
export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/server/ino/guard';
import { apiError, handle } from '@/lib/server/ino/http';
import { missingDocuments } from '@/lib/server/ino/rider-documents';
import { prisma } from '@/lib/server/prisma';

const Body = z.object({
  fullName: z.string().trim().min(3).max(80),
  plateNumber: z.string().trim().min(3).max(20).toUpperCase(),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  return handle(req, async () => {
    const userId = await requireUser(req);
    if (userId instanceof NextResponse) return userId;
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return apiError(400, 'VALIDATION_FAILED', 'Nom ou plaque invalide.');

    // Clients call their rider, so a verified phone number is required.
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { phoneVerifiedAt: true },
    });
    if (!user?.phoneVerifiedAt) {
      return apiError(403, 'PHONE_REQUIRED', 'Inscrivez-vous avec votre numéro de téléphone.');
    }
    const existing = await prisma.riderProfile.findUnique({
      where: { userId },
      select: { status: true },
    });
    if (existing?.status === 'APPROVED') {
      return apiError(409, 'ALREADY_APPROVED', 'Votre compte motard est déjà validé.');
    }

    const { fullName, plateNumber } = parsed.data;
    await prisma.user.update({ where: { id: userId }, data: { name: fullName } });
    await prisma.riderProfile.upsert({
      where: { userId },
      create: { userId, plateNumber },
      update: { plateNumber, status: 'PENDING' },
    });
    return NextResponse.json({ ok: true }, { status: existing ? 200 : 201 });
  });
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  return handle(req, async () => {
    const userId = await requireUser(req);
    if (userId instanceof NextResponse) return userId;
    const rider = await prisma.riderProfile.findUnique({ where: { userId } });
    if (!rider) return NextResponse.json({ profile: null });
    return NextResponse.json({
      profile: {
        status: rider.status,
        plateNumber: rider.plateNumber,
        isAvailable: rider.isAvailable,
        missingDocuments: missingDocuments(rider),
        debtAmount: rider.debtAmount,
        subscriptionUntil: rider.subscriptionUntil,
      },
    });
  });
}
