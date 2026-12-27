// POST /api/mobile/auth/login — email + password for the mobile app. Same order
// of checks as /api/auth/login (limits, lockout, constant-time failure), but the
// tokens come back in the body. Keep the two routes in step.
export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { verifyPassword } from '@/lib/server/auth';
import { dummyBcryptCompare } from '@/lib/server/auth/dummy-bcrypt';
import { isLockedOut, recordFailure, recordSuccess } from '@/lib/server/auth/lockout';
import { apiError, handle } from '@/lib/server/ino/http';
import { createMobileSession, SESSION_USER_SELECT } from '@/lib/server/ino/mobile-session';
import { createEmailLimiter } from '@/lib/server/middleware/rate-limit-by-email';
import { prisma } from '@/lib/server/prisma';
import { redis } from '@/lib/server/redis';
import { zEmail } from '@/lib/server/zod-helpers';

const Body = z.object({ email: zEmail, password: z.string().min(1) });

// Same bucket as the web login, so attempts are counted together.
const limiter = createEmailLimiter(redis ? { redis } : {}, {
  bucket: 'auth:login',
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_LOGIN_RATE_LIMIT_MAX ?? 10),
  code: 'TOO_MANY_LOGIN_ATTEMPTS',
  message: 'Too many login attempts. Try again later.',
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  return handle(req, async () => {
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return apiError(400, 'VALIDATION_FAILED', 'Requête invalide.');
    const { email, password } = parsed.data;

    const limited = await limiter.check(req, email);
    if (limited) return limited;
    const locked = () => apiError(423, 'LOCKED_OUT', 'Compte bloqué temporairement.');
    const wrong = () => apiError(400, 'INVALID_CREDENTIALS', 'E-mail ou mot de passe incorrect.');
    if (await isLockedOut(email)) return locked();

    const user = await prisma.user.findUnique({
      where: { email },
      select: { ...SESSION_USER_SELECT, passwordHash: true, emailVerifiedAt: true },
    });
    if (!user?.passwordHash) {
      await dummyBcryptCompare(password);
      return wrong();
    }
    if (!(await verifyPassword(password, user.passwordHash))) {
      return (await recordFailure(email)).locked ? locked() : wrong();
    }
    if (!user.emailVerifiedAt) {
      return apiError(403, 'EMAIL_NOT_VERIFIED', "Vérifiez d'abord votre e-mail.");
    }
    await recordSuccess(email);
    if (user.status === 'SUSPENDED') {
      return apiError(403, 'ACCOUNT_SUSPENDED', 'Ce compte est suspendu.');
    }
    return NextResponse.json(await createMobileSession(user));
  });
}
