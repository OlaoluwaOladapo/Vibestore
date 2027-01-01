import Constants from 'expo-constants';

const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string | undefined>;

/** API base (includes the `/api` prefix). Set EXPO_PUBLIC_API_URL per environment. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? extra.apiUrl ?? 'http://localhost:4000/api').replace(/\/$/, '');

/** Public web origin, used for catalogue art and policy/support pages. */
export const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? extra.webUrl ?? 'http://localhost:3000').replace(/\/$/, '');

/** Turn a root-relative catalogue image path (e.g. `/products/x.svg`) into an absolute URL. */
export function assetUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url;
  return `${WEB_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

/** Open a page on the public website (policies, contact, etc.). */
export function webPageUrl(path: string): string {
  return `${WEB_URL}${path.startsWith('/') ? '' : '/'}${path}`;
}
