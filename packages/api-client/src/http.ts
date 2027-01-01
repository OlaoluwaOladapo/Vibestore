/** Error thrown for any non-2xx API response, carrying the API's error envelope. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly requestId?: string;

  constructor(status: number, body: unknown, fallbackMessage = 'Something went wrong. Please try again.') {
    const envelope = body as { error?: { code?: string; message?: string; details?: unknown; requestId?: string } } | null;
    super(envelope?.error?.message ?? fallbackMessage);
    this.name = 'ApiError';
    this.status = status;
    this.code = envelope?.error?.code ?? 'REQUEST_FAILED';
    this.details = envelope?.error?.details;
    this.requestId = envelope?.error?.requestId;
  }

  /** Field-level validation errors when the API returned them. */
  get fieldErrors(): Record<string, string> {
    const details = this.details as { fieldErrors?: Record<string, string> } | undefined;
    return details?.fieldErrors ?? {};
  }
}

export type QueryValue = string | number | boolean | null | undefined;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  /** Next.js fetch cache control (server components). */
  cache?: RequestCache;
  signal?: AbortSignal;
}

export interface ApiClientOptions {
  /** Absolute (server) or root-relative (browser) API base, e.g. "/api". */
  baseUrl: string;
  fetchImpl?: typeof fetch;
  /** Extra headers on every request (e.g. x-client-platform for native). */
  defaultHeaders?: Record<string, string>;
  credentials?: RequestCredentials;
}

export function buildQuery(query?: Record<string, QueryValue>): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const serialised = params.toString();
  return serialised ? `?${serialised}` : '';
}

export function createHttpClient(options: ApiClientOptions) {
  const base = options.baseUrl.replace(/\/$/, '');
  const doFetch = options.fetchImpl ?? fetch;

  async function request<T>(path: string, init: RequestOptions = {}): Promise<T> {
    const url = `${base}${path.startsWith('/') ? path : `/${path}`}${buildQuery(init.query)}`;
    const headers: Record<string, string> = { Accept: 'application/json', ...options.defaultHeaders, ...init.headers };
    let body: BodyInit | undefined;
    if (init.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(init.body);
    }

    const response = await doFetch(url, {
      method: init.method ?? 'GET',
      headers,
      body,
      credentials: options.credentials ?? 'include',
      cache: init.cache,
      signal: init.signal,
    });

    if (response.status === 204) return undefined as T;

    const text = await response.text();
    let payload: unknown = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = text;
      }
    }

    if (!response.ok) {
      throw new ApiError(response.status, payload);
    }
    return payload as T;
  }

  return { request };
}
