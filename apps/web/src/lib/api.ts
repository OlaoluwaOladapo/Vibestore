import { createApiClient } from '@vibestore/api-client';

/**
 * Browser client: same-origin `/api` so httpOnly session cookies are sent and
 * Next.js proxies to the API (see next.config.ts rewrites).
 */
export const browserApi = createApiClient({
  baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? '/api',
  credentials: 'include',
});

/**
 * Server client: server components run in Node and need an absolute URL.
 * `API_INTERNAL_URL` already includes the API's `/api` global prefix. On Vercel
 * Services, the `API_SERVICE_URL` binding points at the private API service
 * root, so append `/api` to it.
 */
const serviceBase = process.env.API_SERVICE_URL
  ? `${process.env.API_SERVICE_URL.replace(/\/$/, '')}/api`
  : undefined;
const internalBase = (process.env.API_INTERNAL_URL ?? serviceBase ?? 'http://localhost:4000/api').replace(/\/$/, '');
export const serverApi = createApiClient({
  baseUrl: internalBase,
  credentials: 'omit',
  fetchImpl: fetch,
});

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
