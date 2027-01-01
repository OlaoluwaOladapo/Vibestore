import { Injectable, Logger } from '@nestjs/common';
import type { Payment } from '@vibestore/db';
import type { PaymentDTO, PaymentStatus } from '@vibestore/shared';
import { randomBytes } from 'node:crypto';
import { badRequest, forbidden, notFound, serviceUnavailable } from '../../common/errors';
import { AppConfigService } from '../../core/app-config.service';
import { AuditService } from '../../core/audit.service';
import { PrismaService } from '../../core/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { FlutterwaveProvider } from './providers/flutterwave.provider';
import { MockPaymentProvider } from './providers/mock.provider';
import { PaystackProvider } from './providers/paystack.provider';
import type { PaymentProviderAdapter, ProviderKey } from './providers/payment-provider.interface';

export function toPaymentDTO(payment: Payment, authorizationUrl?: string | null): PaymentDTO {
  const metadata = (payment.metadata ?? {}) as { authorizationUrl?: string | null };
  return {
    id: payment.id,
    provider: payment.provider,
    reference: payment.reference,
    status: payment.status,
    amountMinor: payment.amountMinor,
    currency: payment.currency,
    paidAt: payment.paidAt ? payment.paidAt.toISOString() : null,
    authorizationUrl: authorizationUrl ?? metadata.authorizationUrl ?? null,
  };
}

