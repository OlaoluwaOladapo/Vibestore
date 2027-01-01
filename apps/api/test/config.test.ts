import { describe, expect, it } from 'vitest';
import { envSchema } from '../src/core/app-config.service';

const strongAccessSecret = 'access-8f30d6b4f2b94cc0a7f5d1f8eb9c6a52';
const strongRefreshSecret = 'refresh-2b7a9c1e4d6f8a0b3c5d7e9f1a2b4c6d';

function productionEnv(overrides: Record<string, string | undefined> = {}) {
  return {
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://user:pass@db.example.com:5432/vibestore?sslmode=require',
    JWT_ACCESS_SECRET: strongAccessSecret,
    JWT_REFRESH_SECRET: strongRefreshSecret,
    COOKIE_SECURE: 'true',
    CORS_ORIGINS: 'https://shop.example.com',
    WEB_URL: 'https://shop.example.com',
    ...overrides,
  };
}

describe('envSchema production validation', () => {
  it('accepts a fully configured production environment', () => {
    expect(envSchema.safeParse(productionEnv()).success).toBe(true);
  });

  it('rejects placeholder or short JWT secrets', () => {
    expect(envSchema.safeParse(productionEnv({ JWT_ACCESS_SECRET: 'replace-me-with-a-long-random-value' })).success).toBe(false);
    expect(envSchema.safeParse(productionEnv({ JWT_REFRESH_SECRET: 'too-short' })).success).toBe(false);
  });

  it('rejects reused access and refresh secrets', () => {
    const result = envSchema.safeParse(productionEnv({ JWT_REFRESH_SECRET: strongAccessSecret }));
    expect(result.success).toBe(false);
  });

  it('requires secure cookies and HTTPS origins in production', () => {
    expect(envSchema.safeParse(productionEnv({ COOKIE_SECURE: 'false' })).success).toBe(false);
    expect(envSchema.safeParse(productionEnv({ CORS_ORIGINS: 'http://shop.example.com' })).success).toBe(false);
    expect(envSchema.safeParse(productionEnv({ WEB_URL: 'http://shop.example.com' })).success).toBe(false);
  });

  it('does not apply production restrictions in development', () => {
    const result = envSchema.safeParse({
      NODE_ENV: 'development',
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:55432/vibestore?schema=public',
      JWT_ACCESS_SECRET: 'development-access-secret',
      JWT_REFRESH_SECRET: 'development-refresh-secret',
    });
    expect(result.success).toBe(true);
  });
});
