import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Permission, Role } from '@vibestore/shared';

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
}

export const IS_PUBLIC_KEY = 'vibestore:isPublic';
export const PERMISSIONS_KEY = 'vibestore:permissions';

/** Route is reachable without authentication (a valid token is still parsed). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Route requires the authenticated user to hold every listed permission. */
export const RequirePermissions = (...permissions: Permission[]) => SetMetadata(PERMISSIONS_KEY, permissions);

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser | undefined => {
  const request = ctx.switchToHttp().getRequest<{ user?: AuthUser }>();
  return request.user;
});
