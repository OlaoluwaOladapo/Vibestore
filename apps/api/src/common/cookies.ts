/** Cookie names shared between the API and the web app (via the /api proxy). */
export const ACCESS_COOKIE = 'vs_access';
export const REFRESH_COOKIE = 'vs_refresh';
export const ANON_COOKIE = 'vs_anon';

export const ANON_COOKIE_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;

export interface CookieOptions {
  httpOnly: boolean;
  secure: boolean;
  sameSite: 'lax' | 'strict' | 'none';
  domain?: string;
  path: string;
  maxAge?: number;
}

export function buildCookieOptions(options: {
  secure: boolean;
  domain?: string;
  path?: string;
  maxAgeMs?: number;
  sameSite?: 'lax' | 'strict' | 'none';
}): CookieOptions {
  const cookie: CookieOptions = {
    httpOnly: true,
    secure: options.secure,
    sameSite: options.sameSite ?? 'lax',
    path: options.path ?? '/',
  };
  if (options.domain) cookie.domain = options.domain;
  if (options.maxAgeMs !== undefined) cookie.maxAge = options.maxAgeMs;
  return cookie;
}
