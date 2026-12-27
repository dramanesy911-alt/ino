import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { prismaMock } from '@/test-utils/prisma-mock';
import { verifyRefreshToken, verifyToken } from '@/lib/server/auth';
import { hashPhoneCode } from '@/lib/server/ino/phone-code';
import { POST } from './route';

const phone = '+221771234567';

function request(body: unknown): NextRequest {
  return new NextRequest('https://test/api/mobile/auth/phone/verify', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const storedCode = {
  phone,
  codeHash: hashPhoneCode(phone, '123456'),
  expiresAt: new Date(Date.now() + 60_000),
  attempts: 0,
  createdAt: new Date(),
};

const account = {
  id: 'u1',
  email: null,
  phone,
  name: 'Awa',
  tokenVersion: 0,
  status: 'ACTIVE',
};

beforeEach(() => {
  prismaMock.phoneCode.findUnique.mockResolvedValue(storedCode);
  prismaMock.phoneCode.updateMany.mockResolvedValue({ count: 1 });
  prismaMock.phoneCode.deleteMany.mockResolvedValue({ count: 1 });
  prismaMock.user.upsert.mockResolvedValue(account as never);
});

describe('POST /api/mobile/auth/phone/verify', () => {
  it('creates the account and returns usable tokens', async () => {
    const res = await POST(request({ phone: '77 123 45 67', code: '123456', name: 'Awa' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect((await verifyToken(body.accessToken))?.sub).toBe('u1');
    expect((await verifyRefreshToken(body.refreshToken))?.sub).toBe('u1');
    expect(body.user).toEqual({ id: 'u1', email: null, phone, name: 'Awa' });
  });

  it('rejects a wrong code without creating an account', async () => {
    const res = await POST(request({ phone, code: '000000' }));
    expect((await res.json()).error).toBe('CODE_INVALID');
    expect(prismaMock.user.upsert).not.toHaveBeenCalled();
  });

  it('stops after too many attempts, even with the right code', async () => {
    prismaMock.phoneCode.updateMany.mockResolvedValue({ count: 0 });
    const res = await POST(request({ phone, code: '123456' }));
    expect(res.status).toBe(429);
    expect(prismaMock.user.upsert).not.toHaveBeenCalled();
  });

  it('rejects an expired code', async () => {
    prismaMock.phoneCode.findUnique.mockResolvedValue({
      ...storedCode,
      expiresAt: new Date(Date.now() - 1),
    });
    const res = await POST(request({ phone, code: '123456' }));
    expect((await res.json()).error).toBe('CODE_EXPIRED');
  });

  it('refuses a suspended account', async () => {
    prismaMock.user.upsert.mockResolvedValue({ ...account, status: 'SUSPENDED' } as never);
    const res = await POST(request({ phone, code: '123456' }));
    expect(res.status).toBe(403);
  });
});
