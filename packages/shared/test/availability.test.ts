import { describe, expect, it } from 'vitest';
import {
  AVAILABILITY_LABELS,
  canFulfil,
  deriveStockState,
  resolveAvailability,
  type AvailabilitySnapshot,
  type AvailabilityState,
} from '../src/availability';

const snapshot = (
  state: AvailabilityState,
  policy: AvailabilitySnapshot['policy'] = 'TRACK_RESERVATIONS',
  sellableQuantity = 0,
): AvailabilitySnapshot => ({ state, policy, sellableQuantity });

describe('resolveAvailability', () => {
  const expected: Array<[AvailabilityState, string, boolean]> = [
    ['IN_STOCK', 'In stock', true],
    ['LOW_STOCK', 'Low stock', true],
    ['BACKORDER', 'Available to backorder', true],
    ['PREORDER', 'Pre-order', true],
    ['OUT_OF_STOCK', 'Out of stock', false],
    ['DISCONTINUED', 'No longer available', false],
  ];

  it.each(expected)('resolves %s to a label and purchasable flag', (state, label, purchasable) => {
    expect(AVAILABILITY_LABELS[state]).toBe(label);
    expect(resolveAvailability(snapshot(state))).toEqual({ state, label, purchasable });
  });
});

describe('canFulfil — shared rules', () => {
  it('never allows discontinued products, regardless of policy or stock', () => {
    for (const policy of ['TRACK_RESERVATIONS', 'ALLOW_BACKORDER', 'SUPPLIER_CONFIRMATION'] as const) {
      const decision = canFulfil(snapshot('DISCONTINUED', policy, 50), 1);
      expect(decision).toMatchObject({ allowed: false, reason: 'DISCONTINUED', label: 'No longer available' });
    }
  });

  it('rejects non-positive or fractional-below-one quantities', () => {
    expect(canFulfil(snapshot('IN_STOCK', 'TRACK_RESERVATIONS', 10), 0)).toMatchObject({ allowed: false, reason: 'INSUFFICIENT_QUANTITY' });
    expect(canFulfil(snapshot('IN_STOCK', 'TRACK_RESERVATIONS', 10), -2)).toMatchObject({ allowed: false, reason: 'INSUFFICIENT_QUANTITY' });
    expect(canFulfil(snapshot('IN_STOCK', 'TRACK_RESERVATIONS', 10), 0.9)).toMatchObject({ allowed: false, reason: 'INSUFFICIENT_QUANTITY' });
  });
});

describe('canFulfil — TRACK_RESERVATIONS', () => {
  it('allows quantities within sellable stock and caps maxQuantity', () => {
    expect(canFulfil(snapshot('IN_STOCK', 'TRACK_RESERVATIONS', 10), 3)).toMatchObject({
      allowed: true,
      backordered: false,
      requiresConfirmation: false,
      maxQuantity: 10,
      label: 'In stock',
    });
  });

  it('labels low stock (<= 5 available) without promising more than exists', () => {
    expect(canFulfil(snapshot('LOW_STOCK', 'TRACK_RESERVATIONS', 3), 2)).toMatchObject({ allowed: true, maxQuantity: 3, label: 'Only 3 left' });
    expect(canFulfil(snapshot('LOW_STOCK', 'TRACK_RESERVATIONS', 5), 5)).toMatchObject({ allowed: true, maxQuantity: 5, label: 'Only 5 left' });
    expect(canFulfil(snapshot('LOW_STOCK', 'TRACK_RESERVATIONS', 1), 1)).toMatchObject({ allowed: true, maxQuantity: 1, label: 'Only 1 left' });
  });

  it('blocks requests above available stock with a helpful cap', () => {
    expect(canFulfil(snapshot('IN_STOCK', 'TRACK_RESERVATIONS', 10), 11)).toMatchObject({
      allowed: false,
      maxQuantity: 10,
      reason: 'INSUFFICIENT_QUANTITY',
      label: 'In stock',
    });
    expect(canFulfil(snapshot('LOW_STOCK', 'TRACK_RESERVATIONS', 3), 4)).toMatchObject({
      allowed: false,
      maxQuantity: 3,
      reason: 'INSUFFICIENT_QUANTITY',
      label: 'Only 3 left',
    });
  });

  it('blocks out-of-stock and zero/negative stock', () => {
    expect(canFulfil(snapshot('OUT_OF_STOCK', 'TRACK_RESERVATIONS', 0), 1)).toMatchObject({ allowed: false, reason: 'OUT_OF_STOCK', label: 'Out of stock' });
    expect(canFulfil(snapshot('IN_STOCK', 'TRACK_RESERVATIONS', 0), 1)).toMatchObject({ allowed: false, reason: 'OUT_OF_STOCK' });
    expect(canFulfil(snapshot('IN_STOCK', 'TRACK_RESERVATIONS', -4), 1)).toMatchObject({ allowed: false, reason: 'OUT_OF_STOCK' });
  });

  it('treats pre-orders as purchasable up to a sane cap', () => {
    expect(canFulfil(snapshot('PREORDER', 'TRACK_RESERVATIONS', 0), 5)).toMatchObject({
      allowed: true,
      maxQuantity: 99,
      requiresConfirmation: false,
      label: 'Pre-order',
    });
    expect(canFulfil(snapshot('PREORDER', 'TRACK_RESERVATIONS', 0), 99)).toMatchObject({ allowed: true, maxQuantity: 99 });
    expect(canFulfil(snapshot('PREORDER', 'TRACK_RESERVATIONS', 0), 100)).toMatchObject({ allowed: false, maxQuantity: 99 });
  });
});

