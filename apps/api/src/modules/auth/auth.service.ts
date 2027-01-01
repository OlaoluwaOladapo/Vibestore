import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { hash, verify } from '@node-rs/argon2';
import type { AuthSessionDTO, LoginInput, RegisterInput, UpdateProfileInput, UserDTO } from '@vibestore/shared';
import { randomBytes, createHash } from 'node:crypto';
import { AppConfigService } from '../../core/app-config.service';
import { AuditService } from '../../core/audit.service';
import { PrismaService } from '../../core/prisma.service';
import { badRequest, conflict, unauthorized } from '../../common/errors';
import { NotificationsService } from '../notifications/notifications.service';

const ARGON_OPTIONS = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;
const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000;

export interface RequestMeta {
  ip?: string | null;
  userAgent?: string | null;
}

export interface IssuedSession extends AuthSessionDTO {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: AppConfigService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  /* ------------------------------- helpers -------------------------------- */

  private async toUserDTO(userId: string): Promise<UserDTO> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        businessMembers: {
          include: { business: { include: { priceList: true } } },
          orderBy: { createdAt: 'asc' },
          take: 1,
        },
      },
    });
    const membership = user.businessMembers[0];
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      role: user.role,
      status: user.status,
      emailVerified: Boolean(user.emailVerifiedAt),
      createdAt: user.createdAt.toISOString(),
      business: membership
        ? {
            id: membership.business.id,
            name: membership.business.name,
            slug: membership.business.slug,
            status: membership.business.status,
            tier: membership.business.tier,
            priceListCode: membership.business.priceList?.code ?? null,
            memberRole: membership.role,
          }
        : null,
    };
  }

  private async issueSession(
    user: { id: string; email: string; role: string; firstName: string; lastName: string },
    meta: RequestMeta,
  ): Promise<IssuedSession> {
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
      typ: 'access',
    };
    const accessTtl = this.config.env.JWT_ACCESS_TTL;
    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.env.JWT_ACCESS_SECRET,
      expiresIn: accessTtl as never,
    });

    const refreshToken = randomBytes(48).toString('base64url');
    const ttlDays = this.config.env.JWT_REFRESH_TTL_DAYS;
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000),
        userAgent: meta.userAgent?.slice(0, 300) ?? null,
        ip: meta.ip ?? null,
      },
    });

    return {
      user: await this.toUserDTO(user.id),
      accessToken,
      refreshToken,
      expiresIn: this.parseTtlSeconds(accessTtl),
    };
  }

  private parseTtlSeconds(ttl: string): number {
    const match = /^(\d+)([smhd])$/.exec(ttl.trim());
    if (!match) return 900;
    const value = Number(match[1]);
    const unit = match[2];
    const multiplier = unit === 's' ? 1 : unit === 'm' ? 60 : unit === 'h' ? 3600 : 86400;
    return value * multiplier;
  }

  /** Merge a guest cart into the customer's active cart after sign-in. */
  private async mergeAnonymousCart(anonymousId: string | undefined, userId: string): Promise<void> {
    if (!anonymousId) return;
    const guestCart = await this.prisma.cart.findFirst({
      where: { anonymousId, status: 'ACTIVE' },
      include: { items: true },
    });
    if (!guestCart) return;

    const userCart = await this.prisma.cart.findFirst({ where: { userId, status: 'ACTIVE' }, include: { items: true } });
    if (!userCart) {
      await this.prisma.cart.update({ where: { id: guestCart.id }, data: { userId, anonymousId: null } });
      return;
    }
    for (const item of guestCart.items) {
      const existing = userCart.items.find((i) => i.variantId === item.variantId);
      if (existing && existing.quantity + item.quantity > 99) {
        await this.prisma.cartItem.update({ where: { id: existing.id }, data: { quantity: 99 } });
        continue;
      }
      await this.prisma.cartItem.upsert({
        where: { cartId_variantId: { cartId: userCart.id, variantId: item.variantId } },
        create: {
          cartId: userCart.id,
          variantId: item.variantId,
          quantity: Math.min(99, item.quantity),
          unitAmountMinor: item.unitAmountMinor,
          priceListId: item.priceListId,
        },
        update: { quantity: { increment: item.quantity } },
      });
    }
    await this.prisma.cart.update({ where: { id: guestCart.id }, data: { status: 'ABANDONED', anonymousId: null } });
  }

  /* ------------------------------- register ------------------------------- */

  async register(input: RegisterInput, meta: RequestMeta & { anonymousId?: string }): Promise<IssuedSession> {
    const existing = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (existing) throw conflict('EMAIL_IN_USE', 'An account with this email already exists. Try signing in instead.');

    const passwordHash = await hash(input.password, ARGON_OPTIONS);
    const user = await this.prisma.user.create({
      data: {
        email: input.email,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone ?? null,
        marketingOptIn: input.marketingOptIn ?? false,
      },
    });

    // Consent evidence — optional marketing consent is recorded separately from
    // acceptance of the essential service terms.
    await this.prisma.consentRecord.createMany({
      data: [
        {
          subjectId: user.id,
          purpose: 'terms_acceptance',
          noticeVersion: 'v1',
          choice: 'GRANTED',
          captureMethod: 'web_form',
          sourceContext: 'register',
          locale: 'en-NG',
        },
        {
          subjectId: user.id,
          purpose: 'marketing_email',
          noticeVersion: 'v1',
          choice: input.marketingOptIn ? 'GRANTED' : 'DENIED',
          captureMethod: 'web_form',
          sourceContext: 'register',
          locale: 'en-NG',
        },
      ],
    });

    const verifyToken = randomBytes(32).toString('base64url');
    await this.prisma.verificationToken.create({
      data: {
        userId: user.id,
        type: 'EMAIL_VERIFICATION',
        tokenHash: sha256(verifyToken),
        expiresAt: new Date(Date.now() + EMAIL_VERIFY_TTL_MS),
      },
    });
    await this.notifications.sendEmail({
      to: user.email,
      subject: 'Welcome to VibeStore — confirm your email',
      text: `Welcome to VibeStore, ${user.firstName}.\n\nConfirm your email address:\n${this.config.webUrl}/verify-email?token=${verifyToken}\n\nThis link expires in 24 hours.`,
      tag: 'auth',
    });

    await this.mergeAnonymousCart(meta.anonymousId, user.id);

    await this.audit.record({
      actorId: user.id,
      actorRole: user.role,
      action: 'auth.register',
      entityType: 'User',
      entityId: user.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    return this.issueSession(user, meta);
  }

  /* --------------------------------- login -------------------------------- */

  async login(input: LoginInput, meta: RequestMeta & { anonymousId?: string }): Promise<IssuedSession> {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    // Always run a verification step so response timing does not reveal
    // whether an email address is registered.
    const dummyHash =
      '$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHRzYWx0c29tZXNhbHQ$c2Rmc2Rmc2Rmc2Rmc2Rmc2Rmc2Rmc2Rmc2RmfQ';
    const valid = user ? await verify(user.passwordHash, input.password).catch(() => false) : await verify(dummyHash, input.password).catch(() => false);
    if (!user || !valid) throw unauthorized('Incorrect email or password.');

    if (user.status === 'SUSPENDED') {
      throw unauthorized('This account has been suspended. Please contact support.');
    }

    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await this.mergeAnonymousCart(meta.anonymousId, user.id);

    await this.audit.record({
      actorId: user.id,
      actorRole: user.role,
      action: 'auth.login',
      entityType: 'User',
      entityId: user.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    return this.issueSession(user, meta);
  }

  /* -------------------------------- refresh ------------------------------- */

  async refresh(refreshToken: string | undefined, meta: RequestMeta): Promise<IssuedSession> {
    if (!refreshToken) throw unauthorized('Session expired. Please sign in again.');
    const tokenHash = sha256(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash }, include: { user: true } });
    if (!stored) throw unauthorized('Session expired. Please sign in again.');

    if (stored.revokedAt) {
      // A revoked token being presented again suggests token theft: revoke
      // every active session for this user.
      await this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw unauthorized('Session is no longer valid. Please sign in again.');
    }
    if (stored.expiresAt.getTime() < Date.now()) throw unauthorized('Session expired. Please sign in again.');
    if (stored.user.status === 'SUSPENDED') throw unauthorized('This account has been suspended.');

    await this.prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
    return this.issueSession(stored.user, meta);
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /* ---------------------------------- me ---------------------------------- */

  async me(userId: string): Promise<UserDTO> {
    return this.toUserDTO(userId);
  }

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<UserDTO> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
        ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
        ...(input.phone !== undefined ? { phone: input.phone ?? null } : {}),
      },
    });
    return this.toUserDTO(userId);
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const valid = await verify(user.passwordHash, currentPassword).catch(() => false);
    if (!valid) throw badRequest('INVALID_PASSWORD', 'Your current password is incorrect.');
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash: await hash(newPassword, ARGON_OPTIONS) } });
    await this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  /* --------------------------- password recovery -------------------------- */

  async requestPasswordReset(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    // Always report success so the endpoint cannot be used to enumerate accounts.
    if (!user) return;
    const token = randomBytes(32).toString('base64url');
    await this.prisma.verificationToken.create({
      data: {
        userId: user.id,
        type: 'PASSWORD_RESET',
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      },
    });
    await this.notifications.sendEmail({
      to: user.email,
      subject: 'Reset your VibeStore password',
      text: `Use this link within 30 minutes to reset your password:\n${this.config.webUrl}/reset-password?token=${token}\n\nIf you did not request this, you can ignore this email.`,
      tag: 'auth',
    });
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const record = await this.prisma.verificationToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!record || record.type !== 'PASSWORD_RESET' || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      throw badRequest('INVALID_TOKEN', 'This reset link is invalid or has expired.');
    }
    await this.prisma.$transaction([
      this.prisma.verificationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      this.prisma.user.update({ where: { id: record.userId }, data: { passwordHash: await hash(newPassword, ARGON_OPTIONS) } }),
      this.prisma.refreshToken.updateMany({ where: { userId: record.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
  }

  async verifyEmail(token: string): Promise<void> {
    const record = await this.prisma.verificationToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!record || record.type !== 'EMAIL_VERIFICATION' || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      throw badRequest('INVALID_TOKEN', 'This verification link is invalid or has expired.');
    }
    await this.prisma.$transaction([
      this.prisma.verificationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      this.prisma.user.update({ where: { id: record.userId }, data: { emailVerifiedAt: new Date() } }),
    ]);
  }

  /* ---------------------------- privacy: erasure -------------------------- */

  /**
   * Account closure with PII erasure. Financial records (orders, invoices) are
   * retained in de-identified form to satisfy accounting/legal obligations;
   * the user reference is detached via onDelete: SetNull semantics.
   */
  async deleteAccount(userId: string): Promise<void> {
    const anonEmail = `deleted+${userId}@invalid.vibestore.local`;
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    await this.prisma.$transaction([
      this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
      this.prisma.address.deleteMany({ where: { userId } }),
      this.prisma.savedItem.deleteMany({ where: { userId } }),
      this.prisma.pushToken.deleteMany({ where: { userId } }),
      this.prisma.cart.updateMany({ where: { userId }, data: { status: 'ABANDONED' } }),
      this.prisma.aIConversation.deleteMany({ where: { userId } }),
      this.prisma.businessMember.deleteMany({ where: { userId } }),
      this.prisma.user.update({
        where: { id: userId },
        data: {
          email: anonEmail,
          firstName: 'Deleted',
          lastName: 'Account',
          phone: null,
          passwordHash: randomBytes(32).toString('hex'),
          status: 'SUSPENDED',
          marketingOptIn: false,
        },
      }),
    ]);
    await this.audit.record({
      actorId: userId,
      actorRole: user.role,
      action: 'privacy.account_deleted',
      entityType: 'User',
      entityId: userId,
    });
  }
}
