# Architecture

## 1. Overview

VibeStore is a modular monolith API with three clients (Next.js web, Expo mobile, and the admin portal built into the web app). All clients talk to the same NestJS API under `/api` and share business rules from `@vibestore/shared`.

```
                     ┌──────────────────────────────┐
   Browser ────────► │ Next.js web (apps/web)       │
   (customer/admin)  │  storefront + /admin         │
                     │  rewrites /api/* ────────┐   │
                     └──────────────────────────┼───┘
                                                ▼
   Expo app ──────────────────────────►  NestJS API (apps/api)  ──► PostgreSQL (Prisma)
   (iOS / Android)   Bearer tokens          /api/*                    └─ embedded PG :55432 (dev)
                     x-client-platform                                  or Postgres 16 (Docker)
                                                │
                                                ├─► AI engine: grounded (default) | OpenAI
                                                ├─► Payment adapters: mock | Paystack | Flutterwave
                                                └─► Notification sinks: dev log mailer | push tokens
```

Key design choices:

- **One API for all clients.** Web calls same-origin `/api/*`, which Next rewrites to `API_INTERNAL_URL`; the API remains independently deployable. Mobile calls `EXPO_PUBLIC_API_URL` directly.
- **Shared domain logic.** Money handling, pricing (price lists + quantity breaks), availability policy, RBAC, Zod contracts and DTOs live in `packages/shared` and are used by both API and clients (e.g. the web checkout and mobile checkout compute an *estimate* with the same `computeTotals`, while the API remains the source of truth at placement).
- **Modular monolith.** Each domain lives in `apps/api/src/modules/<domain>` with controller → service → Prisma. Cross-cutting concerns live in `src/common` (guards, decorators, Zod pipe, error filter, cookies, slug) and `src/core` (config validation, Prisma service, settings, audit).
- **Configurable inventory model.** `Availability` (sellable quantity, state, policy) is deliberately separate from physical `InventoryLocation` / `InventoryLevel` so the operating model can change without schema rewrites.
- **Provider adapters.** Payments and AI sit behind interfaces so providers can be swapped or disabled by configuration.

## 2. API modules (`apps/api/src/modules`)

| Module | Base path | Highlights |
| --- | --- | --- |
| `auth` | `/api/auth` | Register, login, refresh rotation, logout, `me`, profile update, change/forgot/reset password, verify email, delete account. Rate-limited via `@nestjs/throttler`. |
| `catalogue` | `/api/products`, `/api/categories`, `/api/collections`, `/api/search` | Product listing with filters/sort/pagination, product detail, related, compare, category and collection browsing, search ranking. |
| `pricing` | (shared services) | `PricingService` resolves a `PriceContext` (RETAIL vs BUSINESS list) and unit prices with quantity breaks. `AvailabilityService` applies the variant policy and store default. |
| `cart` | `/api/cart` | Guest cart via `vs_anon` cookie, authenticated cart, merge on sign-in, line add/update/remove, coupon apply/remove, live total and warnings. |
| `orders` | `/api/checkout`, `/api/orders` | Checkout quote (delivery options, tax, totals), order placement with stock reservation and idempotency, list/detail, cancel, pay-again. |
| `payments` | `/api/payments` | Provider listing, mock completion, status lookup, provider webhooks. |
| `business` | `/api/business` | Apply, own status, business orders, invoices. |
| `account` | `/api/account` (+ content routes) | Addresses, saved products, consent records, newsletter, contact messages. |
| `ai` | `/api/ai` | `GET status`, `POST chat`, `GET conversations`; engine selection and persistence. |
| `notifications` | `/api/notifications` | Push token registration/removal; dev email rendering in `NotificationsService`. |
| `admin` | `/api/admin` | Dashboard stats, products/variants/pricing/availability, orders/status, customers, business review, promotions, delivery options, settings, audit log. |
| `health` | `/api/health` | Liveness/dependency summary. |

Global behaviour (see `src/main.ts` and `src/app.module.ts`):

- Global prefix `api`; Helmet (CSP disabled at API level; the web app owns page CSP concerns), compression, cookie parser, CORS allowlist from `CORS_ORIGINS` with credentials.
- `x-request-id` accepted or generated and echoed; `trust proxy = 1`.
- Global `AllExceptionsFilter` produces a consistent error envelope (`{ error: { code, message, details?, requestId } }`), and `ZodPipe` validates request bodies/queries against shared contracts.
- `rawBody: true` so payment webhook signatures can be verified over the exact bytes.

## 3. Identity and sessions

