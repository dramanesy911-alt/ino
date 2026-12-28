import 'server-only';

// SMS through the Orange Sénégal API (developer.orange.com, "SMS Senegal").
// Without keys, development prints the message in the server console and
// production sends nothing.

const TOKEN_URL = 'https://api.orange.com/oauth/v3/token';
// Orange's fixed sender address for Senegal.
const SENDER = 'tel:+2210000';
const SEND_URL = `https://api.orange.com/smsmessaging/v1/outbound/${encodeURIComponent(SENDER)}/requests`;
const TIMEOUT_MS = 10_000;

let cachedToken: { value: string; expiresAt: number } | null = null;

function credentials() {
  const id = process.env.ORANGE_SMS_CLIENT_ID;
  const secret = process.env.ORANGE_SMS_CLIENT_SECRET;
  return id && secret ? { id, secret } : null;
}

export function isSmsAvailable(): boolean {
  return credentials() !== null || process.env.NODE_ENV !== 'production';
}

async function getToken(id: string, secret: string): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) return cachedToken.value;
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Orange token request failed (${res.status})`);
  const data = (await res.json()) as { access_token: string; expires_in: number | string };
  cachedToken = {
    value: data.access_token,
    // Renew a minute early.
    expiresAt: Date.now() + (Number(data.expires_in) - 60) * 1000,
  };
  return data.access_token;
}

export async function sendSms(phone: string, text: string): Promise<void> {
  const keys = credentials();
  if (!keys) {
    if (!isSmsAvailable()) throw new Error('SMS_NOT_CONFIGURED');
    console.info(`[SMS simulé] ${phone}: ${text}`);
    return;
  }
  // A custom name ("INO") only works once Orange has approved it.
  const senderName = process.env.ORANGE_SMS_SENDER_NAME;
  const res = await fetch(SEND_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await getToken(keys.id, keys.secret)}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      outboundSMSMessageRequest: {
        address: `tel:${phone}`,
        senderAddress: SENDER,
        ...(senderName ? { senderName } : {}),
        outboundSMSTextMessage: { message: text },
      },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 401) cachedToken = null;
  // The status only: the response body can repeat the phone number.
  if (!res.ok) throw new Error(`Orange SMS request failed (${res.status})`);
}
