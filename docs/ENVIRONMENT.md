# Environment configuration

VibeStore is configured entirely through environment variables. Templates live in [`.env.example`](../.env.example); copy it to `.env` at the repository root and fill in the values. **Never commit `.env`** (it is git-ignored).

This document reflects `apps/api/src/core/app-config.service.ts` (the API's Zod-validated schema), `apps/web/next.config.ts`, `apps/mobile/src/lib/config.ts` and the helper scripts.

## How each part loads configuration

| Consumer | Where it reads from |
| --- | --- |
| API (`apps/api`) | `@nestjs/config` loads `.env.local`, `.env` and `../../.env` (repo root) relative to the working directory. `AppConfigService` validates the result at boot with Zod and **fails fast** on missing/invalid required values. In containers, values come from the process environment injected by Compose/hosting. |
| Web (`apps/web`) | `next.config.ts` calls `@next/env` `loadEnvConfig` on the repo root, so `API_INTERNAL_URL` and `NEXT_PUBLIC_*` come from the same root `.env` in dev, build and `next start`. `NEXT_PUBLIC_*` values are inlined into the browser bundle at build time. |
| Mobile (`apps/mobile`) | `app.config.js` copies `EXPO_PUBLIC_API_URL` / `EXPO_PUBLIC_WEB_URL` from the root `.env` (unless already set in the shell) into `expo.extra`; `src/lib/config.ts` reads `process.env.EXPO_PUBLIC_*` first and falls back to `extra`. Expo inlines `EXPO_PUBLIC_*` at bundle time. |
| Scripts | `scripts/bootstrap-db.mjs` parses the root `.env` itself; `scripts/dev-db.mjs` uses `DEV_DB_PORT` (optional). Prisma CLI (`prisma db push`, `prisma migrate`) needs `DATABASE_URL` exported in the shell or run through `bootstrap:db`. |

## Variable reference

Legend: **required** = API refuses to start without it; optional variables have defaults.

### Core

| Variable | Required | Default | Used by | Notes |
| --- | --- | --- | --- | --- |
| `NODE_ENV` | no | `development` | API, web, Prisma | `development` \| `test` \| `production`. `production` disables the mock payment provider (and its completion endpoint) and suppresses dev email logging. Set it in every deployed environment. |
| `DATABASE_URL` | **yes** | — | API, Prisma, scripts | PostgreSQL connection string. Local default: `postgresql://postgres:postgres@localhost:55432/vibestore?schema=public`. In Compose it is overridden to point at the `postgres` service. |
| `API_PORT` | no | `4000` | API | Port the NestJS API listens on (binds `0.0.0.0`). |
| `API_PUBLIC_URL` | no | — | — | Present in `.env.example` for documentation/forward use; not read by current code. |
| `CORS_ORIGINS` | no | `http://localhost:3000` | API | Comma-separated allowlist of browser origins. Native apps and server-to-server calls send no `Origin` header and are allowed. In production every entry must be an `https://` origin. Because the web app proxies `/api/*` same-origin, the browser origin is normally just the web URL. |
| `WEB_URL` | no | first entry of `CORS_ORIGINS` | API | Public storefront origin used in transactional email links, the mock payment page and payment callback URLs. Set it explicitly when `CORS_ORIGINS` contains more than one origin. Must use `https://` in production. |

### Authentication and cookies

| Variable | Required | Default | Used by | Notes |
| --- | --- | --- | --- | --- |
| `JWT_ACCESS_SECRET` | **yes** (min 16 chars dev; min 32 random chars in production) | — | API | Signs short-lived access tokens. Use at least 32 random bytes; generate with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. Production rejects weak or placeholder values. |
| `JWT_REFRESH_SECRET` | **yes** (min 16 chars dev; min 32 random chars in production) | — | API validation only | Required by the schema, but current refresh tokens are opaque random values stored as SHA-256 hashes, so the secret is not used for signing yet. Keep it set to a distinct long random value; production rejects values equal to `JWT_ACCESS_SECRET`. |
| `JWT_ACCESS_TTL` | no | `15m` | API | Access token lifetime (`jsonwebtoken`/`@nestjs/jwt` duration string). |
| `JWT_REFRESH_TTL_DAYS` | no | `30` | API | Refresh token and web refresh-cookie lifetime, 1–365 days. |
| `COOKIE_DOMAIN` | no | empty | API | Leave empty for host-only cookies (recommended for `localhost` and single-host deployments). Set to e.g. `.vibestore.example` only when the API and web share a parent domain. |
| `COOKIE_SECURE` | no | `false` | API | Set to `true` whenever the site is served over HTTPS. Must be `true` in production; the API refuses to start otherwise. |

Cookies set by the API: `vs_access` and `vs_refresh` (httpOnly, web sessions), `vs_anon` (httpOnly, opaque guest cart id, 90 days). Native clients (`x-client-platform: ios|android`) receive tokens in the response body instead of cookies.

### Web (`apps/web`)

| Variable | Required | Default | Used by | Notes |
| --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | no | `http://localhost:3000` | Web | Canonical public origin used for metadata/base URLs. Set it to the public HTTPS origin in production. |
| `NEXT_PUBLIC_API_BASE_URL` | no | `/api` | Browser bundle | Base path the browser calls. Keep `/api` so Next.js rewrites to the API and auth cookies stay first-party. |
| `API_INTERNAL_URL` | no | `http://localhost:4000/api` | Next server + rewrites | Absolute API base **including `/api`** used by server components and the `/api/:path*` rewrite. On Compose: `http://api:4000/api`. In production with separate hosts: the API's internal URL. On Vercel Services leave this unset and use the injected binding below. |
| `API_SERVICE_URL` | no | injected by Vercel binding | Next server | Private URL of the `api` service in Vercel Services, injected automatically by `vercel.json`. Server components append `/api` when calling it. |

### AI assistant

| Variable | Required | Default | Used by | Notes |
| --- | --- | --- | --- | --- |
| `AI_PROVIDER` | no | `grounded` | API | `grounded` = deterministic retrieval over live database data, no external calls. `openai` = tool-calling model engine, which still queries the live database and falls back to `grounded` if the model call fails. |
| `OPENAI_API_KEY` | no | empty | API | Needed only for `AI_PROVIDER=openai`. The OpenAI engine is considered enabled only when this value is longer than 20 characters (`AppConfigService.aiEnabled`); otherwise the grounded engine answers. |
| `AI_MODEL` | no | `gpt-4.1-mini` | API | Model name passed to the OpenAI SDK when enabled. |
| `AI_MAX_TOKENS` | no | `900` | API | Response token cap, 100–4000. |

No AI key is required to run or ship the product; the grounded engine is the default and is always available as the non-AI/fallback path.

### Payments

| Variable | Required | Default | Used by | Notes |
| --- | --- | --- | --- | --- |
| `PAYMENT_PROVIDER` | no | `mock` | API | Default provider for checkout: `mock`, `paystack` or `flutterwave`. |
| `PAYSTACK_SECRET_KEY` | no | empty | API | Enables the Paystack adapter when longer than 10 characters. |
| `PAYSTACK_WEBHOOK_SECRET` | no | empty | API | Optional separate webhook HMAC secret; falls back to `PAYSTACK_SECRET_KEY` when empty. |
| `PAYSTACK_PUBLIC_KEY` | no | empty | — | Reserved for future client-side integrations; not read by current code. |
| `FLUTTERWAVE_SECRET_KEY` | no | empty | API | Enables the Flutterwave adapter when longer than 10 characters. |
| `FLUTTERWAVE_WEBHOOK_HASH` | no | empty | API | Shared secret expected in Flutterwave's `verif-hash` header; webhooks fail verification when empty. |

Behaviour by `NODE_ENV`:

- **Development/test** — `mock` is available and functional (`CONFIRM_MOCK` flow; `POST /api/payments/mock/:reference/complete`). Paystack/Flutterwave become selectable when their secret key is set.
- **Production** — the mock adapter is **disabled** (treated as not configured, and its completion endpoint returns 403). `PAYMENT_PROVIDER` must point to a configured real provider, otherwise checkout cannot initiate payment. Paystack/Flutterwave adapters are currently **untested** against sandbox accounts.

### Mobile (Expo)

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | no | `http://localhost:4000/api` | API base including `/api`. iOS simulator/Expo web: `http://localhost:4000/api`; Android emulator: `http://10.0.2.2:4000/api`; physical device: your machine's LAN IP. |
| `EXPO_PUBLIC_WEB_URL` | no | `http://localhost:3000` | Web origin serving `/products/*.svg` placeholder art and policy/contact pages opened from the app. |

Both values are embedded in the JS bundle at build time — rebuild/reload the app after changing them. `apps/mobile/app.config.js` reads the root `.env` so the monorepo keeps a single file; values exported in the shell take precedence.

### Seeding, scripts and CI

| Variable | Default | Notes |
| --- | --- | --- |
| `SEED_DEMO_PASSWORD` | random in local development | Password for sample accounts created by `packages/db/prisma/seed.ts` (minimum 10 characters) and used by `scripts/smoke-api.mjs`. Required when seeding sample accounts in production with `SEED_DEMO_ACCOUNTS=true`. |
| `SEED_DEMO_ACCOUNTS` | unset | Sample accounts are created in development. In production they are skipped unless this is explicitly set to `true` (not recommended for a public production database). |
| `DEV_DB_PORT` | `55432` | Port used by the embedded PostgreSQL helper (`scripts/dev-db.mjs`). Changing it requires updating `DATABASE_URL` to match. |
| `SMOKE_API_URL` | `http://localhost:4000/api` | Target API for `scripts/smoke-api.mjs`. |
| `POSTGRES_PASSWORD` | `postgres` | Read by `docker-compose.yml` for the Postgres service; keep the Compose `DATABASE_URL` password in sync. |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | — | Required by Compose (`${VAR:?}` interpolation); provide them in `.env` or the deployment secret store. |

## Provider modes at a glance

| Area | Default (no external account) | When credentials are supplied |
| --- | --- | --- |
| AI | `grounded` retrieval engine | `AI_PROVIDER=openai` + `OPENAI_API_KEY` → OpenAI tool-calling engine, automatic fallback to grounded |
| Payments | `mock` (dev only; disabled when `NODE_ENV=production`) | Paystack/Flutterwave secret keys + `PAYMENT_PROVIDER` → hosted redirect checkout and signed webhooks (untested) |
| Email | Rendered to API logs in dev | No provider adapter yet; connect a transactional email provider before launch |
| Push | Token registration endpoint only | EAS project ID + development build (`apps/mobile/src/lib/notifications.ts` reads it from Expo config) |
| Redis | Provisioned in Compose, unused | Optional integration point for shared caching, queues and rate-limit storage |

## Example: production checklist

- `NODE_ENV=production`
- `COOKIE_SECURE=true`, empty `COOKIE_DOMAIN` (or a correct parent domain)
- Fresh random `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` of at least 32 characters each, held in a secret manager
- `DATABASE_URL` with TLS to managed PostgreSQL (not the local default)
- `CORS_ORIGINS` and `WEB_URL` set to the real HTTPS storefront origin
- `NEXT_PUBLIC_SITE_URL` set to the real HTTPS storefront origin and `NEXT_PUBLIC_API_BASE_URL=/api`
- On Vercel Services, `API_SERVICE_URL` is injected by the `web` service binding; do not set it manually
- On separate hosts or Compose, `API_INTERNAL_URL` points at the API base including `/api`
- `PAYMENT_PROVIDER` set to a configured real provider (mock is disabled in production)
- `AI_PROVIDER` chosen deliberately (`grounded` or `openai` with a key and agreed data-processing terms)
- Do not set `SEED_DEMO_ACCOUNTS`; sample accounts are skipped in production
- Apply the Prisma schema through reviewed migrations (`npm run migrate:deploy -w @vibestore/db`) before serving traffic
