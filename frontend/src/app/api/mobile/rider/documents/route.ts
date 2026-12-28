// POST /api/mobile/rider/documents — multipart `kind` + `file` (one photo).
// Replacing a document sends the rider back to review.
export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requireUser } from '@/lib/server/ino/guard';
import { apiError, handle } from '@/lib/server/ino/http';
import { DOCUMENT_FIELDS, type DocumentKind } from '@/lib/server/ino/rider-documents';
import { prisma } from '@/lib/server/prisma';
import { StorageNotConfiguredError, uploadBuffer } from '@/lib/server/upload/cloudinary-client';
import { verifyMagicBytes } from '@/lib/server/upload/sniff';

// Vercel refuses request bodies above 4.5 MB: the app must shrink photos.
const MAX_BYTES = 4 * 1024 * 1024;
const FORMATS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export async function POST(req: NextRequest): Promise<NextResponse> {
  return handle(req, async () => {
    const userId = await requireUser(req);
    if (userId instanceof NextResponse) return userId;
    const rider = await prisma.riderProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!rider) return apiError(409, 'PROFILE_REQUIRED', "Remplissez d'abord votre profil.");

    const form = await req.formData().catch(() => null);
    const kind = String(form?.get('kind'));
    const file = form?.get('file');
    if (!Object.hasOwn(DOCUMENT_FIELDS, kind) || !(file instanceof File)) {
      return apiError(400, 'VALIDATION_FAILED', 'Document invalide.');
    }
    if (file.size > MAX_BYTES) return apiError(413, 'FILE_TOO_LARGE', 'Photo trop lourde.');
    const format = FORMATS[file.type];
    const bytes = Buffer.from(await file.arrayBuffer());
    if (!format || !verifyMagicBytes(bytes, file.type).match) {
      return apiError(415, 'INVALID_MIME', 'Envoyez une photo JPEG, PNG ou WebP.');
    }

    let publicId: string;
    try {
      const uploaded = await uploadBuffer(
        `riders/${rider.id}/${kind}-${randomUUID()}`,
        bytes,
        file.type,
        { isPrivate: true },
      );
      publicId = uploaded.publicId;
    } catch (err) {
      if (err instanceof StorageNotConfiguredError) {
        return apiError(503, 'STORAGE_NOT_CONFIGURED', 'Envoi de photos indisponible.');
      }
      return apiError(502, 'UPLOAD_FAILED', "L'envoi a échoué, réessayez.");
    }

    await prisma.riderProfile.update({
      where: { id: rider.id },
      data: {
        [DOCUMENT_FIELDS[kind as DocumentKind]]: `${publicId}|${format}`,
        status: 'PENDING',
        isAvailable: false,
      },
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  });
}
