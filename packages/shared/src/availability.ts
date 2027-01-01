/**
 * Availability policy (pure functions).
 *
 * VibeStore separates *sellable availability* (what a customer may add to a
 * cart) from *physical stock* (inventory levels at a location). The operating
 * model — owned stock, supplier confirmation, dropship — is not yet approved,
 * so the policy is configurable per variant / store setting:
 *
 *   TRACK_RESERVATIONS    → sellableQuantity is authoritative; oversell blocked.
 *   ALLOW_BACKORDER       → can be purchased beyond sellable stock, flagged.
 *   SUPPLIER_CONFIRMATION → order is accepted, availability is confirmed by a
 *                           supplier before fulfilment (no stock promise).
 */

export type AvailabilityState =
  | 'IN_STOCK'
  | 'LOW_STOCK'
  | 'BACKORDER'
  | 'PREORDER'
  | 'OUT_OF_STOCK'
  | 'DISCONTINUED';

export type InventoryPolicy =
  | 'TRACK_RESERVATIONS'
  | 'ALLOW_BACKORDER'
  | 'SUPPLIER_CONFIRMATION';

export interface AvailabilitySnapshot {
  state: AvailabilityState;
  sellableQuantity: number;
  policy: InventoryPolicy;
  leadTimeDays?: number | null;
}

export interface PurchaseDecision {
  /** Whether the requested quantity may be added to a cart / checked out. */
  allowed: boolean;
  /** Whether fulfilment depends on a later supplier/stock confirmation. */
  backordered: boolean;
  /** Whether delivery timing must be shown as an estimate pending confirmation. */
  requiresConfirmation: boolean;
  /** Maximum purchasable quantity, or null when effectively unlimited. */
  maxQuantity: number | null;
  /** Customer-facing label. Never promises a delivery date. */
  label: string;
  /** Machine-readable reason when not allowed. */
  reason?: 'OUT_OF_STOCK' | 'DISCONTINUED' | 'INSUFFICIENT_QUANTITY';
}

export const AVAILABILITY_LABELS: Record<AvailabilityState, string> = {
  IN_STOCK: 'In stock',
  LOW_STOCK: 'Low stock',
  BACKORDER: 'Available to backorder',
  PREORDER: 'Pre-order',
  OUT_OF_STOCK: 'Out of stock',
  DISCONTINUED: 'No longer available',
};

const MAX_BACKORDER_QUANTITY = 99;

export function resolveAvailability(snapshot: AvailabilitySnapshot): {
  state: AvailabilityState;
  label: string;
  purchasable: boolean;
} {
  const label = AVAILABILITY_LABELS[snapshot.state];
  return {
    state: snapshot.state,
    label,
    purchasable: snapshot.state !== 'DISCONTINUED' && snapshot.state !== 'OUT_OF_STOCK',
  };
}

export function canFulfil(
  snapshot: AvailabilitySnapshot,
  requestedQuantity: number,
): PurchaseDecision {
  const qty = Math.floor(requestedQuantity);
  const base = {
    allowed: false as boolean,
    backordered: false,
    requiresConfirmation: false,
    maxQuantity: 0 as number | null,
    label: AVAILABILITY_LABELS[snapshot.state],
  };

  if (snapshot.state === 'DISCONTINUED') {
    return { ...base, reason: 'DISCONTINUED', label: 'No longer available' };
  }
  if (qty < 1) {
    return { ...base, reason: 'INSUFFICIENT_QUANTITY' };
  }

  switch (snapshot.policy) {
    case 'ALLOW_BACKORDER': {
      if (snapshot.state === 'OUT_OF_STOCK' && snapshot.sellableQuantity <= 0) {
        return {
          ...base,
          allowed: true,
          backordered: true,
          label: 'Available to backorder',
        };
      }
      if (snapshot.sellableQuantity >= qty) {
        return {
          ...base,
          allowed: true,
          label: AVAILABILITY_LABELS[snapshot.state],
        };
      }
      return {
        ...base,
        allowed: true,
        backordered: true,
        label: `In stock: ${Math.max(0, snapshot.sellableQuantity)} · remainder backordered`,
      };
    }

    case 'SUPPLIER_CONFIRMATION': {
      if (snapshot.state === 'OUT_OF_STOCK') {
        return { ...base, reason: 'OUT_OF_STOCK', label: 'Currently unavailable' };
      }
      return {
        ...base,
        allowed: true,
        requiresConfirmation: true,
        label:
          snapshot.state === 'PREORDER'
            ? 'Pre-order · availability confirmed before fulfilment'
            : 'Availability confirmed by supplier before fulfilment',
      };
    }

    case 'TRACK_RESERVATIONS':
    default: {
      if (snapshot.state === 'PREORDER') {
        return {
          ...base,
          allowed: qty <= MAX_BACKORDER_QUANTITY,
          maxQuantity: MAX_BACKORDER_QUANTITY,
          requiresConfirmation: false,
          label: 'Pre-order',
        };
      }
      const available = Math.max(0, snapshot.sellableQuantity);
      if (available <= 0) {
        return { ...base, reason: 'OUT_OF_STOCK', label: 'Out of stock' };
      }
      if (qty > available) {
        return {
          ...base,
          maxQuantity: available,
          reason: 'INSUFFICIENT_QUANTITY',
          label: available <= 5 ? `Only ${available} left` : 'In stock',
        };
      }
      return {
        ...base,
        allowed: true,
        maxQuantity: available,
        label: available <= 5 ? `Only ${available} left` : 'In stock',
      };
    }
  }
}

/** Derive the display state from a quantity + thresholds (used by admin writes). */
export function deriveStockState(
  sellableQuantity: number,
  lowStockThreshold = 5,
  policy: InventoryPolicy = 'TRACK_RESERVATIONS',
): AvailabilityState {
  if (sellableQuantity <= 0) {
    return policy === 'ALLOW_BACKORDER' ? 'OUT_OF_STOCK' : 'OUT_OF_STOCK';
  }
  if (sellableQuantity <= lowStockThreshold) return 'LOW_STOCK';
  return 'IN_STOCK';
}
