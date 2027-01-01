import { Platform } from 'react-native';
import { ApiError, createApiClient } from '@vibestore/api-client';
import { API_URL } from './config';
import { tokenStore } from './tokens';

/**
 * Native HTTP layer.
 *
 * - Adds `x-client-platform` so the API returns bearer tokens instead of
 *   cookie-only sessions.
 * - Adds `Authorization: Bearer <access>` from secure storage.
 * - Transparently rotates the refresh token once on a 401 and retries.
 * - Keeps a small cookie jar for the anonymous cart identifier (`vs_anon`),
 *   which React Native's fetch does not persist reliably across requests.
 */

const isNativePlatform = Platform.OS === 'ios' || Platform.OS === 'android';
const cookieJar = new Map<string, string>();

function absorbCookies(response: Response) {
  if (!isNativePlatform) return;
  const headers = response.headers as Headers & { getSetCookie?: () => string[] };
  let entries: string[] = [];
  if (typeof headers.getSetCookie === 'function') {
    entries = headers.getSetCookie();
  } else {
    const raw = response.headers.get('set-cookie');
    if (raw) entries = [raw];
  }
  for (const entry of entries) {
    // Multiple cookies may be folded into one header value.
    for (const part of entry.split(/,(?=\s*[A-Za-z0-9_-]+=)/)) {
      const [pair = ''] = part.split(';');
      const index = pair.indexOf('=');
      if (index <= 0) continue;
      const name = pair.slice(0, index).trim();
      const value = pair.slice(index + 1).trim();
      if (!value || /max-age=0/i.test(part) || /expires=thu, 01 jan 1970/i.test(part)) cookieJar.delete(name);
      else cookieJar.set(name, value);
    }
  }
}

const sessionListeners = new Set<() => void>();

/** Notified when the refresh token is no longer valid and the user must sign in again. */
export function onSessionExpired(listener: () => void): () => void {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}

let refreshPromise: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const refreshToken = await tokenStore.getRefresh();
    if (!refreshToken) return false;
    try {
      const response = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'x-client-platform': Platform.OS },
        body: JSON.stringify({ refreshToken }),
      });
      if (!response.ok) {
        await tokenStore.clear();
        sessionListeners.forEach((listener) => listener());
        return false;
      }
      const data = (await response.json()) as { accessToken?: string; refreshToken?: string };
      if (!data.accessToken || !data.refreshToken) return false;
      await tokenStore.set(data.accessToken, data.refreshToken);
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

async function buildHeaders(init?: RequestInit): Promise<Headers> {
  const headers = new Headers(init?.headers as HeadersInit | undefined);
  const platform = isNativePlatform ? Platform.OS : 'web';
  headers.set('x-client-platform', platform);
  const accessToken = await tokenStore.getAccess();
  if (accessToken && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${accessToken}`);
  if (isNativePlatform && cookieJar.size > 0) {
    headers.set('Cookie', Array.from(cookieJar.entries()).map(([key, value]) => `${key}=${value}`).join('; '));
  }
  return headers;
}

const appFetch: typeof fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  let response = await fetch(input, { ...init, headers: await buildHeaders(init) });
  absorbCookies(response);

  const isAuthEndpoint = /\/auth\/(login|register|refresh|logout)$/.test(url.split('?')[0] ?? '');
  if (response.status === 401 && !isAuthEndpoint) {
    const refreshed = await refreshSession();
    if (refreshed) {
      response = await fetch(input, { ...init, headers: await buildHeaders(init) });
      absorbCookies(response);
    }
  }
  return response;
};

export const api = createApiClient({
  baseUrl: API_URL,
  fetchImpl: appFetch,
  credentials: isNativePlatform ? 'omit' : 'include',
});

/** Human-readable message for any thrown error (API envelope, network, fallback). */
export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) {
    if (/Network request failed|Failed to fetch|Load failed/i.test(error.message)) {
      return 'We could not reach VibeStore. Check your connection and try again.';
    }
    return error.message;
  }
  return fallback;
}

export function fieldError(error: unknown, field: string): string | undefined {
  return error instanceof ApiError ? error.fieldErrors[field] : undefined;
}

/** Clear local session tokens and notify the session provider. */
export async function clearLocalSession(): Promise<void> {
  await tokenStore.clear();
  sessionListeners.forEach((listener) => listener());
}

/**
 * Complete a redirect-based payment next action (mock provider in development).
 * Real providers return REDIRECT URLs and are completed by webhooks.
 */
export async function completeMockPayment(reference: string): Promise<void> {
  await api.payments.completeMock(reference, 'success');
}
