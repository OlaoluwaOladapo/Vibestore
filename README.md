# VibeStore

VibeStore is a single-vendor, AI-enabled commerce platform for retail shoppers and business buyers. It combines a Next.js storefront and admin portal, a NestJS REST API, a shared PostgreSQL data layer, and an Expo mobile app in one monorepo.

## Workspaces

| Workspace | Path | Stack | Purpose |
| --- | --- | --- | --- |
| Web | `apps/web` | Next.js 16, React 19, Tailwind CSS 4 | Storefront, account area, business portal and `/admin` operations portal |
| API | `apps/api` | NestJS 12, Prisma, PostgreSQL | REST API under `/api`: auth, catalogue, cart, checkout, orders, payments, AI and admin |
| Mobile | `apps/mobile` | Expo SDK 58, React Native, expo-router | iOS/Android shopping app with tabs, assistant and checkout |
| Shared | `packages/shared` | TypeScript, Zod | Money, pricing, availability, RBAC, contracts and DTO types |
| Database | `packages/db` | Prisma 6, PostgreSQL | Schema, seed data and generated client wrapper |
| API client | `packages/api-client` | TypeScript | Typed HTTP client shared by web and mobile |

Additional files: `docs/` (architecture, database, environment and security notes), `scripts/` (local PostgreSQL helpers, product-art generator and API smoke test), `Dockerfile`, `docker-compose.yml`, `.github/workflows/ci.yml` and `vercel.json`.

## Features

- **Storefront:** home, shop, categories, collections, product detail with variants, search with filters/sorting, compare, saved items, guest cart, coupons, checkout and order history.
- **AI shopping assistant:** grounded retrieval over live catalogue, delivery, cart and order data; optional OpenAI-backed tool-calling mode with automatic fallback to the grounded engine.
- **Business accounts:** application and review flow, approved-business price lists with quantity breaks, and business ordering.
- **Admin portal:** role-gated dashboard for orders, catalogue, pricing, availability, business review, customers, promotions, delivery options, settings and audit log.
- **Mobile app:** Expo Router tabs, product browsing, assistant, secure token auth, cart and checkout.
- **Payments:** provider adapter interface with a development mock provider and configurable Paystack/Flutterwave adapters.

## Quick start

Requirements: Node.js >= 20.11, npm 10+, Git. Docker is optional for local development.

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
#    Copy .env.example to .env and replace the JWT secrets with long random values:
#    node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"

# 3. Start PostgreSQL (embedded, no Docker required: localhost:55432)
npm run db:start

# 4. Generate the Prisma client, sync the schema and seed sample data
npm run bootstrap:db

# 5. Run the API and web app in separate terminals
npm run dev -w @vibestore/api     # http://localhost:4000/api
npm run dev -w @vibestore/web     # http://localhost:3000

# 6. Optional: Expo mobile app
npm run start -w @vibestore/mobile
```

Check the API through the web proxy at `http://localhost:3000/api/health` or directly at `http://localhost:4000/api/health`.

### Local PostgreSQL without Docker

`scripts/dev-db.mjs` manages an embedded PostgreSQL cluster in `.data/pg` (git-ignored) on port `55432` with database `vibestore` and user/password `postgres`/`postgres`, matching the default `DATABASE_URL` in `.env.example`.

```bash
npm run db:start
npm run db:stop
node scripts/dev-db.mjs status
```

`npm run bootstrap:db` runs `prisma generate`, `prisma db push` and the idempotent seed. `npm run db:reset` performs a destructive reset; there is no migration baseline yet, so review [docs/DATABASE.md](docs/DATABASE.md) before using migrations.

### Sample data and local accounts

The development seed creates sample users, a sample T-shirt catalogue, collections, delivery options and a promotion. Sample account passwords are controlled by `SEED_DEMO_PASSWORD`; if it is not set in local development, the seed generates a random password and prints it once. When `NODE_ENV=production`, sample accounts are skipped unless `SEED_DEMO_ACCOUNTS=true` is explicitly set together with a strong `SEED_DEMO_PASSWORD`. Never enable sample accounts in a public production database.

