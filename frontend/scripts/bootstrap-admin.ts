// Creates the first SUPERADMIN at deploy time, so no terminal is needed: set
// ADMIN_EMAIL and ADMIN_PASSWORD in the host's settings. Does nothing once a
// SUPERADMIN exists; remove the two settings afterwards.
import { pathToFileURL } from 'node:url';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { logAdminAction } from '../src/lib/server/admin/audit';

const MIN_PASSWORD_LENGTH = 12;

export async function bootstrapAdmin(
  prisma: PrismaClient,
  env: Record<string, string | undefined>,
): Promise<'SKIPPED' | 'CREATED'> {
  const email = env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.ADMIN_PASSWORD;
  if (!email || !password) return 'SKIPPED';
  if (await prisma.user.findFirst({ where: { role: 'SUPERADMIN' }, select: { id: true } })) {
    return 'SKIPPED';
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`ADMIN_PASSWORD must have at least ${MIN_PASSWORD_LENGTH} characters`);
  }

  // Overwrites the password of an existing account with this email, so someone
  // who signed up with it beforehand cannot keep access.
  const data = {
    passwordHash: await bcrypt.hash(password, 12),
    emailVerifiedAt: new Date(),
    role: 'SUPERADMIN',
  };
  await prisma.$transaction(async (tx) => {
    const user = await tx.user.upsert({
      where: { email },
      create: { email, ...data },
      update: { ...data, tokenVersion: { increment: 1 } },
      select: { id: true },
    });
    await logAdminAction(tx, {
      actorId: user.id,
      action: 'BOOTSTRAP_SUPERADMIN',
      targetType: 'User',
      targetId: user.id,
      metadata: { via: 'deploy' },
    });
  });
  return 'CREATED';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const prisma = new PrismaClient();
  bootstrapAdmin(prisma, process.env)
    .then((result) => console.log(`bootstrap-admin: ${result}`))
    .finally(() => prisma.$disconnect())
    .catch((err: unknown) => {
      console.error(err instanceof Error ? err.message : err);
      process.exitCode = 1;
    });
}
