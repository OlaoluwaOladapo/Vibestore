import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { hasPermission, type Permission, type Role } from '@vibestore/shared';
import type { Request } from 'express';
import { AppConfigService } from '../core/app-config.service';
import { ACCESS_COOKIE } from './cookies';
import { IS_PUBLIC_KEY, PERMISSIONS_KEY, type AuthUser } from './decorators';
import { forbidden, unauthorized } from './errors';

type AuthedRequest = Request & { user?: AuthUser };

function extractBearer(request: Request): string | null {
  const header = request.headers.authorization;
  if (header && header.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

function extractToken(request: Request): string | null {
  const bearer = extractBearer(request);
  if (bearer) return bearer;
  const cookies = (request as Request & { cookies?: Record<string, string> }).cookies;
  return cookies?.[ACCESS_COOKIE] ?? null;
}

/**
 * Authenticates a request from either an Authorization: Bearer token (mobile /
 * API clients) or the httpOnly access cookie (web). Runs on every route so
 * public routes still receive the user when a valid session exists.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly config: AppConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const token = extractToken(request);

    if (token) {
      try {
        const payload = await this.jwt.verifyAsync<{
          sub: string;
          email: string;
          role: Role;
          firstName: string;
          lastName: string;
          typ?: string;
        }>(token, { secret: this.config.env.JWT_ACCESS_SECRET });
        if (!payload.typ || payload.typ === 'access') {
          request.user = {
            id: payload.sub,
            email: payload.email,
            role: payload.role,
            firstName: payload.firstName,
            lastName: payload.lastName,
          };
        }
      } catch {
        // Invalid or expired token — treated as anonymous.
      }
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()]);
    if (isPublic) return true;
    if (!request.user) throw unauthorized();
    return true;
  }
}

/** Enforces `@RequirePermissions(...)` against the authenticated user's role. */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Permission[]>(PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);
    if (!required || required.length === 0) return true;
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    if (!request.user) throw unauthorized();
    const allowed = required.every((permission) => hasPermission(request.user!.role, permission));
    if (!allowed) throw forbidden();
    return true;
  }
}
