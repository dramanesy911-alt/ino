import { afterEach, describe, expect, it, vi } from 'vitest';
import { isSmsAvailable, sendSms } from './sms';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('sendSms', () => {
  it('sends nothing in production without keys', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ORANGE_SMS_CLIENT_ID', '');
    expect(isSmsAvailable()).toBe(false);
    await expect(sendSms('+221771234567', 'x')).rejects.toThrow('SMS_NOT_CONFIGURED');
  });

  it('gets a token once, then sends through Orange', async () => {
    vi.stubEnv('ORANGE_SMS_CLIENT_ID', 'id');
    vi.stubEnv('ORANGE_SMS_CLIENT_SECRET', 'secret');
    const fetchMock = vi.fn(async (url: string) =>
      url.endsWith('/token')
        ? Response.json({ access_token: 'tok', expires_in: '3600' })
        : new Response(null, { status: 201 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await sendSms('+221771234567', 'Bonjour');
    await sendSms('+221771234567', 'Encore');

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const [url, init] = fetchMock.mock.calls[1] as unknown as [string, RequestInit];
    expect(url).toContain('/outbound/tel%3A%2B2210000/requests');
    expect(JSON.parse(init.body as string).outboundSMSMessageRequest.address).toBe(
      'tel:+221771234567',
    );
  });
});
