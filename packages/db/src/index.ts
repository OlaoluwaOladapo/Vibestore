/**
 * @vibestore/db — shared Prisma client for the VibeStore API and seed scripts.
 *
 * A single PrismaClient instance is reused across hot reloads in development
 * to avoid exhausting database connections.
 */
import { PrismaClient } from '../generated/client';

export * from '../generated/client';
export { Prisma } from '../generated/client';

const globalForPrisma = globalThis as unknown as { __vibestorePrisma?: PrismaClient };

export function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
}

export const prisma: PrismaClient = globalForPrisma.__vibestorePrisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__vibestorePrisma = prisma;
}
