import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Req, Res } from '@nestjs/common';
import { cartAddSchema, cartCouponSchema, cartUpdateSchema, type CartDTO } from '@vibestore/shared';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { ANON_COOKIE, ANON_COOKIE_MAX_AGE_MS, buildCookieOptions } from '../../common/cookies';
import { CurrentUser, Public, type AuthUser } from '../../common/decorators';
import { zod } from '../../common/zod.pipe';
import { AppConfigService } from '../../core/app-config.service';
import { CartService, type CartIdentity } from './cart.service';

/**
 * Cart endpoints are publicly reachable: guests receive an opaque, httpOnly
 * `vs_anon` cookie that owns their cart. Signing in links the cart to the user.
 */
@Public()
@Controller('cart')
export class CartController {
  constructor(
    private readonly cart: CartService,
    private readonly config: AppConfigService,
  ) {}

  private identity(req: Request, res: Response, user?: AuthUser): CartIdentity {
    if (user) return { userId: user.id };
    const cookies = req.cookies as Record<string, string> | undefined;
    let anonymousId = cookies?.[ANON_COOKIE];
    if (!anonymousId) {
      anonymousId = randomUUID();
      res.cookie(
        ANON_COOKIE,
        anonymousId,
        buildCookieOptions({
          secure: this.config.env.COOKIE_SECURE,
          domain: this.config.env.COOKIE_DOMAIN || undefined,
          path: '/',
          maxAgeMs: ANON_COOKIE_MAX_AGE_MS,
        }),
      );
    }
    return { anonymousId };
  }

  @Get()
  async view(@Req() req: Request, @Res({ passthrough: true }) res: Response, @CurrentUser() user?: AuthUser): Promise<CartDTO> {
    return (await this.cart.summarize(this.identity(req, res, user))).view;
  }

  @Post('items')
  @HttpCode(200)
  async add(
    @Body(zod(cartAddSchema)) body: { variantId: string; quantity: number },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() user?: AuthUser,
  ): Promise<CartDTO> {
    return this.cart.addItem(this.identity(req, res, user), body);
  }

  @Patch('items/:itemId')
  async update(
    @Param('itemId') itemId: string,
    @Body(zod(cartUpdateSchema)) body: { quantity: number },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() user?: AuthUser,
  ): Promise<CartDTO> {
    return this.cart.updateItem(this.identity(req, res, user), itemId, body.quantity);
  }

  @Delete('items/:itemId')
  async remove(
    @Param('itemId') itemId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() user?: AuthUser,
  ): Promise<CartDTO> {
    return this.cart.removeItem(this.identity(req, res, user), itemId);
  }

  @Delete()
  async clear(@Req() req: Request, @Res({ passthrough: true }) res: Response, @CurrentUser() user?: AuthUser): Promise<CartDTO> {
    return this.cart.clear(this.identity(req, res, user));
  }

  @Post('coupon')
  @HttpCode(200)
  async applyCoupon(
    @Body(zod(cartCouponSchema)) body: { code: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() user?: AuthUser,
  ): Promise<CartDTO> {
    return this.cart.applyCoupon(this.identity(req, res, user), body.code);
  }

  @Delete('coupon')
  async removeCoupon(@Req() req: Request, @Res({ passthrough: true }) res: Response, @CurrentUser() user?: AuthUser): Promise<CartDTO> {
    return this.cart.removeCoupon(this.identity(req, res, user));
  }
}
