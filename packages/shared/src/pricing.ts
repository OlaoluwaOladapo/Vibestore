/**
 * Pricing engine (pure functions — shared by API, web and mobile).
 *
 * Price lists drive which price a customer sees:
 *   - RETAIL  → default list for consumers
 *   - BUSINESS → list assigned to an approved business account (tier optional)
 *   - PROMO   → optional list for campaigns
 *
 * A price row is identified by (variantId, priceListId, minQuantity).
 * Quantity breaks are modelled as multiple rows for the same list with
 * ascending `minQuantity`; the applicable row is the one with the largest
 * `minQuantity` that is <= requested quantity.
 */

export type PriceListKind = 'RETAIL' | 'BUSINESS' | 'PROMO';

export interface PriceRow {
  id?: string;
  variantId?: string;
  priceListId: string;
  amountMinor: number;
  compareAtMinor?: number | null;
  minQuantity: number;
  currency?: string;
}

export interface ResolvedPrice {
  priceListId: string;
  amountMinor: number;
  compareAtMinor: number | null;
  minQuantity: number;
  /** True when a quantity break below the full quantity was applied. */
  breakApplied: boolean;
}

/**
 * Choose the unit price for a product/variant at a given quantity.
 * Returns null when no price exists for the requested list (caller decides
 * whether to fall back to retail or mark the item unavailable).
 */
export function resolveUnitPrice(
  rows: PriceRow[],
  priceListId: string,
  quantity: number,
): ResolvedPrice | null {
  const candidates = rows
    .filter((row) => row.priceListId === priceListId)
    .sort((a, b) => a.minQuantity - b.minQuantity);
  if (candidates.length === 0) return null;

  const qty = Number.isFinite(quantity) ? Math.max(1, Math.floor(quantity)) : 1;
  let chosen = candidates[0]!;
  for (const candidate of candidates) {
    if (candidate.minQuantity <= qty) chosen = candidate;
  }
  return {
    priceListId,
    amountMinor: chosen.amountMinor,
    compareAtMinor: chosen.compareAtMinor ?? null,
    minQuantity: chosen.minQuantity,
    breakApplied: chosen.minQuantity > 1,
  };
}

/** Lowest and highest unit price shown for a product card ("From ₦x"). */
export function priceRangeForList(
  variantPrices: PriceRow[][],
  priceListId: string,
  fallbackPriceListId?: string,
): { minMinor: number; maxMinor: number; from: boolean } | null {
  const amounts: number[] = [];
  for (const rows of variantPrices) {
    const list = rows.some((r) => r.priceListId === priceListId)
      ? priceListId
      : fallbackPriceListId;
    if (!list) continue;
    const resolved = resolveUnitPrice(rows, list, 1);
    if (resolved) amounts.push(resolved.amountMinor);
  }
  if (amounts.length === 0) return null;
  const minMinor = Math.min(...amounts);
  const maxMinor = Math.max(...amounts);
  return { minMinor, maxMinor, from: minMinor !== maxMinor };
}

export interface DiscountLine {
  /** Absolute discount in minor units. Never negative. */
  amountMinor: number;
  label: string;
}

export interface TotalsInput {
  subtotalMinor: number;
  discountMinor?: number;
  shippingMinor?: number;
  /** Tax rate in basis points (e.g. 750 = 7.5%). Applied to discounted subtotal. */
  taxRateBps?: number;
  /** When true, tax is already included in line prices and not added again. */
  taxInclusive?: boolean;
  /** Optional ISO currency code passed through to the result. */
  currency?: string;
}

export interface Totals {
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  taxMinor: number;
  totalMinor: number;
  currency?: string;
}

/**
 * Deterministic order/cart totals. `total = subtotal - discount + shipping + tax`.
 * Discounts are clamped so they can never exceed the subtotal and totals can
 * never go negative.
 */
export function computeTotals(input: TotalsInput): Totals {
  const subtotalMinor = Math.max(0, Math.round(input.subtotalMinor));
  const discountMinor = Math.min(subtotalMinor, Math.max(0, Math.round(input.discountMinor ?? 0)));
  const shippingMinor = Math.max(0, Math.round(input.shippingMinor ?? 0));
  const taxableBase = subtotalMinor - discountMinor;
  const taxRateBps = Math.max(0, Math.round(input.taxRateBps ?? 0));
  const taxMinor = input.taxInclusive
    ? 0
    : Math.round((taxableBase * taxRateBps) / 10000);
  const totalMinor = Math.max(0, taxableBase + shippingMinor + taxMinor);
  return {
    subtotalMinor,
    discountMinor,
    shippingMinor,
    taxMinor,
    totalMinor,
    currency: input.currency,
  };
}

/** Percentage discount, rounded half-up to the nearest minor unit. */
export function percentageOf(amountMinor: number, percent: number): number {
  const clamped = Math.min(100, Math.max(0, percent));
  return Math.round((amountMinor * clamped) / 100);
}
