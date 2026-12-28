import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { verifyCsrf } from '@/lib/server/auth';
import { requireAuth } from '@/lib/server/middleware';
import { prisma } from '@/lib/server/prisma';
import { apiError } from './http';

/** CSRF then sign-in (Bearer token for the app). */
export async function requireUser(req: NextRequest): Promise<string | NextResponse> {
  const csrfFail = verifyCsrf(req);
  if (csrfFail) return csrfFail;
  const auth = await requireAuth(req.headers.get('authorization'));
  return auth instanceof NextResponse ? auth : auth.user.sub;
}

/**
 * Signed in and approved as a rider. `anyStatus` is for finishing a ride: a
 * rider sent back to review mid-ride must still be able to deliver the parcel.
 */
export async function requireRider(
  req: NextRequest,
  { anyStatus = false }: { anyStatus?: boolean } = {},
): Promise<string | NextResponse> {
  const userId = await requireUser(req);
  if (userId instanceof NextResponse) return userId;
  const rider = await prisma.riderProfile.findUnique({
    where: { userId },
    select: { id: true, status: true },
  });
  if (!rider || (!anyStatus && rider.status !== 'APPROVED')) {
    return apiError(403, 'RIDER_NOT_APPROVED', "Votre compte motard n'est pas validé.");
  }
  return rider.id;
}
