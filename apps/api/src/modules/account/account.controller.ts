import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Req, Res } from '@nestjs/common';
import { addressSchema, consentSchema, contactMessageSchema, newsletterSchema, savedItemSchema, type AddressDTO, type AddressInput, type ProductCardDTO } from '@vibestore/shared';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { ANON_COOKIE, ANON_COOKIE_MAX_AGE_MS, buildCookieOptions } from '../../common/cookies';
import { CurrentUser, Public, type AuthUser } from '../../common/decorators';
import { zod } from '../../common/zod.pipe';
import { AppConfigService } from '../../core/app-config.service';
import { AccountService } from './account.service';

@Controller('account')
export class AccountController {
  constructor(private readonly account: AccountService) {}

  /* ------------------------------ addresses ------------------------------- */

  @Get('addresses')
  listAddresses(@CurrentUser() user: AuthUser): Promise<AddressDTO[]> {
    return this.account.listAddresses(user.id);
  }

  @Post('addresses')
  createAddress(@CurrentUser() user: AuthUser, @Body(zod(addressSchema)) body: AddressInput): Promise<AddressDTO> {
    return this.account.createAddress(user.id, body);
  }

  @Patch('addresses/:id')
  updateAddress(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(zod(addressSchema.partial())) body: Partial<AddressInput>,
  ): Promise<AddressDTO> {
    return this.account.updateAddress(user.id, id, body);
  }

  @Delete('addresses/:id')
  async removeAddress(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.account.removeAddress(user.id, id);
    return { success: true };
  }

  /* ------------------------------ saved items ----------------------------- */

  @Get('saved')
  listSaved(@CurrentUser() user: AuthUser): Promise<ProductCardDTO[]> {
    return this.account.listSaved(user.id);
  }

  @Post('saved')
  @HttpCode(200)
  addSaved(@CurrentUser() user: AuthUser, @Body(zod(savedItemSchema)) body: { productId: string }): Promise<ProductCardDTO[]> {
    return this.account.addSaved(user.id, body.productId);
  }

  @Delete('saved/:productId')
  removeSaved(@CurrentUser() user: AuthUser, @Param('productId') productId: string): Promise<ProductCardDTO[]> {
    return this.account.removeSaved(user.id, productId);
  }

  /* ------------------------------- consents ------------------------------- */

  @Get('consents')
  listConsents(@CurrentUser() user: AuthUser) {
    return this.account.listConsents(user.id);
  }
}

/**
 * Public content endpoints: marketing consent, newsletter and contact form.
 * Anonymous consent evidence is keyed by a random subject id stored in the
 * visitor's httpOnly cookie (never by email or IP).
 */
@Public()
@Controller()
export class ContentController {
  constructor(
    private readonly account: AccountService,
    private readonly config: AppConfigService,
  ) {}

  @Post('consents')
  @HttpCode(200)
  async consent(
    @Body(zod(consentSchema)) body: { purpose: 'marketing_email' | 'analytics' | 'ai_personalisation'; choice: 'GRANTED' | 'DENIED' | 'WITHDRAWN'; noticeVersion: string; sourceContext?: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() user?: AuthUser,
  ) {
    let subjectId = user?.id;
    if (!subjectId) {
      const cookies = req.cookies as Record<string, string> | undefined;
      subjectId = cookies?.[ANON_COOKIE];
      if (!subjectId) {
        subjectId = randomUUID();
        res.cookie(ANON_COOKIE, subjectId, buildCookieOptions({ secure: this.config.env.COOKIE_SECURE, domain: this.config.env.COOKIE_DOMAIN || undefined, path: '/', maxAgeMs: ANON_COOKIE_MAX_AGE_MS }));
      }
    }
    return this.account.recordConsent(subjectId, body);
  }

  @Post('newsletter')
  @HttpCode(200)
  async newsletter(@Body(zod(newsletterSchema)) body: { email: string; consent: boolean }) {
    return this.account.subscribeNewsletter(body.email, body.consent);
  }

  @Post('contact')
  @HttpCode(200)
  async contact(@Body(zod(contactMessageSchema)) body: { name: string; email: string; subject: string; message: string }) {
    return this.account.submitContactMessage(body);
  }
}