- **Passwords** are hashed with Argon2 (`@node-rs/argon2`).
- **Access token**: short-lived JWT (`JWT_ACCESS_TTL`, default 15m), contains user id/role/session linkage.
- **Refresh token**: opaque random token, stored hashed with expiry and rotation metadata. Reuse/rotation is handled by `AuthService`.
- **Web** receives httpOnly `vs_access` and `vs_refresh` cookies (SameSite/secure configurable via `COOKIE_SECURE`, `COOKIE_DOMAIN`). Because the browser calls same-origin `/api/*` through Next rewrites, cookies are first-party.
- **Native** sends `x-client-platform: ios|android`. The auth controller then returns tokens in the response body instead of setting cookies; the app stores them in `expo-secure-store` (`src/lib/tokens.ts`), sends `Authorization: Bearer …`, and calls `POST /api/auth/refresh { refreshToken }` on 401 before retrying.
- **Guests** get a random opaque `vs_anon` id in an httpOnly cookie (90 days); guest carts are keyed by that id and never trusted for pricing or ownership. On sign-in the guest cart is merged into the customer's cart. Mobile keeps its own cookie jar (`src/lib/api.ts`) because React Native's fetch does not persist cookies.
- **Guards**: `JwtAuthGuard` (global, opt-out with `@Public()`) and `PermissionsGuard` (`@RequirePermissions(...)`). `@CurrentUser()` exposes id/role. The permission map lives in `packages/shared/src/permissions.ts`.

## 4. Catalogue, pricing and availability

- Products have variants; prices are rows keyed by `(variant, priceList, minQuantity)`. `resolveUnitPrice` selects the row with the largest `minQuantity <= quantity`, so quantity breaks are data, not code.
- A shopper's `PriceContext` is RETAIL by default and switches to the assigned BUSINESS price list when signed in as a member of an approved business account (with retail fallback where a business price is missing). The same context flows to cart, checkout, AI tools and product cards.
- Availability: each variant has sellable quantity, state and policy (`TRACK_RESERVATIONS`, `ALLOW_BACKORDER`, `SUPPLIER_CONFIRMATION`). `canFulfil(snapshot, qty)` is the single decision function used by cart and checkout to decide purchasability, max quantity, backorder/confirmation flags and customer-facing labels. Labels never promise delivery dates.
- Order placement reserves sellable stock in a transaction, records an `OrderStatusEvent`, and releases reservation on cancellation or mock cancellation.

## 5. Checkout and payments

1. `GET /api/checkout/quote` validates the cart, computes totals from the live cart, exposes delivery options and tax mode/rate.
2. `POST /api/checkout` validates contact/address/delivery option, recomputes totals server-side, accepts an optional `Idempotency-Key`/`idempotencyKey`, creates the order in `PENDING_PAYMENT`, reserves stock if the policy requires it, and initiates payment through the active adapter.
3. Response `nextAction`:
   - `CONFIRM_MOCK` — development mock provider; client calls `POST /api/payments/mock/:reference/complete { outcome: 'success' | 'cancel' }`.
   - `REDIRECT` — hosted provider page; client opens the authorization URL. The provider webhook (`POST /api/payments/webhooks/:provider`) confirms and transitions the order. Web has `/checkout/callback` for the return journey.
4. Order state then moves through `PAID → PROCESSING → READY_FOR_FULFILMENT → SHIPPED → DELIVERED`, or `CANCELLED`/`REFUNDED`. Staff transitions are validated in the admin service and audited.

The mock provider is clearly signalled in the UI ("demonstration payment provider … no real money is taken").

## 6. AI shopping assistant

- `AiService` builds an `AiEngineContext` from the request: authenticated user id (if any), live cart, price context, optional context product slug and history. Customer names are passed only in memory and kept out of logs.
- **Grounded engine** (`grounded.engine.ts`, default): deterministic intent classification (greeting, capabilities, human handoff, order status, cart summary, delivery information, comparison, product search). Budget phrases are parsed (`parseBudget`) and stripped before token search; results are filtered to live catalogue cards with real prices and availability labels, sorted per intent, and capped. Order queries read only `where: { userId }`.
- **OpenAI engine** (`openai.engine.ts`): enabled when `AI_PROVIDER=openai` and `OPENAI_API_KEY` is present. It exposes server-side tools that query the live database/catalogue/cart/orders for the current user and instructs the model never to invent facts and to hand off to support. Any failure falls back to the grounded engine.
- Every reply records `source` (`grounded` | `openai`), suggested actions and product cards. Actions use web-style hrefs (`/products/:slug`, `/categories/:slug`, `/cart`, `/contact`, `/compare`, …); the mobile assistant screen maps these to its own routes or opens the web page for policy/contact pages.
- Conversations and messages persist in `AIConversation` / `AIMessage` for signed-in users and guests. Refunds, returns, complaints, damaged items and account changes trigger `handoff: true` with contact/support actions.

