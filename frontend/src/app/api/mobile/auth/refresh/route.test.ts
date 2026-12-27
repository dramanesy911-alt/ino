import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { prismaMock } from '@/test-utils/prisma-mock';
import { createAccessToken, createRefreshToken } from '@/lib/server/auth';
import { POST } from './route';

function request(refreshToken: string): NextRequest {
  return new NextRequest('https://test/api/mobile/auth/refresh', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
}

const account = {
  id: 'u1',
  email: null,
  phone: '+221771234567',
  name: null,
  tokenVersion: 1,
  status: 'ACTIVE',
};

describe('POST /api/mobile/auth/refresh', () => {
  it('returns a new pair for a valid refresh token', async () => {
    prismaMock.user.findUnique.mockResolvedValue(account as never);
    const res = await POST(request(await createRefreshToken('u1', 1)));
    expect(res.status).toBe(200);
  });

  it('refuses a revoked token', async () => {
    prismaMock.user.findUnique.mockResolvedValue(account as never);
    const res = await POST(request(await createRefreshToken('u1', 0)));
    expect(res.status).toBe(401);
  });

  it('refuses an access token', async () => {
    const access = await createAccessToken({ sub: 'u1', email: '', tokenVersion: 1 });
    const res = await POST(request(access));
    expect(res.status).toBe(401);
  });
});
