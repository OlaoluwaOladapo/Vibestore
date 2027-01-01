import { Body, Controller, Get, HttpCode, Param, Post, RawBodyRequest, Req } from '@nestjs/common';
import { z } from 'zod';
import type { Request } from 'express';
import { CurrentUser, Public, type AuthUser } from '../../common/decorators';
import { notFound } from '../../common/errors';
import { zod } from '../../common/zod.pipe';
import { PrismaService } from '../../core/prisma.service';
import { PaymentsService } from './payments.service';

const mockOutcomeSchema = z.object({ outcome: z.enum(['success', 'cancel']).default('success') });

@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly prisma: PrismaService,
  ) {}

  /** Payment methods available in the current environment. */
  @Public()
  @Get('providers')
  providers() {
    return { providers: this.payments.availableProviders() };
  }

  /** Development-only confirmation endpoint for the mock provider. */
  @Public()
  @HttpCode(200)
  @Post('mock/:reference/complete')
  async completeMock(@Param('reference') reference: string, @Body(zod(mockOutcomeSchema)) body: { outcome: 'success' | 'cancel' }) {
    return this.payments.completeMock(reference, body.outcome);
  }

  /** Poll / sync payment status for a reference (used by the callback page). */
  @Public()
  @Get(':reference/status')
  async status(@Param('reference') reference: string) {
    const payment = await this.payments.verifyAndSync(reference);
    const row = await this.prisma.payment.findUnique({ where: { reference }, include: { order: { select: { number: true, status: true } } } });
    if (!row) throw notFound('Payment');
    return { payment, orderNumber: row.order.number, orderStatus: row.order.status };
  }

  /** Signed provider webhooks. The raw body is required for HMAC verification. */
  @Public()
  @HttpCode(200)
  @Post('webhooks/:provider')
  async webhook(@Param('provider') provider: string, @Req() req: RawBodyRequest<Request>) {
    const raw = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));
    return this.payments.handleWebhook(provider, raw, req.headers);
  }
}
