import type { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { describe, expect, it, vi } from 'vitest';
import { bootstrapAdmin } from './bootstrap-admin';

vi.mock('../src/lib/server/admin/audit', () => ({ logAdminAction: vi.fn() }));

const PASSWORD = 'a-long-password-1';
const env = { ADMIN_EMAIL: 'Boss@ino.sn', ADMIN_PASSWORD: PASSWORD };

function fakePrisma(
  existing: { role: string; passwordHash: string | null } | null,
  otherAdmin: boolean,
) {
  const upsert = vi.fn().mockResolvedValue({ id: 'u1' });
  const prisma = {
    user: {
      findUnique: vi.fn().mockResolvedValue(existing),
      findFirst: vi.fn().mockResolvedValue(otherAdmin ? { id: 'u0' } : null),
    },
    $transaction: (run: (tx: unknown) => unknown) => run({ user: { upsert } }),
  } as unknown as PrismaClient;
  return { prisma, upsert };
}

describe('bootstrapAdmin', () => {
  it('creates the first SUPERADMIN', async () => {
    const { prisma } = fakePrisma(null, false);
    await expect(bootstrapAdmin(prisma, env)).resolves.toBe('CREATED');
  });

  it('replaces the password of that SUPERADMIN when it differs', async () => {
    const passwordHash = await bcrypt.hash('the-old-password', 4);
    const { prisma, upsert } = fakePrisma({ role: 'SUPERADMIN', passwordHash }, true);
    await expect(bootstrapAdmin(prisma, env)).resolves.toBe('RESET');
    expect(upsert).toHaveBeenCalledOnce();
  });

  it('changes nothing when the password is the same', async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    const { prisma, upsert } = fakePrisma({ role: 'SUPERADMIN', passwordHash }, true);
    await expect(bootstrapAdmin(prisma, env)).resolves.toBe('SKIPPED');
    expect(upsert).not.toHaveBeenCalled();
  });

  it('never promotes another account once a SUPERADMIN exists', async () => {
    const { prisma, upsert } = fakePrisma({ role: 'USER', passwordHash: 'x' }, true);
    await expect(bootstrapAdmin(prisma, env)).resolves.toBe('SKIPPED');
    expect(upsert).not.toHaveBeenCalled();
  });

  it.each([`${PASSWORD} `, `ADMIN_PASSWORD=${PASSWORD}`])('rejects "%s"', async (value) => {
    const { prisma } = fakePrisma(null, false);
    await expect(bootstrapAdmin(prisma, { ...env, ADMIN_PASSWORD: value })).rejects.toThrow();
  });
});
