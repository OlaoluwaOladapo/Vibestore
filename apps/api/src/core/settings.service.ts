import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';

export interface StoreSettings {
  /** 'NONE' disables tax calculation entirely. */
  taxMode: 'NONE' | 'EXCLUSIVE';
  /** Basis points, e.g. 750 = 7.5%. */
  taxRateBps: number;
  defaultInventoryPolicy: 'TRACK_RESERVATIONS' | 'ALLOW_BACKORDER' | 'SUPPLIER_CONFIRMATION';
  lowStockThreshold: number;
  storeCurrency: string;
}

export const DEFAULT_SETTINGS: StoreSettings = {
  taxMode: 'NONE',
  taxRateBps: 0,
  defaultInventoryPolicy: 'TRACK_RESERVATIONS',
  lowStockThreshold: 5,
  storeCurrency: 'NGN',
};

/**
 * Typed access to the key/value StoreSetting table with a short in-memory
 * cache. Settings are intentionally conservative by default: tax is disabled
 * and inventory uses explicit reservations until the business decides
 * otherwise.
 */
@Injectable()
export class SettingsService {
  private cache: { value: StoreSettings; expiresAt: number } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<StoreSettings> {
    if (this.cache && this.cache.expiresAt > Date.now()) return this.cache.value;
    const rows = await this.prisma.storeSetting.findMany();
    const merged: StoreSettings = { ...DEFAULT_SETTINGS };
    for (const row of rows) {
      if (row.key in DEFAULT_SETTINGS) {
        (merged as unknown as Record<string, unknown>)[row.key] = row.value;
      }
    }
    this.cache = { value: merged, expiresAt: Date.now() + 15_000 };
    return merged;
  }

  async update(partial: Partial<StoreSettings>, actorId?: string): Promise<StoreSettings> {
    for (const [key, value] of Object.entries(partial)) {
      if (value === undefined) continue;
      await this.prisma.storeSetting.upsert({
        where: { key },
        create: { key, value: value as never, updatedBy: actorId ?? null },
        update: { value: value as never, updatedBy: actorId ?? null },
      });
    }
    this.invalidate();
    return this.get();
  }

  invalidate(): void {
    this.cache = null;
  }
}
