// Calls to the INO server. See docs/ino-mobile-auth.md.
export const API_URL = 'https://ino-three.vercel.app';

export interface User {
  id: string;
  email: string | null;
  phone: string | null;
  name: string | null;
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface Quote {
  distanceMeters: number;
  durationSeconds: number;
  price: number;
}

const MESSAGES: Record<string, string> = {
  OUT_OF_ZONE: 'INO est disponible à Dakar pour le moment.',
  INVALID_PHONE: 'Numéro invalide. Exemple : 77 123 45 67',
  SMS_NOT_CONFIGURED: "L'envoi de SMS n'est pas encore activé. Connectez-vous par e-mail.",
  SMS_FAILED: "Le SMS n'est pas parti. Réessayez.",
  CODE_INVALID: 'Code incorrect.',
  CODE_EXPIRED: 'Code expiré, demandez-en un nouveau.',
  TOO_MANY_CODE_ATTEMPTS: "Trop d'essais. Demandez un nouveau code.",
  TOO_MANY_CODE_REQUESTS: 'Trop de demandes. Patientez un peu.',
  INVALID_CREDENTIALS: 'E-mail ou mot de passe incorrect.',
  VALIDATION_FAILED: 'Vérifiez les informations saisies.',
  EMAIL_NOT_VERIFIED: "Vérifiez d'abord votre e-mail.",
  ACCOUNT_SUSPENDED: 'Ce compte est suspendu.',
  LOCKED_OUT: 'Compte bloqué 15 minutes après trop d’essais.',
  TOO_MANY_LOGIN_ATTEMPTS: 'Trop d’essais. Patientez 15 minutes.',
};

export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(MESSAGES[code] ?? 'Une erreur est survenue. Réessayez.');
  }
}

async function post<T>(path: string, body: unknown, accessToken?: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method: 'POST',
      // No cookies in the app: the server only needs the CSRF header to be present.
      headers: {
        'content-type': 'application/json',
        'x-csrf-token': 'mobile',
        ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(body),
    });
  } catch {
    // Never retried: a repeated POST could do the same thing twice.
    throw new Error('Pas de connexion internet.');
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new ApiError(data?.error ?? 'UNKNOWN', res.status);
  return data;
}

export const requestCode = (phone: string) =>
  post<{ ok: true }>('/api/mobile/auth/phone/request-code', { phone });

export const verifyCode = (phone: string, code: string) =>
  post<Session>('/api/mobile/auth/phone/verify', { phone, code });

export const loginWithEmail = (email: string, password: string) =>
  post<Session>('/api/mobile/auth/login', { email, password });

export const refresh = (refreshToken: string) =>
  post<Session>('/api/mobile/auth/refresh', { refreshToken });

type Point = { lat: number; lng: number };

export const fetchQuote = (accessToken: string, pickup: Point, dropoff: Point) =>
  post<Quote>(
    '/api/mobile/rides/quote',
    {
      pickup: { lat: pickup.lat, lng: pickup.lng },
      dropoff: { lat: dropoff.lat, lng: dropoff.lng },
    },
    accessToken,
  );
