import { describe, expect, it } from 'vitest';
import {
  computeTotals,
  percentageOf,
  priceRangeForList,
  resolveUnitPrice,
  type PriceRow,
} from '../src/pricing';

const RETAIL = 'list_retail';
const BUSINESS = 'list_business';

const price = (priceListId: string, minQuantity: number, amountMinor: number, compareAtMinor: number | null = null): PriceRow => ({
  priceListId,
  minQuantity,
  amountMinor,
  compareAtMinor,
});

describe('resolveUnitPrice', () => {
  // Deliberately unordered to prove the function does not rely on input order.
  const rows: PriceRow[] = [
    price(RETAIL, 5, 400_000),
    price(BUSINESS, 1, 450_000),
    price(RETAIL, 1, 500_000, 550_000),
    price(RETAIL, 3, 450_000),
  ];

  it('picks the base price for quantity 1', () => {
    expect(resolveUnitPrice(rows, RETAIL, 1)).toEqual({
      priceListId: RETAIL,
      amountMinor: 500_000,
      compareAtMinor: 550_000,
      minQuantity: 1,
      breakApplied: false,
    });
  });

  it('applies the largest quantity break that is <= the quantity', () => {
    expect(resolveUnitPrice(rows, RETAIL, 2)?.amountMinor).toBe(500_000);
    expect(resolveUnitPrice(rows, RETAIL, 3)).toMatchObject({ amountMinor: 450_000, minQuantity: 3, breakApplied: true, compareAtMinor: null });
    expect(resolveUnitPrice(rows, RETAIL, 4)?.amountMinor).toBe(450_000);
    expect(resolveUnitPrice(rows, RETAIL, 5)?.amountMinor).toBe(400_000);
    expect(resolveUnitPrice(rows, RETAIL, 100)?.amountMinor).toBe(400_000);
  });

  it('isolates price lists', () => {
    expect(resolveUnitPrice(rows, BUSINESS, 10)).toMatchObject({ amountMinor: 450_000, breakApplied: false });
  });

  it('returns null when the list has no rows', () => {
    expect(resolveUnitPrice(rows, 'list_missing', 1)).toBeNull();
    expect(resolveUnitPrice([], RETAIL, 1)).toBeNull();
  });

  it('normalises odd quantities', () => {
    expect(resolveUnitPrice(rows, RETAIL, 0)?.amountMinor).toBe(500_000);
    expect(resolveUnitPrice(rows, RETAIL, -4)?.amountMinor).toBe(500_000);
    expect(resolveUnitPrice(rows, RETAIL, Number.NaN)?.amountMinor).toBe(500_000);
    expect(resolveUnitPrice(rows, RETAIL, 3.9)?.amountMinor).toBe(450_000);
  });

  it('does not mutate its input', () => {
    const copy = rows.map((row) => ({ ...row }));
    resolveUnitPrice(rows, RETAIL, 5);
    expect(rows).toEqual(copy);
  });
});

describe('priceRangeForList', () => {
  it('reports min, max and whether the range spans multiple prices', () => {
    const variantPrices = [
      [price(RETAIL, 1, 900_000)],
      [price(RETAIL, 1, 450_000)],
      [price(RETAIL, 1, 600_000)],
    ];
    expect(priceRangeForList(variantPrices, RETAIL)).toEqual({ minMinor: 450_000, maxMinor: 900_000, from: true });
  });

  it('sets from=false when every variant has the same price', () => {
    const variantPrices = [
      [price(RETAIL, 1, 500_000)],
      [price(RETAIL, 1, 500_000)],
    ];
    expect(priceRangeForList(variantPrices, RETAIL)).toEqual({ minMinor: 500_000, maxMinor: 500_000, from: false });
  });

  it('falls back to the fallback list only when the primary list is missing on that variant', () => {
    const variantPrices = [
      [price(BUSINESS, 1, 400_000), price(RETAIL, 1, 500_000)],
      [price(RETAIL, 1, 300_000)],
    ];
    expect(priceRangeForList(variantPrices, BUSINESS, RETAIL)).toEqual({ minMinor: 300_000, maxMinor: 400_000, from: true });
    // Without a fallback the retail-only variant is skipped.
    expect(priceRangeForList(variantPrices, BUSINESS)).toEqual({ minMinor: 400_000, maxMinor: 400_000, from: false });
  });

  it('returns null when nothing is priced', () => {
    expect(priceRangeForList([], RETAIL)).toBeNull();
    expect(priceRangeForList([[price(BUSINESS, 1, 100)]], RETAIL)).toBeNull();
  });
});

describe('computeTotals', () => {
  it('computes subtotal - discount + shipping + tax', () => {
    expect(
      computeTotals({ subtotalMinor: 100_000, discountMinor: 10_000, shippingMinor: 2_500, taxRateBps: 750, currency: 'NGN' }),
    ).toEqual({
      subtotalMinor: 100_000,
      discountMinor: 10_000,
      shippingMinor: 2_500,
      taxMinor: 6_750,
      totalMinor: 99_250,
      currency: 'NGN',
    });
  });

  it('rounds tax to the nearest minor unit', () => {
    // 999 * 750 / 10000 = 74.925 -> 75
    expect(computeTotals({ subtotalMinor: 999, taxRateBps: 750 }).taxMinor).toBe(75);
    // 333 * 750 / 10000 = 24.975 -> 25
    expect(computeTotals({ subtotalMinor: 333, taxRateBps: 750 }).taxMinor).toBe(25);
  });

  it('clamps discounts so totals can never go negative', () => {
    const totals = computeTotals({ subtotalMinor: 5_000, discountMinor: 99_999, shippingMinor: 1_000, taxRateBps: 750 });
    expect(totals.discountMinor).toBe(5_000);
    expect(totals.taxMinor).toBe(0);
    expect(totals.totalMinor).toBe(1_000);
  });

  it('clamps negative and non-finite inputs', () => {
    const totals = computeTotals({ subtotalMinor: -100, discountMinor: -50, shippingMinor: -10, taxRateBps: -750 });
    expect(totals).toEqual({ subtotalMinor: 0, discountMinor: 0, shippingMinor: 0, taxMinor: 0, totalMinor: 0, currency: undefined });
  });

  it('adds no tax when prices are tax inclusive', () => {
    const totals = computeTotals({ subtotalMinor: 100_000, taxRateBps: 750, taxInclusive: true });
    expect(totals.taxMinor).toBe(0);
    expect(totals.totalMinor).toBe(100_000);
  });

  it('defaults optional inputs to zero', () => {
    expect(computeTotals({ subtotalMinor: 250_000 })).toEqual({
      subtotalMinor: 250_000,
      discountMinor: 0,
      shippingMinor: 0,
      taxMinor: 0,
      totalMinor: 250_000,
      currency: undefined,
    });
  });
});

describe('percentageOf', () => {
  it('returns the rounded percentage of an amount', () => {
    expect(percentageOf(100_000, 10)).toBe(10_000);
    expect(percentageOf(333, 10)).toBe(33);
    expect(percentageOf(999, 50)).toBe(500); // 499.5 rounds half up
    expect(percentageOf(1, 50)).toBe(1);
    expect(percentageOf(0, 25)).toBe(0);
  });

  it('clamps the percentage to 0..100', () => {
    expect(percentageOf(10_000, 150)).toBe(10_000);
    expect(percentageOf(10_000, -20)).toBe(0);
  });
});
