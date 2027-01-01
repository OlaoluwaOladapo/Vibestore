import { Body, Controller, Get, HttpCode, Param, Post, Req, Res } from '@nestjs/common';
import { checkoutSchema, type CheckoutInput, type CheckoutQuoteDTO, type CheckoutResponseDTO, type OrderDetailDTO, type OrderStatus, type OrderSummaryDTO } from '@vibestore/shared';
import type { Request, Response } from 'express';
import { CurrentUser, Public, type AuthUser } from '../../common/decorators';
import { resolveCartIdentity } from '../../common/identity';
import { zod } from '../../common/zod.pipe';
import { AppConfigService } from '../../core/app-config.service';
import { OrdersService } from './orders.service';

@Public()
@Controller('checkout')
export class CheckoutController {
  constructor(
    private readonly orders: OrdersService,
    private readonly config: AppConfigService,
  ) {}

  /** Cart contents, delivery options and tax treatment for the checkout screen. */
  @Get('quote')
  async quote(@Req() req: Request, @Res({ passthrough: true }) res: Response, @CurrentUser() user?: AuthUser): Promise<CheckoutQuoteDTO> {
    return this.orders.quote(resolveCartIdentity(req, res, user, this.config));
  }

  /** Place the order and start payment. Safe to retry with the same idempotencyKey. */
  @Post()
  @HttpCode(200)
  async checkout(
    @Body(zod(checkoutSchema)) body: CheckoutInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() user?: AuthUser,
  ): Promise<CheckoutResponseDTO> {
    const identity = resolveCartIdentity(req, res, user, this.config);
    const email = body.email ?? user?.email;
    return this.orders.checkout(identity, { ...body, email });
  }
}

@Controller('orders')
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly config: AppConfigService,
  ) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<OrderSummaryDTO[]> {
    return this.orders.listForUser(user.id);
  }

  @Get(':number')
  detail(@Param('number') number: string, @CurrentUser() user: AuthUser): Promise<OrderDetailDTO> {
    return this.orders.getByNumber(number, { userId: user.id, role: user.role });
  }

  @Post(':number/cancel')
  @HttpCode(200)
  cancel(@Param('number') number: string, @CurrentUser() user: AuthUser): Promise<OrderDetailDTO> {
    return this.orders.cancelByCustomer(number, user.id);
  }

  /** Retry payment for an order that is still awaiting payment. */
  @Public()
  @Post(':number/pay')
  @HttpCode(200)
  async pay(@Param('number') number: string, @Req() req: Request, @Res({ passthrough: true }) res: Response, @CurrentUser() user?: AuthUser): Promise<CheckoutResponseDTO> {
    void resolveCartIdentity(req, res, user, this.config);
    return this.orders.retryPayment(number, { userId: user?.id ?? null });
  }
}

export type { OrderStatus };