describe('canFulfil — ALLOW_BACKORDER', () => {
  it('accepts backorders when stock is exhausted and flags them', () => {
    expect(canFulfil(snapshot('OUT_OF_STOCK', 'ALLOW_BACKORDER', 0), 1)).toMatchObject({
      allowed: true,
      backordered: true,
      requiresConfirmation: false,
      label: 'Available to backorder',
    });
  });

  it('does not flag an order that is fully covered by stock', () => {
    expect(canFulfil(snapshot('IN_STOCK', 'ALLOW_BACKORDER', 4), 4)).toMatchObject({ allowed: true, backordered: false, label: 'In stock' });
  });

  it('splits partially covered orders into in-stock + remainder backordered', () => {
    expect(canFulfil(snapshot('IN_STOCK', 'ALLOW_BACKORDER', 2), 5)).toMatchObject({
      allowed: true,
      backordered: true,
      label: 'In stock: 2 · remainder backordered',
    });
  });

  it('still rejects non-positive quantities', () => {
    expect(canFulfil(snapshot('OUT_OF_STOCK', 'ALLOW_BACKORDER', 0), 0)).toMatchObject({ allowed: false, reason: 'INSUFFICIENT_QUANTITY' });
  });
});

describe('canFulfil — SUPPLIER_CONFIRMATION', () => {
  it('accepts orders requiring supplier confirmation for available states', () => {
    expect(canFulfil(snapshot('IN_STOCK', 'SUPPLIER_CONFIRMATION', 0), 3)).toMatchObject({
      allowed: true,
      requiresConfirmation: true,
      label: 'Availability confirmed by supplier before fulfilment',
    });
    expect(canFulfil(snapshot('BACKORDER', 'SUPPLIER_CONFIRMATION', 0), 3)).toMatchObject({
      allowed: true,
      requiresConfirmation: true,
    });
  });

  it('labels pre-orders distinctly while still requiring confirmation', () => {
    expect(canFulfil(snapshot('PREORDER', 'SUPPLIER_CONFIRMATION', 0), 2)).toMatchObject({
      allowed: true,
      requiresConfirmation: true,
      label: 'Pre-order · availability confirmed before fulfilment',
    });
  });

  it('rejects out-of-stock items', () => {
    expect(canFulfil(snapshot('OUT_OF_STOCK', 'SUPPLIER_CONFIRMATION', 0), 1)).toMatchObject({
      allowed: false,
      reason: 'OUT_OF_STOCK',
      label: 'Currently unavailable',
    });
  });
});

describe('deriveStockState', () => {
  it('derives state from quantity and the low-stock threshold', () => {
    expect(deriveStockState(0)).toBe('OUT_OF_STOCK');
    expect(deriveStockState(-3)).toBe('OUT_OF_STOCK');
    expect(deriveStockState(1)).toBe('LOW_STOCK');
    expect(deriveStockState(5)).toBe('LOW_STOCK');
    expect(deriveStockState(6)).toBe('IN_STOCK');
    expect(deriveStockState(5, 5)).toBe('LOW_STOCK');
    expect(deriveStockState(11, 10)).toBe('IN_STOCK');
    expect(deriveStockState(10, 10)).toBe('LOW_STOCK');
    expect(deriveStockState(0, 5, 'ALLOW_BACKORDER')).toBe('OUT_OF_STOCK');
  });
});
