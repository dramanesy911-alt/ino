// POST /api/mobile/auth/phone/verify — checks the SMS code, creates the account
// on first use, and returns the session tokens. Pre-session route: no CSRF.
export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { apiError, handle } from '@/lib/server/ino/http';
import { createMobileSession, SESSION_USER_SELECT } from '@/lib/server/ino/mobile-session';
import { normalizePhone } from '@/lib/server/ino/phone';
import { consumePhoneCode } from '@/lib/server/ino/phone-code';
import { prisma } from '@/lib/server/prisma';

const Body = z.object({
  phone: z.string().max(30),
  code: z.string().regex(/^\d{6}$/),
  name: z.string().trim().min(1).max(80).optional(),
});

const ERRORS = {
  INVALID: [400, 'CODE_INVALID', 'Code incorrect.'],
  EXPIRED: [400, 'CODE_EXPIRED', 'Code expiré, demandez-en un nouveau.'],
  TOO_MANY_ATTEMPTS: [429, 'TOO_MANY_CODE_ATTEMPTS', "Trop d'essais, demandez un nouveau code."],
} as const;

export async function POST(req: NextRequest): Promise<NextResponse> {
  return handle(req, async () => {
    const parsed = Body.safeParse(await req.json().catch(() => null));
    const phone = parsed.success ? normalizePhone(parsed.data.phone) : null;
    if (!parsed.success || !phone) {
      return apiError(400, 'VALIDATION_FAILED', 'Numéro ou code invalide.');
    }

    const result = await consumePhoneCode(prisma, phone, parsed.data.code);
    if (result !== 'OK') {
      const [status, error, message] = ERRORS[result];
      return apiError(status, error, message);
    }

    const { name } = parsed.data;
    const user = await prisma.user.upsert({
      where: { phone },
      create: { phone, phoneVerifiedAt: new Date(), ...(name ? { name } : {}) },
      update: { phoneVerifiedAt: new Date() },
      select: SESSION_USER_SELECT,
    });
    if (user.status === 'SUSPENDED') {
      return apiError(403, 'ACCOUNT_SUSPENDED', 'Ce compte est suspendu.');
    }
    return NextResponse.json(await createMobileSession(user));
  });
}
