import 'server-only';
import type { Prisma } from '@prisma/client';
import { DEFAULT_COMMISSION } from './commission';
import { DEFAULT_PRICING } from './pricing';

const DEFAULTS = { ...DEFAULT_PRICING, ...DEFAULT_COMMISSION, offerTimeoutSeconds: 90 };

/** The admin's settings, or the defaults while none were saved. */
export async function getInoSettings(db: Prisma.TransactionClient) {
  return (await db.inoSettings.findUnique({ where: { id: 'default' } })) ?? DEFAULTS;
}
