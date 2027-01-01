/**
 * Money utilities.
 *
 * All monetary values in VibeStore are stored and transported as integer
 * minor units (kobo for NGN, cents for USD/GBP) to avoid floating-point
 * rounding errors. Formatting happens only at the presentation edge.
 */

export const SUPPORTED_CURRENCIES = ['NGN', 'USD', 'GBP'] as const;
export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

export const DEFAULT_CURRENCY: CurrencyCode = 'NGN';

const ZERO_DECIMAL_CURRENCIES = new Set<string>(['JPY', 'KRW']);

export function minorUnitFactor(currency: string = DEFAULT_CURRENCY): number {
  return ZERO_DECIMAL_CURRENCIES.has(currency.toUpperCase()) ? 1 : 100;
}

export function minorToMajor(amountMinor: number, currency: string = DEFAULT_CURRENCY): number {
  return amountMinor / minorUnitFactor(currency);
}

export function majorToMinor(amountMajor: number, currency: string = DEFAULT_CURRENCY): number {
  return Math.round(amountMajor * minorUnitFactor(currency));
}

export function defaultLocaleFor(currency: string): string {
  switch (currency) {
    case 'NGN':
      return 'en-NG';
    case 'GBP':
      return 'en-GB';
    default:
      return 'en-US';
  }
}

export interface FormatMoneyOptions {
  currency?: string;
  locale?: string;
  /** Force display of fractional units (e.g. ₦12,500.00). */
  showDecimals?: boolean;
  /** Compact form for large numbers (e.g. ₦1.2M). Not used for prices. */
  fallback?: string;
}

/**
 * Format a minor-unit amount as a localized currency string.
 * Whole amounts render without decimals by default (₦86,500) which reads
 * cleaner in a premium retail UI.
 */
export function formatMoney(
  amountMinor: number,
  currency: string = DEFAULT_CURRENCY,
  options: Omit<FormatMoneyOptions, 'currency'> = {},
): string {
  const locale = options.locale ?? defaultLocaleFor(currency);
  const factor = minorUnitFactor(currency);
  const value = amountMinor / factor;
  const isWhole = amountMinor % factor === 0;
  const showDecimals = options.showDecimals ?? !isWhole;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: showDecimals ? 2 : 0,
      maximumFractionDigits: showDecimals ? 2 : 0,
    }).format(value);
  } catch {
    // Environments without full ICU data fall back to a deterministic format.
    const symbol = currency === 'NGN' ? '₦' : currency === 'GBP' ? '£' : currency === 'USD' ? '$' : `${currency} `;
    const formatted = value.toLocaleString('en-US', {
      minimumFractionDigits: showDecimals ? 2 : 0,
      maximumFractionDigits: showDecimals ? 2 : 0,
    });
    return `${symbol}${formatted}`;
  }
}

/** Parse user-entered major units ("12,500.50", "₦12500") into minor units. */
export function parseMajorInputToMinor(input: string, currency: string = DEFAULT_CURRENCY): number | null {
  const cleaned = input.replace(/[^0-9.-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.') return null;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return majorToMinor(parsed, currency);
}

/** Sum minor amounts safely (integers only). */
export function sumMinor(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
