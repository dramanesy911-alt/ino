import 'server-only';
import { createAccessToken, createRefreshToken } from '@/lib/server/auth';

// The mobile app gets its tokens in the response body and sends the access
// token as `Authorization: Bearer`. It has no cookies.

export interface SessionUser {
  id: string;
  email: string | null;
  phone: string | null;
  name: string | null;
  tokenVersion: number;
}

export const SESSION_USER_SELECT = {
  id: true,
  email: true,
  phone: true,
  name: true,
  tokenVersion: true,
  status: true,
} as const;

export async function createMobileSession(user: SessionUser) {
  const accessToken = await createAccessToken({
    sub: user.id,
    email: user.email ?? '',
    tokenVersion: user.tokenVersion,
  });
  const refreshToken = await createRefreshToken(user.id, user.tokenVersion);
  return {
    accessToken,
    refreshToken,
    user: { id: user.id, email: user.email, phone: user.phone, name: user.name },
  };
}
