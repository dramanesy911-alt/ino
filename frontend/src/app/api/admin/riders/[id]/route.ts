// GET   /api/admin/riders/:id — one rider, with short-lived document links.
// PATCH /api/admin/riders/:id — approve or reject, audited.
export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { logAdminAction } from '@/lib/server/admin/audit';
import { verifyCsrf } from '@/lib/server/auth';
import { apiError, handle } from '@/lib/server/ino/http';
import {
  DOCUMENT_FIELDS,
  missingDocuments,
  parseDocumentRef,
  type DocumentKind,
} from '@/lib/server/ino/rider-documents';
import { requireAdmin } from '@/lib/server/middleware';
import { enforceAdminRateLimit } from '@/lib/server/middleware/rate-limit-by-userid';
import { prisma } from '@/lib/server/prisma';
import {
  privateDownloadUrl,
  StorageNotConfiguredError,
} from '@/lib/server/upload/cloudinary-client';

interface Params {
  params: Promise<{ id: string }>;
}

const notFound = () => apiError(404, 'RIDER_NOT_FOUND', 'Motard introuvable.');

export async function GET(req: NextRequest, { params }: Params): Promise<NextResponse> {
  return handle(req, async () => {
    const auth = await requireAdmin('ADMIN');
    if (auth instanceof NextResponse) return auth;
    const limited = await enforceAdminRateLimit(auth.admin.id);
    if (limited) return limited;

    const { id } = await params;
    const rider = await prisma.riderProfile.findUnique({
      where: { id },
      include: { user: { select: { name: true, phone: true } } },
    });
    if (!rider) return notFound();

    const documents: Partial<Record<DocumentKind, string>> = {};
    try {
      for (const kind of Object.keys(DOCUMENT_FIELDS) as DocumentKind[]) {
        const ref = rider[DOCUMENT_FIELDS[kind]];
        if (!ref) continue;
        const { publicId, format } = parseDocumentRef(ref);
        documents[kind] = privateDownloadUrl(publicId, format);
      }
    } catch (err) {
      if (!(err instanceof StorageNotConfiguredError)) throw err;
      return apiError(503, 'STORAGE_NOT_CONFIGURED', 'Stockage des photos non configuré.');
    }
    const { user, plateNumber, status, debtAmount, createdAt } = rider;
    return NextResponse.json({
      rider: {
        id,
        user,
        plateNumber,
        status,
        debtAmount,
        createdAt,
        documents,
        missingDocuments: missingDocuments(rider),
      },
    });
  });
}

const Body = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  reason: z.string().min(1).max(500).optional(),
});

export async function PATCH(req: NextRequest, { params }: Params): Promise<NextResponse> {
  return handle(req, async () => {
    const csrfFail = verifyCsrf(req);
    if (csrfFail) return csrfFail;
    const auth = await requireAdmin('ADMIN');
    if (auth instanceof NextResponse) return auth;
    const limited = await enforceAdminRateLimit(auth.admin.id);
    if (limited) return limited;

    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return apiError(400, 'VALIDATION_FAILED', 'Décision invalide.');
    const { status, reason } = parsed.data;
    const { id } = await params;

    const result = await prisma.$transaction(async (tx) => {
      const rider = await tx.riderProfile.findUnique({ where: { id } });
      if (!rider) return 'NOT_FOUND';
      if (status === 'APPROVED' && missingDocuments(rider).length > 0) return 'INCOMPLETE';
      if (rider.status === status) return 'OK';

      await tx.riderProfile.update({
        where: { id },
        data: { status, ...(status === 'REJECTED' ? { isAvailable: false } : {}) },
      });
      await logAdminAction(tx, {
        actorId: auth.admin.id,
        action: status === 'APPROVED' ? 'rider.approve' : 'rider.reject',
        targetType: 'RiderProfile',
        targetId: id,
        metadata: { from: rider.status, to: status, ...(reason ? { reason } : {}) },
      });
      return 'OK';
    });

    if (result === 'NOT_FOUND') return notFound();
    if (result === 'INCOMPLETE') {
      return apiError(409, 'DOCUMENTS_MISSING', 'Permis, plaque et assurance sont requis.');
    }
    return NextResponse.json({ ok: true });
  });
}