## 7. Web application (`apps/web`)

- Next.js App Router. Server components use `serverApi` (`src/lib/api.ts`) to call the API server-side with `API_INTERNAL_URL`; interactive islands are client components under `src/components` (e.g. `cart-client`, `checkout-client`, `admin-*`).
- `next.config.ts` loads the monorepo root `.env` through `@next/env` so `API_INTERNAL_URL` and `NEXT_PUBLIC_*` are shared with API and scripts. It rewrites `/api/:path*` to the API and sets basic security headers (`nosniff`, referrer policy, frame denial, permissions policy).
- Styling uses Tailwind CSS 4 with design tokens mapped to CSS variables matching `packages/shared/src/design-tokens.ts` (ink `#171717`, canvas `#FFFFFF`, warm surface `#F7F6F3`, muted `#77736D`, violet `#5737E8`, border `#E8E6E1`).
- Product art is rendered with plain `<img>` from `public/products/*.svg` (original placeholder plates), avoiding the Next image optimiser for SVGs.
- Catalogue pages are dynamic so prices and availability are always live.
- Admin UI (`/admin`) checks the staff member's permissions via `permissionsForRole`/`hasPermission` to render only permitted tabs/actions; the API enforces the same permissions independently.

## 8. Mobile application (`apps/mobile`)

- Expo SDK 58 with expo-router (file-based routes). Root `_layout.tsx` mounts `SafeAreaProvider`, `SessionProvider`, `CartProvider` and a `Stack`; `(tabs)/_layout.tsx` uses `Tabs` from `expo-router/js-tabs` for Home, Browse, Bag, Saved, Account.
- Screens: product detail, assistant, sign-in/register, checkout and order detail live outside the tab group as stack screens. `+not-found` handles unknown routes.
- `src/lib/api.ts` wraps fetch: injects `x-client-platform`, Bearer access token, cookie jar for `vs_anon`, retries once after refreshing on 401 and emits session-expiry when refresh fails.
- `src/lib/session.tsx` restores tokens from secure storage, refreshes the user, handles sign-in/register/sign-out. `src/lib/cart.tsx` reloads the cart whenever the signed-in identity changes.
- `src/components/product-image.tsx` renders `.svg` URLs via `SvgUri` (react-native-svg) resolved against `EXPO_PUBLIC_WEB_URL`, and raster URLs via the platform `Image`.
- Checkout requires sign-in, uses `checkout.quote()`, places the order and completes the mock payment in-app before navigating to the order detail. Redirect providers are opened with `Linking.openURL`.
- Push: `src/lib/notifications.ts` configures the foreground handler and Android channel, requests permission, reads the EAS project id from `expo-constants`, obtains an Expo push token and registers it with the API. Without an EAS project id it returns a clear explanation instead of crashing.

## 9. Data and delivery infrastructure

- Prisma connects via `DATABASE_URL`. The generated client is wrapped by `PrismaService` (`apps/api/src/core/prisma.service.ts`). See `docs/DATABASE.md`.
- Local dev: `embedded-postgres` cluster under `.data/pg` on `:55432`; production/staging: managed PostgreSQL or the Compose service.
- Docker: a single root `Dockerfile` (multi-stage: deps → builder → runtime) builds the monorepo and is used by both `api` (NestJS) and `web` (Next.js) services in `docker-compose.yml`, alongside Postgres 16 and Redis 7. The API rewrite target defaults to `http://api:4000/api` at image build time.
- Vercel: the root `vercel.json` uses Vercel Services to build `apps/web` (Next.js) and `apps/api` (NestJS) into one project. Public `/api/*` requests route to the API service, all other paths route to the web service, and the web server reaches the API privately through the `API_SERVICE_URL` service binding.
- CI (`.github/workflows/ci.yml`): a `verify` job (Node 22, `npm ci`, Prisma generate/build packages/API/web, typecheck all workspaces including mobile, unit tests) and a `smoke` job with a PostgreSQL 16 service container that pushes the schema, seeds, starts the built API and runs `scripts/smoke-api.mjs`.

## 10. Extension points

- **Redis**: add cache/rate-limit storage and a queue for email/push dispatch and reservation expiry.
- **Payment adapters**: implement `PaymentProviderAdapter` and register it in `PaymentsModule`; add sandbox tests for webhooks.
- **AI engines**: implement the same `respond(ctx)` contract; register in `AiModule`.
- **Storage/CDN**: replace placeholder media URLs with S3-compatible storage and signed uploads.
- **Search**: move ranking to PostgreSQL full-text or a dedicated service when the catalogue outgrows the in-memory scorer.
