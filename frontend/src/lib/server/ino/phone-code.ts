import 'server-only';
import { createHmac, randomInt } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import { JWT_SECRET_BYTES, timingSafeCompare } from '@/lib/server/auth';

export const PHONE_CODE_TTL_MS = 10 * 60 * 1000;
export const PHONE_CODE_MAX_ATTEMPTS = 5;

export function hashPhoneCode(phone: string, code: string): string {
  return createHmac('sha256', JWT_SECRET_BYTES).update(`phone-code:${phone}:${code}`).digest('hex');
}

/** Creates a 6-digit code for this phone, replacing any previous one. */
export async function issuePhoneCode(prisma: PrismaClient, phone: string): Promise<string> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const data = {
    codeHash: hashPhoneCode(phone, code),
    expiresAt: new Date(Date.now() + PHONE_CODE_TTL_MS),
    attempts: 0,
  };
  await prisma.phoneCode.upsert({ where: { phone }, create: { phone, ...data }, update: data });
  return code;
}

export type PhoneCodeResult = 'OK' | 'INVALID' | 'EXPIRED' | 'TOO_MANY_ATTEMPTS';

/** Checks a code and consumes it. A code works once. */
export async function consumePhoneCode(
  prisma: PrismaClient,
  phone: string,
  code: string,
): Promise<PhoneCodeResult> {
  const row = await prisma.phoneCode.findUnique({ where: { phone } });
  if (!row) return 'INVALID';
  if (row.expiresAt.getTime() <= Date.now()) return 'EXPIRED';

  // Count the attempt before comparing, so parallel guesses cannot exceed the limit.
  const counted = await prisma.phoneCode.updateMany({
    where: { phone, attempts: { lt: PHONE_CODE_MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (counted.count === 0) return 'TOO_MANY_ATTEMPTS';

  const codeHash = hashPhoneCode(phone, code);
  if (!timingSafeCompare(codeHash, row.codeHash)) return 'INVALID';

  const consumed = await prisma.phoneCode.deleteMany({ where: { phone, codeHash } });
  return consumed.count === 1 ? 'OK' : 'INVALID';
}
