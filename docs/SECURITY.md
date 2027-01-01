# Security overview

This document summarises the security controls implemented in the VibeStore codebase and the guardrails applied to the AI shopping assistant.

## Authentication and sessions

- **Passwords** are hashed with Argon2 (`@node-rs/argon2`). Login always performs a verification step, including for unknown emails, to avoid account-enumeration timing differences.
- **Access tokens** are short-lived JWTs signed with `JWT_ACCESS_SECRET` (default lifetime 15 minutes).
- **Refresh tokens** are 256-bit opaque random values; only their SHA-256 hash is stored. Tokens rotate on refresh, and expired, revoked or reused tokens are rejected.
- **Web sessions** use `httpOnly`, `SameSite=Lax` cookies (`vs_access`, `vs_refresh`) with `Secure` controlled by `COOKIE_SECURE`. The browser calls same-origin `/api/*`, which is routed to the API by Next.js or Vercel Services, so session cookies remain first-party.
- **Native sessions** send `x-client-platform: ios|android` and receive tokens in the response body for storage in `expo-secure-store`.
- **Password reset and email verification** use single-use hashed tokens with expiry. Password resets revoke existing sessions, and changing a password requires the current password.
- **Account status** is checked at login and refresh; suspension and deletion revoke refresh tokens. Role or status changes take effect on access-token expiry or at refresh.
- **Guest identity** is an opaque random identifier in an `httpOnly` cookie used only to key a guest cart. It is never trusted for pricing, ownership or authorisation.

## Authorisation and auditing

- Every request passes through rate limiting, authentication (`JwtAuthGuard`) and permission checks (`PermissionsGuard`). Public endpoints opt out explicitly with `@Public()`.
- Role-to-permission mappings live in `packages/shared/src/permissions.ts`. Client-side checks only hide UI; the API enforces permissions independently.
- Orders, addresses, saved items, consent records, business records and AI order lookups are scoped to the authenticated user or their approved business membership.
- Business pricing context is resolved server-side from approved business membership and its assigned price list.
- Privileged and state-changing operations write audit events through `AuditService` (`AuditEvent`).

## Request handling and validation

- Helmet sets security headers on API responses; `x-powered-by` is disabled, and HSTS is enabled in production.
- CORS is restricted to the `CORS_ORIGINS` allowlist. Unsafe requests carrying a disallowed `Origin` header are also rejected by an origin guard, while requests without `Origin` (native apps, server-to-server calls, payment webhooks) follow the normal auth and webhook checks.
- The web app adds `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy` and, in production, `Strict-Transport-Security`.
- Every request gets a validated or generated `x-request-id` returned in the response and error envelope.
- A global exception filter returns a consistent `{ error: { code, message, details?, requestId } }` envelope and never exposes stack traces or internals.
- Request bodies and queries are validated with Zod schemas. Prisma uses parameterised queries.
- `rawBody` capture is enabled only so payment webhooks can verify signatures over exact request bytes.
- Rate limiting uses `@nestjs/throttler` globally and tightens limits on authentication, refresh, reset and AI endpoints. Use a shared broker-backed limiter when running multiple API instances behind public traffic.
- Zod configuration validation fails API startup in production if secrets are weak or reused, `COOKIE_SECURE` is false, or origins are not HTTPS.

## Payments

- Raw card data never reaches VibeStore; provider-hosted redirect flows are used.
- Payment state transitions are idempotent, keyed by provider reference.
- Webhooks verify provider signatures over the raw request body with constant-time comparison and re-verify the transaction against the provider before marking an order paid.
- The mock payment provider is disabled when `NODE_ENV=production`.

## Data protection

- Secrets are read only from environment variables. `.env` is git-ignored; only `NEXT_PUBLIC_*` and `EXPO_PUBLIC_*` values are exposed to clients.
- API responses never include password hashes, token hashes or other users' data.
- Account deletion revokes refresh tokens and deletes or anonymises personal data; order records may be retained for accounting and legal obligations under the operator's retention policy.
- Consent records capture immutable choices with timestamps.
- AI conversations are stored per user or anonymous identifier, capped in message length and history size, and removed on account deletion where applicable.

## AI guardrails

The shopping assistant (`apps/api/src/modules/ai/`) follows these rules:

1. **Retrieve, never invent.** Product cards, prices, stock, delivery options and order statuses come from the live database. The model may not author prices, stock levels, delivery dates or order statuses.
2. **Safe default engine.** `grounded` is deterministic retrieval with no external calls. `openai` exposes only server-side read tools over the same data and falls back to `grounded` on model errors. Standard search, filters and help pages remain available without AI.
3. **Own data only.** Order and cart tools are scoped to the authenticated caller; guests are asked to sign in for order questions.
4. **Structured tool output.** The model receives structured DTOs rather than raw database credentials or unrestricted SQL.
5. **Human handoff.** Refunds, returns, complaints, damaged items, account changes and requests for a person set `handoff: true` with support links.
6. **Honest copy.** Reply templates use verified database facts and avoid unverified delivery or authenticity claims.
7. **Transparency and limits.** Replies include the engine source and disclaimer; `/api/ai/status` reports the active engine; chat endpoints are rate-limited and token/history sizes are capped.

## Reporting a vulnerability

Please report suspected security issues privately to the repository maintainer (for example through GitHub's private vulnerability reporting for this repository) instead of opening a public issue. Include reproduction steps and the affected component, and avoid including real credentials or personal data.
