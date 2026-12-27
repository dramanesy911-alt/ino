// POST /api/mobile/auth/refresh — exchanges a refresh token for a new pair.
// Authenticated by the token in the body, not by cookies: no CSRF.
export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { verifyRefreshToken } from '@/lib/server/auth';
import { apiError, handle } from '@/lib/server/ino/http';
import { createMobileSession, SESSION_USER_SELECT } from '@/lib/server/ino/mobile-session';
import { prisma } from '@/lib/server/prisma';

const Body = z.object({ refreshToken: z.string().min(1) });

export async function POST(req: NextRequest): Promise<NextResponse> {
  return handle(req, async () => {
    const invalid = () => apiError(401, 'INVALID_REFRESH', 'Session expirée.');
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return invalid();
    const payload = await verifyRefreshToken(parsed.data.refreshToken);
    if (!payload) return invalid();

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: SESSION_USER_SELECT,
    });
    if (!user || user.tokenVersion !== payload.tokenVersion) return invalid();
    if (user.status === 'SUSPENDED') {
      return apiError(403, 'ACCOUNT_SUSPENDED', 'Ce compte est suspendu.');
    }
    return NextResponse.json(await createMobileSession(user));
  });
}
