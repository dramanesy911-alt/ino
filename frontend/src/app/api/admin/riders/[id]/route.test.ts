import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { prismaMock } from '@/test-utils/prisma-mock';

vi.mock('@/lib/server/middleware', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/lib/server/middleware/rate-limit-by-userid', () => ({
  enforceAdminRateLimit: vi.fn().mockResolvedValue(null),
}));

import { requireAdmin } from '@/lib/server/middleware';
import { PATCH } from './route';

const complete = {
  id: 'm1',
  status: 'PENDING',
  licenseUrl: 'a|jpg',
  platePhotoUrl: 'b|jpg',
  insuranceUrl: 'c|jpg',
  identityPhotoUrl: null,
};

function patch(status: string) {
  const req = new NextRequest('https://test/api/admin/riders/m1', {
    method: 'PATCH',
    headers: { 'x-csrf-token': 't', cookie: 'app-csrf=t' },
    body: JSON.stringify({ status }),
  });
  return PATCH(req, { params: Promise.resolve({ id: 'm1' }) });
}

beforeEach(() => {
  vi.mocked(requireAdmin).mockResolvedValue({
    user: { sub: 'a1', email: 'admin@test.local' },
    admin: { id: 'a1', email: 'admin@test.local', role: 'ADMIN' },
  });
  prismaMock.$transaction.mockImplementation((async (run: (tx: unknown) => unknown) =>
    run(prismaMock)) as never);
  prismaMock.riderProfile.findUnique.mockResolvedValue(complete as never);
});

describe('PATCH /api/admin/riders/:id', () => {
  it('approves a complete file without the optional identity photo, and audits it', async () => {
    expect((await patch('APPROVED')).status).toBe(200);
    expect(prismaMock.adminAction.create.mock.calls[0]![0].data.action).toBe('rider.approve');
  });

  it('refuses to approve without insurance', async () => {
    prismaMock.riderProfile.findUnique.mockResolvedValue({
      ...complete,
      insuranceUrl: null,
    } as never);
    expect((await patch('APPROVED')).status).toBe(409);
    expect(prismaMock.riderProfile.update).not.toHaveBeenCalled();
  });

  it('is reserved to admins', async () => {
    vi.mocked(requireAdmin).mockResolvedValue(NextResponse.json({}, { status: 403 }));
    expect((await patch('APPROVED')).status).toBe(403);
    expect(prismaMock.riderProfile.update).not.toHaveBeenCalled();
  });
});
