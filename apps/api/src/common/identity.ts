import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import type { AuthUser } from './decorators';
import { ANON_COOKIE, ANON_COOKIE_MAX_AGE_MS, buildCookieOptions } from './cookies';
import type { AppConfigService } from '../core/app-config.service';

export interface ResolvedIdentity {
  userId?: string | null;
  anonymousId?: string | null;
}

/**
 * Cart / checkout identity: authenticated users are keyed by userId; guests are
 * keyed by a random opaque id stored in an httpOnly cookie. The cookie is
 * issued lazily on the first stateful request.
 */
export function resolveCartIdentity(req: Request, res: Response, user: AuthUser | undefined, config: AppConfigService): ResolvedIdentity {
  if (user) return { userId: user.id };
  const cookies = req.cookies as Record<string, string> | undefined;
  let anonymousId = cookies?.[ANON_COOKIE];
  if (!anonymousId) {
    anonymousId = randomUUID();
    res.cookie(
      ANON_COOKIE,
      anonymousId,
      buildCookieOptions({
        secure: config.env.COOKIE_SECURE,
        domain: config.env.COOKIE_DOMAIN || undefined,
        path: '/',
        maxAgeMs: ANON_COOKIE_MAX_AGE_MS,
      }),
    );
  }
  return { anonymousId };
}
