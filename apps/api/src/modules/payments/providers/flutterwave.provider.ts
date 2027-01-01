import { Injectable, Logger } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { minorToMajor, majorToMinor } from '@vibestore/shared';
import { AppConfigService } from '../../../core/app-config.service';
import {
  headerValue,
  type PaymentInitInput,
  type PaymentInitResult,
  type PaymentProviderAdapter,
  type PaymentVerification,
  type ParsedWebhook,
} from './payment-provider.interface';

const FLUTTERWAVE_BASE = 'https://api.flutterwave.com/v3';

/**
 * Flutterwave adapter. Disabled until the business supplies credentials.
 * Note: Flutterwave expects MAJOR units in its API responses/requests for
 * amounts, so values are converted at this boundary only.
 */
@Injectable()
export class FlutterwaveProvider implements PaymentProviderAdapter {
  readonly key = 'FLUTTERWAVE' as const;
  private readonly logger = new Logger('FlutterwaveProvider');

  constructor(private readonly config: AppConfigService) {}

  get configured(): boolean {
    return this.config.env.FLUTTERWAVE_SECRET_KEY.trim().length > 10;
  }

  private get secretKey(): string {
    return this.config.env.FLUTTERWAVE_SECRET_KEY;
  }

  async initiate(input: PaymentInitInput): Promise<PaymentInitResult> {
    if (!this.configured) throw new Error('Flutterwave is not configured');
    const response = await fetch(`${FLUTTERWAVE_BASE}/payments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.secretKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tx_ref: input.reference,
        amount: minorToMajor(input.amountMinor, input.currency),
        currency: input.currency,
        redirect_url: input.callbackUrl,
        customer: { email: input.email },
        meta: input.metadata ?? {},
      }),
    });
    const body = (await response.json()) as { status?: string; message?: string; data?: { link?: string } };
    if (!response.ok || body.status !== 'success' || !body.data?.link) {
      this.logger.warn(`Flutterwave initiate failed: ${body.message ?? response.status}`);
      throw new Error('Unable to start payment with Flutterwave.');
    }
    return { reference: input.reference, authorizationUrl: body.data.link, providerRef: null, mode: 'REDIRECT' };
  }

  async verify(reference: string): Promise<PaymentVerification> {
    if (!this.configured) return { status: 'FAILED' };
    const response = await fetch(`${FLUTTERWAVE_BASE}/transactions/verify_by_reference?tx_ref=${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${this.secretKey}` },
    });
    const body = (await response.json()) as { status?: string; data?: { status?: string; amount?: number; currency?: string; id?: number } };
    const data = body.data;
    if (!response.ok || !data) return { status: 'FAILED' };
    const status = data.status === 'successful' ? 'PAID' : data.status === 'failed' ? 'FAILED' : 'PENDING';
    return {
      status,
      amountMinor: typeof data.amount === 'number' ? majorToMinor(data.amount, data.currency ?? 'NGN') : undefined,
      currency: data.currency,
      providerRef: data.id !== undefined ? String(data.id) : undefined,
    };
  }

  parseWebhook(rawBody: Buffer | string, headers: Record<string, string | string[] | undefined>): ParsedWebhook {
    const expectedHash = this.config.env.FLUTTERWAVE_WEBHOOK_HASH;
    const provided = headerValue(headers, 'verif-hash');
    if (!expectedHash || !provided) return { valid: false };
    const a = Buffer.from(expectedHash, 'utf8');
    const b = Buffer.from(provided, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) return { valid: false };
    try {
      const payload = JSON.parse(rawBody.toString('utf8')) as {
        event?: string;
        data?: { tx_ref?: string; status?: string; id?: number };
      };
      return {
        valid: true,
        event: payload.event,
        reference: payload.data?.tx_ref,
        providerRef: payload.data?.id !== undefined ? String(payload.data.id) : undefined,
        status: payload.data?.status === 'successful' ? 'PAID' : payload.data?.status === 'failed' ? 'FAILED' : 'PENDING',
      };
    } catch {
      return { valid: false };
    }
  }
}