/**
 * Payment orchestration.
 *
 * Invariants:
 *  - No card data ever touches VibeStore; providers are hosted/tokenised flows.
 *  - Payment state transitions are idempotent (`markPaid` can be called many
 *    times for the same reference — only the first wins).
 *  - Webhooks are signature-verified AND re-verified against the provider API
 *    before an order is marked paid.
 */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly providers: Record<ProviderKey, PaymentProviderAdapter>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    mock: MockPaymentProvider,
    paystack: PaystackProvider,
    flutterwave: FlutterwaveProvider,
  ) {
    this.providers = { MOCK: mock, PAYSTACK: paystack, FLUTTERWAVE: flutterwave };
  }

  defaultProviderKey(): ProviderKey {
    return this.config.env.PAYMENT_PROVIDER.toUpperCase() as ProviderKey;
  }

  adapterOrNull(key?: string | null): PaymentProviderAdapter | null {
    const normalized = (key ?? this.defaultProviderKey()).toUpperCase() as ProviderKey;
    const adapter = this.providers[normalized];
    return adapter && adapter.configured ? adapter : null;
  }

  adapter(key?: string | null): PaymentProviderAdapter {
    const adapter = this.adapterOrNull(key);
    if (!adapter) throw badRequest('PAYMENT_PROVIDER_UNAVAILABLE', 'The selected payment method isn’t available right now.');
    return adapter;
  }

  availableProviders(): { key: ProviderKey; label: string }[] {
    const labels: Record<ProviderKey, string> = { MOCK: 'Test payment (development)', PAYSTACK: 'Paystack', FLUTTERWAVE: 'Flutterwave' };
    return (Object.keys(this.providers) as ProviderKey[])
      .filter((key) => this.providers[key].configured)
      .map((key) => ({ key, label: labels[key] }));
  }

  newReference(orderNumber: string): string {
    const compact = orderNumber.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    return `VIB-${compact}-${randomBytes(4).toString('hex').toUpperCase()}`;
  }

  /** Calls the provider to create a hosted checkout session for an order payment. */
  async initiateForOrder(payment: Payment, order: { number: string; email: string }): Promise<PaymentDTO> {
    const adapter = this.adapter(payment.provider);
    const callbackUrl = `${this.config.webUrl}/checkout/callback?reference=${encodeURIComponent(payment.reference)}`;
    try {
      const result = await adapter.initiate({
        reference: payment.reference,
        amountMinor: payment.amountMinor,
        currency: payment.currency,
        email: order.email,
        callbackUrl,
        metadata: { orderNumber: order.number },
      });
      const updated = await this.prisma.payment.update({
        where: { id: payment.id },
        data: { providerRef: result.providerRef, metadata: { authorizationUrl: result.authorizationUrl, mode: result.mode } },
      });
      return toPaymentDTO(updated, result.authorizationUrl);
    } catch (error) {
      this.logger.error(`Payment initiation failed for ${payment.reference}: ${(error as Error).message}`);
      await this.prisma.payment.update({ where: { id: payment.id }, data: { status: 'FAILED', failureReason: (error as Error).message } });
      throw serviceUnavailable('We couldn’t start the payment. Please try again in a moment.');
    }
  }

  /** Explicit customer decision on the development-only mock confirmation page. */
  async completeMock(reference: string, outcome: 'success' | 'cancel'): Promise<{ orderNumber: string; status: PaymentStatus }> {
    if (this.config.isProduction) throw forbidden('Mock payments are disabled in production.');
    const payment = await this.prisma.payment.findUnique({ where: { reference }, include: { order: true } });
    if (!payment) throw notFound('Payment');
    if (payment.provider !== 'MOCK') throw badRequest('NOT_MOCK_PAYMENT', 'This payment is handled by an external provider.');
    if (outcome === 'cancel') {
      await this.markFailed(reference, 'Cancelled by customer');
      return { orderNumber: payment.order.number, status: 'FAILED' };
    }
    await this.markPaid(reference, payment.providerRef ?? undefined);
    return { orderNumber: payment.order.number, status: 'PAID' };
  }

  /** Synchronises status from the provider (used on the callback page). */
  async verifyAndSync(reference: string): Promise<PaymentDTO> {
    const payment = await this.prisma.payment.findUnique({ where: { reference } });
    if (!payment) throw notFound('Payment');
    if (payment.status === 'PAID' || payment.status === 'REFUNDED') return toPaymentDTO(payment);

    if (payment.provider === 'MOCK') return toPaymentDTO(payment);

    try {
      const adapter = this.adapter(payment.provider);
      const verification = await adapter.verify(reference);
      if (verification.status === 'PAID') {
        await this.markPaid(reference, verification.providerRef, verification.amountMinor);
      } else if (verification.status === 'FAILED') {
        await this.markFailed(reference, 'Payment failed at provider');
      }
    } catch (error) {
      this.logger.warn(`Verification failed for ${reference}: ${(error as Error).message}`);
    }
    const refreshed = await this.prisma.payment.findUniqueOrThrow({ where: { reference } });
    return toPaymentDTO(refreshed);
  }

  async handleWebhook(providerParam: string, rawBody: Buffer, headers: Record<string, string | string[] | undefined>): Promise<{ received: boolean }> {
    const adapter = this.adapterOrNull(providerParam);
    if (!adapter) throw notFound('Payment provider');
    const parsed = adapter.parseWebhook(rawBody, headers);
    if (!parsed.valid) throw badRequest('INVALID_SIGNATURE', 'Webhook signature verification failed.');
    if (!parsed.reference) return { received: true };

    if (parsed.status === 'PAID') {
      // Defence in depth: re-verify with the provider before fulfilling.
      const verification = await adapter.verify(parsed.reference).catch(() => ({ status: 'PENDING' as const }));
      if (verification.status === 'PAID') {
        await this.markPaid(parsed.reference, verification.providerRef ?? parsed.providerRef, verification.amountMinor);
      }
    } else if (parsed.status === 'FAILED') {
      await this.markFailed(parsed.reference, 'Payment failed at provider');
    }
    return { received: true };
  }

  /** Idempotent paid transition. */
  async markPaid(reference: string, providerRef?: string | null, verifiedAmountMinor?: number): Promise<void> {
    const payment = await this.prisma.payment.findUnique({ where: { reference }, include: { order: true } });
    if (!payment || payment.status === 'PAID') return;

    if (verifiedAmountMinor !== undefined && verifiedAmountMinor !== payment.amountMinor) {
      await this.markFailed(reference, 'Verified amount did not match the order total.');
      return;
    }

    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.payment.updateMany({
        where: { id: payment.id, status: { not: 'PAID' } },
        data: { status: 'PAID', providerRef: providerRef ?? payment.providerRef, paidAt: new Date(), failureReason: null },
      });
      if (updated.count === 0) return;
      await tx.order.update({ where: { id: payment.orderId }, data: { paymentStatus: 'PAID', status: 'PAID', paidAt: new Date() } });
      await tx.orderStatusEvent.create({ data: { orderId: payment.orderId, status: 'PAID', note: 'Payment confirmed' } });
      await tx.invoice.updateMany({ where: { orderId: payment.orderId, status: 'ISSUED' }, data: { status: 'PAID' } });
      if (payment.order.promotionId) {
        await tx.promotion.update({ where: { id: payment.order.promotionId }, data: { usedCount: { increment: 1 } } });
      }
    });

    await this.notifications.sendEmail({
      to: payment.order.email,
      subject: `Order ${payment.order.number} confirmed`,
      text: `Thank you — we’ve received your payment for order ${payment.order.number}. We’ll keep you updated as it progresses.`,
      tag: 'order',
    });
    await this.audit.record({
      action: 'payment.paid',
      entityType: 'Payment',
      entityId: payment.id,
      metadata: { orderNumber: payment.order.number, reference },
    });
  }

  async markFailed(reference: string, reason: string): Promise<void> {
    const payment = await this.prisma.payment.findUnique({ where: { reference } });
    if (!payment || payment.status === 'PAID') return;
    await this.prisma.$transaction([
      this.prisma.payment.update({ where: { id: payment.id }, data: { status: 'FAILED', failureReason: reason } }),
      this.prisma.orderStatusEvent.create({ data: { orderId: payment.orderId, status: 'PENDING_PAYMENT', note: `Payment attempt failed: ${reason}` } }),
    ]);
  }
}
