export type ProviderKey = 'MOCK' | 'PAYSTACK' | 'FLUTTERWAVE';

export interface PaymentInitInput {
  reference: string;
  /** Amount in minor units (kobo/cents). Adapters convert for providers that expect major units. */
  amountMinor: number;
  currency: string;
  email: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}

export interface PaymentInitResult {
  reference: string;
  authorizationUrl: string | null;
  providerRef: string | null;
  mode: 'MOCK' | 'REDIRECT';
}

export interface PaymentVerification {
  status: 'PAID' | 'PENDING' | 'FAILED';
  amountMinor?: number;
  currency?: string;
  providerRef?: string;
}

export interface ParsedWebhook {
  valid: boolean;
  event?: string;
  reference?: string;
  providerRef?: string;
  status?: 'PAID' | 'FAILED' | 'PENDING';
}

export interface PaymentProviderAdapter {
  readonly key: ProviderKey;
  /** False when required credentials/config are missing. */
  readonly configured: boolean;
  initiate(input: PaymentInitInput): Promise<PaymentInitResult>;
  verify(reference: string): Promise<PaymentVerification>;
  parseWebhook(rawBody: Buffer | string, headers: Record<string, string | string[] | undefined>): ParsedWebhook;
}

export function headerValue(headers: Record<string, string | string[] | undefined>, name: string): string | undefined {
  const value = headers[name.toLowerCase()] ?? headers[name];
  return Array.isArray(value) ? value[0] : value;
}
