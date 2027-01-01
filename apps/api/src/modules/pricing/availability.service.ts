import { Injectable } from '@nestjs/common';
import {
  AVAILABILITY_LABELS,
  canFulfil,
  resolveAvailability,
  type AvailabilityDTO,
  type AvailabilitySnapshot,
  type AvailabilityState,
  type InventoryPolicy,
  type PurchaseDecision,
} from '@vibestore/shared';

export interface AvailabilityRow {
  state: AvailabilityState;
  sellableQuantity: number;
  policy: InventoryPolicy;
  leadTimeDays: number | null;
}

export const DEFAULT_AVAILABILITY: AvailabilityRow = {
  state: 'OUT_OF_STOCK',
  sellableQuantity: 0,
  policy: 'TRACK_RESERVATIONS',
  leadTimeDays: null,
};

/**
 * Translates stored availability rows + policy into customer-facing DTOs and
 * purchase decisions. Never promises delivery dates — lead times are shown as
 * estimates only when configured.
 */
@Injectable()
export class AvailabilityService {
  snapshot(row?: AvailabilityRow | null): AvailabilitySnapshot {
    const value = row ?? DEFAULT_AVAILABILITY;
    return {
      state: value.state,
      sellableQuantity: value.sellableQuantity,
      policy: value.policy,
      leadTimeDays: value.leadTimeDays,
    };
  }

  toDTO(row?: AvailabilityRow | null, quantity = 1): AvailabilityDTO {
    const snapshot = this.snapshot(row);
    const decision = canFulfil(snapshot, Math.max(1, quantity));
    const resolved = resolveAvailability(snapshot);
    return {
      state: snapshot.state,
      label: decision.label || resolved.label,
      purchasable: decision.allowed,
      lowStock: snapshot.state === 'LOW_STOCK',
      leadTimeDays: snapshot.leadTimeDays ?? null,
      policy: snapshot.policy,
    };
  }

  check(row: AvailabilityRow | null | undefined, quantity: number): PurchaseDecision {
    return canFulfil(this.snapshot(row), quantity);
  }

  label(state: AvailabilityState): string {
    return AVAILABILITY_LABELS[state];
  }
}
