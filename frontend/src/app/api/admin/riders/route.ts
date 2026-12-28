// GET /api/admin/riders?status=PENDING — riders to review, oldest first.
export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { apiError, handle } from '@/lib/server/ino/http';
import { requireAdmin } from '@/lib/server/middleware';
import { enforceAdminRateLimit } from '@/lib/server/middleware/rate-limit-by-userid';
import { prisma } from '@/lib/server/prisma';

const Status = z.enum(['PENDING', 'APPROVED', 'REJECTED']);

export async function GET(req: NextRequest): Promise<NextResponse> {
  return handle(req, async () => {
    const auth = await requireAdmin('ADMIN');
    if (auth instanceof NextResponse) return auth;
    const limited = await enforceAdminRateLimit(auth.admin.id);
    if (limited) return limited;

    const status = Status.safeParse(req.nextUrl.searchParams.get('status') ?? 'PENDING');
    if (!status.success) return apiError(400, 'VALIDATION_FAILED', 'Statut invalide.');
    const riders = await prisma.riderProfile.findMany({
      where: { status: status.data },
      orderBy: { createdAt: 'asc' },
      take: 100,
      select: {
        id: true,
        plateNumber: true,
        status: true,
        debtAmount: true,
        createdAt: true,
        user: { select: { name: true, phone: true } },
      },
    });
    return NextResponse.json({ riders });
  });
}
