import { Body, Controller, Delete, Get, HttpCode, Patch, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  loginSchema,
  registerSchema,
  updateProfileSchema,
  type AuthSessionDTO,
  type LoginInput,
  type RegisterInput,
  type UpdateProfileInput,
  type UserDTO,
} from '@vibestore/shared';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { ANON_COOKIE, ACCESS_COOKIE, REFRESH_COOKIE, buildCookieOptions } from '../../common/cookies';
import { CurrentUser, Public, type AuthUser } from '../../common/decorators';
import { zod } from '../../common/zod.pipe';
import { AppConfigService } from '../../core/app-config.service';
import { AuditService } from '../../core/audit.service';
import { AuthService, type IssuedSession } from './auth.service';

const refreshSchema = z.object({ refreshToken: z.string().max(512).optional() });
const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z
    .string()
    .min(10)
    .max(128)
    .regex(/[a-z]/)
    .regex(/[A-Z]/)
    .regex(/[0-9]/),
});
const forgotSchema = z.object({ email: z.string().trim().toLowerCase().email() });
const resetSchema = z.object({ token: z.string().min(10).max(512), password: z.string().min(10).max(128) });
const tokenOnlySchema = z.object({ token: z.string().min(10).max(512) });

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: AppConfigService,
    private readonly audit: AuditService,
  ) {}

  private meta(req: Request) {
    return {
      ip: req.ip ?? null,
      userAgent: (req.headers['user-agent'] as string | undefined) ?? null,
      anonymousId: (req.cookies as Record<string, string> | undefined)?.[ANON_COOKIE],
    };
  }

  /** Native apps (iOS/Android) receive tokens in the body; browsers use httpOnly cookies. */
  private isNative(req: Request): boolean {
    const platform = String(req.headers['x-client-platform'] ?? '').toLowerCase();
    return platform === 'ios' || platform === 'android' || platform === 'native';
  }

  private respondWithSession(req: Request, res: Response, session: IssuedSession): AuthSessionDTO {
    const { accessToken, refreshToken, expiresIn, user } = session;
    const secure = this.config.env.COOKIE_SECURE;
    const domain = this.config.env.COOKIE_DOMAIN || undefined;
    const refreshMaxAge = this.config.env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000;

    res.cookie(ACCESS_COOKIE, accessToken, buildCookieOptions({ secure, domain, path: '/', maxAgeMs: expiresIn * 1000 }));
    res.cookie(REFRESH_COOKIE, refreshToken, buildCookieOptions({ secure, domain, path: '/', maxAgeMs: refreshMaxAge }));
    // The anonymous identity cookie is no longer needed once the cart is linked to the user.
    res.clearCookie(ANON_COOKIE, buildCookieOptions({ secure, domain, path: '/' }));

    if (this.isNative(req)) {
      return { user, accessToken, refreshToken, expiresIn };
    }
    return { user };
  }

  @Public()
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @Post('register')
  async register(@Body(zod(registerSchema)) body: RegisterInput, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const session = await this.auth.register(body, this.meta(req));
    return this.respondWithSession(req, res, session);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('login')
  async login(@Body(zod(loginSchema)) body: LoginInput, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const session = await this.auth.login(body, this.meta(req));
    return this.respondWithSession(req, res, session);
  }

  @Public()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @HttpCode(200)
  @Post('refresh')
  async refresh(
    @Body(zod(refreshSchema)) body: { refreshToken?: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const cookieToken = (req.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE];
    const session = await this.auth.refresh(body.refreshToken ?? cookieToken, this.meta(req));
    return this.respondWithSession(req, res, session);
  }

  @Public()
  @HttpCode(200)
  @Post('logout')
  async logout(@Body(zod(refreshSchema)) body: { refreshToken?: string }, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const cookieToken = (req.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE];
    await this.auth.logout(body.refreshToken ?? cookieToken);
    const secure = this.config.env.COOKIE_SECURE;
    const domain = this.config.env.COOKIE_DOMAIN || undefined;
    res.clearCookie(ACCESS_COOKIE, buildCookieOptions({ secure, domain, path: '/' }));
    res.clearCookie(REFRESH_COOKIE, buildCookieOptions({ secure, domain, path: '/' }));
    return { success: true };
  }

  @Get('me')
  async me(@CurrentUser() user: AuthUser): Promise<UserDTO> {
    return this.auth.me(user.id);
  }

  @Patch('me')
  async updateProfile(@CurrentUser() user: AuthUser, @Body(zod(updateProfileSchema)) body: UpdateProfileInput): Promise<UserDTO> {
    return this.auth.updateProfile(user.id, body);
  }

  @HttpCode(200)
  @Post('change-password')
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body(zod(changePasswordSchema)) body: { currentPassword: string; newPassword: string },
  ) {
    await this.auth.changePassword(user.id, body.currentPassword, body.newPassword);
    return { success: true };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(200)
  @Post('forgot-password')
  async forgotPassword(@Body(zod(forgotSchema)) body: { email: string }) {
    await this.auth.requestPasswordReset(body.email);
    // Same response whether or not the account exists.
    return { success: true, message: 'If an account exists for that email, a reset link has been sent.' };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('reset-password')
  async resetPassword(@Body(zod(resetSchema)) body: { token: string; password: string }) {
    await this.auth.resetPassword(body.token, body.password);
    return { success: true };
  }

  @Public()
  @HttpCode(200)
  @Post('verify-email')
  async verifyEmail(@Body(zod(tokenOnlySchema)) body: { token: string }) {
    await this.auth.verifyEmail(body.token);
    return { success: true };
  }

  @Delete('me')
  async deleteAccount(@CurrentUser() user: AuthUser, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.deleteAccount(user.id);
    await this.audit.record({
      actorId: user.id,
      actorRole: user.role,
      action: 'auth.account_deleted',
      entityType: 'User',
      entityId: user.id,
      ip: req.ip ?? null,
    });
    const secure = this.config.env.COOKIE_SECURE;
    const domain = this.config.env.COOKIE_DOMAIN || undefined;
    res.clearCookie(ACCESS_COOKIE, buildCookieOptions({ secure, domain, path: '/' }));
    res.clearCookie(REFRESH_COOKIE, buildCookieOptions({ secure, domain, path: '/' }));
    return { success: true };
  }
}
