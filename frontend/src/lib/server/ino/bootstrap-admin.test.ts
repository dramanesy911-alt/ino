import { describe, expect, it } from 'vitest';
import { prismaMock } from '@/test-utils/prisma-mock';
import { bootstrapAdmin } from '../../../../scripts/bootstrap-admin';

const env = { ADMIN_EMAIL: 'Admin@ino.sn', ADMIN_PASSWORD: 'long-enough-password' };

describe('bootstrapAdmin', () => {
  it('does nothing without settings', async () => {
    expect(await bootstrapAdmin(prismaMock, {})).toBe('SKIPPED');
  });

  it('never replaces an existing superadmin', async () => {
    prismaMock.user.findFirst.mockResolvedValue({ id: 'boss' } as never);
    expect(await bootstrapAdmin(prismaMock, env)).toBe('SKIPPED');
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a short password', async () => {
    prismaMock.user.findFirst.mockResolvedValue(null);
    await expect(bootstrapAdmin(prismaMock, { ...env, ADMIN_PASSWORD: 'short' })).rejects.toThrow();
  });

  it('creates a verified, audited superadmin', async () => {
    prismaMock.user.findFirst.mockResolvedValue(null);
    prismaMock.$transaction.mockImplementation((async (run: (tx: unknown) => unknown) =>
      run(prismaMock)) as never);
    prismaMock.user.upsert.mockResolvedValue({ id: 'u1' } as never);
    expect(await bootstrapAdmin(prismaMock, env)).toBe('CREATED');
    const { create } = prismaMock.user.upsert.mock.calls[0]![0];
    expect(create).toMatchObject({ email: 'admin@ino.sn', role: 'SUPERADMIN' });
    expect(prismaMock.adminAction.create).toHaveBeenCalledOnce();
  });
});
