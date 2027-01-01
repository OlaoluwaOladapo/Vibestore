# syntax=docker/dockerfile:1.7
# ---------------------------------------------------------------------------
# VibeStore — single image used for both the NestJS API and the Next.js web app.
# The service command decides which process runs (see docker-compose.yml).
#
# NOTE: starter infrastructure. It was written without a Docker daemon in the
# original build environment and has not been executed yet; verify locally and
# in CI before relying on it for deployments.
# ---------------------------------------------------------------------------

FROM node:22-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
# Prisma's query engine needs OpenSSL; ca-certificates keeps outbound TLS happy.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# ---- Dependencies (cached unless manifests change) -------------------------
FROM base AS deps
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/api-client/package.json packages/api-client/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci --no-audit --no-fund

# ---- Build shared packages, API and web ------------------------------------
FROM deps AS builder
# Placeholders for build steps only: Prisma generate needs a syntactically
# valid URL, and Next.js bakes the API rewrite target + NEXT_PUBLIC_* values
# into the build. Runtime values are injected by Compose/hosting.
ARG API_INTERNAL_URL=http://api:4000/api
ARG NEXT_PUBLIC_API_BASE_URL=/api
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build \
    API_INTERNAL_URL=${API_INTERNAL_URL} \
    NEXT_PUBLIC_API_BASE_URL=${NEXT_PUBLIC_API_BASE_URL} \
    NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}
COPY . .
RUN npm run build -w @vibestore/shared \
  && npm run build -w @vibestore/db \
  && npm run build -w @vibestore/api-client \
  && npm run build -w @vibestore/api \
  && npm run build -w @vibestore/web \
  && rm -rf apps/web/.next/cache

# ---- Runtime ---------------------------------------------------------------
FROM base AS runtime
# NODE_ENV is intentionally not set here: it is environment-specific. The mock
# payment provider is disabled whenever NODE_ENV=production (see docs/ENVIRONMENT.md).
WORKDIR /app
COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/api ./apps/api
COPY --from=builder /app/apps/web ./apps/web
COPY --from=builder /app/apps/mobile/package.json ./apps/mobile/package.json
COPY --from=builder /app/scripts ./scripts
RUN chown -R node:node /app
USER node
EXPOSE 4000 3000
# Default command runs the API; the web service overrides it (see docker-compose.yml).
CMD ["npm", "run", "start", "-w", "@vibestore/api"]
