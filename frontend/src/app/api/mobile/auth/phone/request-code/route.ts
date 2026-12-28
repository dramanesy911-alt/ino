// POST /api/mobile/auth/phone/request-code — sends a login code by SMS.
// Same answer for new and existing numbers. Pre-session route: no CSRF cookie.
export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { apiError, handle } from '@/lib/server/ino/http';
import { normalizePhone } from '@/lib/server/ino/phone';
import { issuePhoneCode } from '@/lib/server/ino/phone-code';
import { isSmsAvailable, sendSms } from '@/lib/server/ino/sms';
import { createEmailLimiter } from '@/lib/server/middleware/rate-limit-by-email';
import { log } from '@/lib/server/observability/log';
import { prisma } from '@/lib/server/prisma';
import { redis } from '@/lib/server/redis';

const Body = z.object({ phone: z.string().max(30) });

// The limiter helper keys on any string (here the phone), or on the IP for null.
const deps = redis ? { redis } : {};
const tooMany = { code: 'TOO_MANY_CODE_REQUESTS', message: 'Too many codes requested.' };
const perPhone = createEmailLimiter(deps, {
  bucket: 'ino:sms-phone',
  windowMs: 15 * 60 * 1000,
  max: 3,
  ...tooMany,
});
const perPhoneDaily = createEmailLimiter(deps, {
  bucket: 'ino:sms-phone-day',
  windowMs: 24 * 60 * 60 * 1000,
  max: 10,
  ...tooMany,
});
const perIp = createEmailLimiter(deps, {
  bucket: 'ino:sms-ip',
  windowMs: 60 * 60 * 1000,
  max: 20,
  ...tooMany,
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  return handle(req, async () => {
    const parsed = Body.safeParse(await req.json().catch(() => null));
    const phone = parsed.success ? normalizePhone(parsed.data.phone) : null;
    if (!phone) return apiError(400, 'INVALID_PHONE', 'Numéro de téléphone invalide.');
    if (!isSmsAvailable()) return apiError(503, 'SMS_NOT_CONFIGURED', 'SMS indisponible.');

    const limited =
      (await perIp.check(req, null)) ??
      (await perPhone.check(req, phone)) ??
      (await perPhoneDaily.check(req, phone));
    if (limited) return limited;

    const code = await issuePhoneCode(prisma, phone);
    try {
      await sendSms(phone, `Votre code INO est ${code}. Il expire dans 10 minutes.`);
    } catch (err) {
      log.error('sms send failed', { err: err instanceof Error ? err.message : String(err) });
      return apiError(502, 'SMS_FAILED', "Le SMS n'a pas pu être envoyé, réessayez.");
    }
    return NextResponse.json({ ok: true });
  });
}
