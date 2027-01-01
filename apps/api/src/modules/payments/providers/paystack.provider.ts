import { Injectable, Logger } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { AppConfigService } from '../../../core/app-config.service';
import { minorToMajor } from '@vibestore/shared';
import {
  headerValue,
  type PaymentInitInput,
  type PaymentInitResult,
  type PaymentProviderAdapter,
  type PaymentVerification,
  type ParsedWebhook,
} from './payment-provider.interface';

const PAYSTACK_BASE = 'https://api.paystack.co';

/**
 * Paystack adapter (Nigeria-first card, bank and transfer payments).
 *
 * Status: implemented against the public Paystack API contract. It remains
 * disabled until Paystack credentials and webhook secrets are configured and
 * the integration is verified in a sandbox.
 *
 * Amounts are sent in minor units (kobo), matching VibeStore's storage.
 */
@Injectable()
export class PaystackProvider implements PaymentProviderAdapter {
  readonly key = 'PAYSTACK' as const;
  private readonly logger = new Logger('PaystackProvider');

  constructor(private readonly config: AppConfigService) {}

  get configured(): boolean {
    return this.config.env.PAYSTACK_SECRET_KEY.trim().length > 10;
  }

  private get secretKey(): string {
    return this.config.env.PAYSTACK_SECRET_KEY;
  }

  async initiate(input: PaymentInitInput): Promise<PaymentInitResult> {
    if (!this.configured) throw new Error('Paystack is not configured');
    const response = await fetch(`${PAYSTACK_BASE}/transaction/initialize`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.secretKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: input.email,
        amount: input.amountMinor,
        currency: input.currency,
        reference: input.reference,
        callback_url: input.callbackUrl,
        metadata: input.metadata ?? {},
      }),
    });
    const body = (await response.json()) as { status?: boolean; message?: string; data?: { authorization_url?: string; reference?: string } };
    if (!response.ok || !body.status || !body.data?.authorization_url) {
      this.logger.warn(`Paystack initialize failed: ${body.message ?? response.status}`);
      throw new Error('Unable to start payment with Paystack.');
    }
    return {
      reference: body.data.reference ?? input.reference,
      authorizationUrl: body.data.authorization_url,
      providerRef: body.data.reference ?? null,
      mode: 'REDIRECT',
    };
  }

  async verify(reference: string): Promise<PaymentVerification> {
    if (!this.configured) return { status: 'FAILED' };
    const response = await fetch(`${PAYSTACK_BASE}/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${this.secretKey}` },
    });
    const body = (await response.json()) as {
      status?: boolean;
      data?: { status?: string; amount?: number; currency?: string; id?: number; reference?: string };
    };
    const data = body.data;
    if (!response.ok || !body.status || !data) return { status: 'FAILED' };
    const status = data.status === 'success' ? 'PAID' : data.status === 'failed' || data.status === 'abandoned' ? 'FAILED' : 'PENDING';
    return {
      status,
      amountMinor: typeof data.amount === 'number' ? data.amount : undefined,
      currency: data.currency,
      providerRef: data.reference ?? reference,
    };
  }

  parseWebhook(rawBody: Buffer | string, headers: Record<string, string | string[] | undefined>): ParsedWebhook {
    const secret = this.config.env.PAYSTACK_WEBHOOK_SECRET || this.secretKey;
    if (!secret) return { valid: false };
    const signature = headerValue(headers, 'x-paystack-signature');
    if (!signature) return { valid: false };

    const expected = createHmac('sha512', secret).update(rawBody).digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(signature, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) return { valid: false };

    try {
      const payload = JSON.parse(rawBody.toString('utf8')) as { event?: string; data?: { reference?: string; status?: string } };
      return {
        valid: true,
        event: payload.event,
        reference: payload.data?.reference,
        providerRef: payload.data?.reference,
        status: payload.event === 'charge.success' ? 'PAID' : payload.event === 'charge.failed' ? 'FAILED' : 'PENDING',
      };
    } catch {
      return { valid: false };
    }
  }
}

/** Exposed for adapter tests. */
export function paystackMajorAmount(amountMinor: number, currency: string): number {
  return minorToMajor(amountMinor, currency);
}
