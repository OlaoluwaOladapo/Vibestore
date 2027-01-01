import { describe, expect, it } from 'vitest';
import {
  availabilityStyle,
  formatDate,
  formatDateTime,
  initials,
  money,
  orderStatusStyle,
  pluralise,
  titleCase,
} from '../src/lib/format';

describe('money', () => {
  it('formats NGN by default', () => {
    expect(money(8650000)).toMatch(/₦\s?86,500$/);
    expect(money(125050, 'USD')).toBe('$1,250.50');
  });
});

describe('date formatting', () => {
  it('formats ISO strings deterministically in en-GB', () => {
    expect(formatDate('2026-03-05T10:15:00.000Z')).toBe('5 Mar 2026');
    expect(formatDate(new Date('2026-12-31T12:00:00.000Z'))).toBe('31 Dec 2026');
  });

  it('includes a 24-hour time for date-times', () => {
    const value = formatDateTime('2026-03-05T10:15:00.000Z');
    expect(value).toContain('5 Mar 2026');
    expect(value).toMatch(/\d{2}:\d{2}/);
  });
});

describe('titleCase', () => {
  it('turns enum-like values into readable labels', () => {
    expect(titleCase('PENDING_PAYMENT')).toBe('Pending Payment');
    expect(titleCase('READY_FOR_FULFILMENT')).toBe('Ready For Fulfilment');
    expect(titleCase('in-stock')).toBe('In Stock');
    expect(titleCase('  ')).toBe('');
  });
});

describe('style helpers', () => {
  it('maps every availability state and falls back safely', () => {
    expect(availabilityStyle('IN_STOCK').label).toBe('In stock');
    expect(availabilityStyle('LOW_STOCK').label).toBe('Low stock');
    expect(availabilityStyle('BACKORDER').label).toBe('Backorder');
    expect(availabilityStyle('PREORDER').label).toBe('Pre-order');
    expect(availabilityStyle('OUT_OF_STOCK').label).toBe('Out of stock');
    expect(availabilityStyle('DISCONTINUED').label).toBe('Discontinued');
    expect(availabilityStyle('SOMETHING_NEW' as never)).toEqual(availabilityStyle('OUT_OF_STOCK'));
  });

  it('maps order statuses and falls back to a neutral style', () => {
    expect(orderStatusStyle('PAID')).toContain('text-success');
    expect(orderStatusStyle('CANCELLED')).toContain('text-danger');
    expect(orderStatusStyle('UNKNOWN')).toBe('bg-warm text-muted');
  });
});

describe('text helpers', () => {
  it('builds initials', () => {
    expect(initials('ada', 'Obi')).toBe('AO');
    expect(initials(null, undefined)).toBe('VS');
    expect(initials('Ada')).toBe('A');
  });

  it('pluralises', () => {
    expect(pluralise(1, 'item')).toBe('1 item');
    expect(pluralise(0, 'item')).toBe('0 items');
    expect(pluralise(2, 'category', 'categories')).toBe('2 categories');
  });
});