### Docker

`docker-compose.yml` defines Postgres 16, Redis 7, the API and the web app. Treat the compose file and root `Dockerfile` as starter infrastructure and verify them in your environment before relying on them.

```bash
docker compose build
docker compose up -d postgres redis
docker compose run --rm api npm run bootstrap:db
docker compose up -d api web
```

Storefront: `http://localhost:3000` · API: `http://localhost:4000/api` · Postgres on host: `55432` · Redis on host: `6379`. Redis is provisioned for future caching/queues and is not consumed by the API yet.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run all workspaces in parallel through Turborepo |
| `npm run build` | Build all workspaces through Turborepo |
| `npm run typecheck` | Typecheck every workspace |
| `npm test` | Run unit tests in shared, API and web workspaces |
| `npm run db:start` / `db:stop` | Start/stop embedded PostgreSQL on `:55432` |
| `npm run bootstrap:db` | Generate Prisma client, push schema and seed sample data |
| `npm run db:reset` | Destructive database reset |
| `node scripts/smoke-api.mjs` | End-to-end API smoke test against a seeded database |
| `node scripts/generate-product-art.mjs` | Regenerate sample SVG product mockups |
| `npm run format` | Format source files with Prettier |

## Environment variables

Configuration lives in environment variables documented in [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md) and templated in [.env.example](.env.example). Copy `.env.example` to `.env` for local development and never commit `.env`.

Key production settings:

| Variable | Production requirement |
| --- | --- |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Managed PostgreSQL connection string with TLS |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Two distinct random values of at least 32 characters |
| `COOKIE_SECURE` | `true` |
| `CORS_ORIGINS`, `WEB_URL` | Your HTTPS storefront origin, e.g. `https://shop.example.com` |
| `NEXT_PUBLIC_SITE_URL` | Your HTTPS storefront origin |
| `NEXT_PUBLIC_API_BASE_URL` | `/api` |
| `PAYMENT_PROVIDER` | A configured real provider (`paystack` or `flutterwave`); `mock` is disabled in production |
| `AI_PROVIDER` | `grounded` (default) or `openai` with `OPENAI_API_KEY` |

The API fails fast at startup if production configuration is missing, weak or non-HTTPS.

## Deploying to Vercel

The repository includes a root `vercel.json` using [Vercel Services](https://vercel.com/docs/services) so the web app and API deploy together under one domain:

- `web` (`apps/web`): Next.js storefront and admin portal.
- `api` (`apps/api`): NestJS API built as a Vercel Function.
- `/api/*` routes to the API; all other routes go to the web app. The web service calls the API privately through a service binding injected as `API_SERVICE_URL`.
- Each service installs from the workspace root and builds the shared workspace packages it depends on before building itself. The API service bundles `src/main.ts` with the Vercel NestJS builder.

Steps:

1. Import `OlaoluwaOladapo/Vibestore` in Vercel as a single project with the repository root as the project root. Vercel reads the root `vercel.json` and builds both services.
2. Add the production environment variables listed above and in [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md) to the project (Production and, as appropriate, Preview). Add provider keys only for the providers you enable.
3. Provision a PostgreSQL database and apply the Prisma schema before the first deployment. Production should use reviewed Prisma migrations (`prisma migrate deploy`); `prisma db push` is for local development only.
4. Do not run the sample-data seed against production, and do not set `SEED_DEMO_ACCOUNTS`.
5. Deploy. The production domain serves both the storefront and `/api/*`; `CORS_ORIGINS` and `WEB_URL` must match that HTTPS origin.

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — system design, modules and key flows
- [docs/DATABASE.md](docs/DATABASE.md) — data model, seeding and migration notes
- [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md) — environment variables and provider modes
- [docs/SECURITY.md](docs/SECURITY.md) — implemented security controls and AI guardrails
