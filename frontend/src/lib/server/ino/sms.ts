import 'server-only';

// Simulated SMS until a provider is chosen: the message is printed in the
// server console during development, and nothing is ever sent in production.

export function isSmsAvailable(): boolean {
  return process.env.NODE_ENV !== 'production';
}

export async function sendSms(phone: string, text: string): Promise<void> {
  if (!isSmsAvailable()) throw new Error('SMS_NOT_CONFIGURED');
  console.info(`[SMS simulé] ${phone}: ${text}`);
}
