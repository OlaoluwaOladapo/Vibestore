import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../core/app-config.service';
import type { PaymentInitInput, PaymentInitResult, PaymentProviderAdapter, PaymentVerification, ParsedWebhook } from './payment-provider.interface';

/**
 * Development-only provider. Redirects to a VibeStore-hosted confirmation page
 * where the shopper explicitly completes (or cancels) the payment. The API
 * refuses to load this provider when NODE_ENV=production.
 */
@Injectable()
export class MockPaymentProvider implements PaymentProviderAdapter {
  readonly key = 'MOCK' as const;

  constructor(private readonly config: AppConfigService) {}

  get configured(): boolean {
    return !this.config.isProduction;
  }

  async initiate(input: PaymentInitInput): Promise<PaymentInitResult> {
    const url = new URL('/checkout/confirm', this.config.webUrl);
    url.searchParams.set('reference', input.reference);
    return { reference: input.reference, authorizationUrl: url.toString(), providerRef: `mock_${input.reference}`, mode: 'MOCK' };
  }

  async verify(reference: string): Promise<PaymentVerification> {
    // The mock provider cannot be verified out-of-band; MOCK confirmation is
    // driven by the explicit customer action in PaymentsService.completeMock().
    return { status: 'PENDING', providerRef: `mock_${reference}` };
  }

  parseWebhook(): ParsedWebhook {
    return { valid: false };
  }
}
