import { Injectable } from '@nestjs/common';
import { resolveUnitPrice, type PriceListKind, type PriceRow } from '@vibestore/shared';
import { PrismaService } from '../../core/prisma.service';
import { serviceUnavailable } from '../../common/errors';

export interface PriceListInfo {
  id: string;
  code: string;
  name: string;
  kind: PriceListKind;
  currency: string;
}

export interface PriceContext {
  priceListId: string;
  priceListCode: string;
  priceListName: string;
  priceListKind: PriceListKind;
  currency: string;
  retailPriceListId: string;
  retailCurrency: string;
}

/**
 * Resolves which price list applies to a shopper:
 *   - approved business members → their business price list (quantity breaks apply)
 *   - everyone else             → the default RETAIL list
 * Every lookup falls back to retail if the assigned list has no row for a
 * variant, so a missing business price can never make an item unbuyable.
 */
@Injectable()
export class PricingService {
  constructor(private readonly prisma: PrismaService) {}

  async retailList(): Promise<PriceListInfo> {
    const list = await this.prisma.priceList.findFirst({
      where: { kind: 'RETAIL', isActive: true },
      orderBy: { isDefault: 'desc' },
    });
    if (!list) throw serviceUnavailable('No retail price list is configured.');
    return { id: list.id, code: list.code, name: list.name, kind: list.kind, currency: list.currency };
  }

  private toContext(list: PriceListInfo, retail: PriceListInfo): PriceContext {
    return {
      priceListId: list.id,
      priceListCode: list.code,
      priceListName: list.name,
      priceListKind: list.kind,
      currency: list.currency,
      retailPriceListId: retail.id,
      retailCurrency: retail.currency,
    };
  }

  async contextForUser(userId?: string | null): Promise<PriceContext> {
    const retail = await this.retailList();
    if (!userId) return this.toContext(retail, retail);

    const membership = await this.prisma.businessMember.findFirst({
      where: { userId, role: { in: ['OWNER', 'PURCHASER'] } },
      include: { business: { include: { priceList: true } } },
      orderBy: { createdAt: 'asc' },
    });
    const business = membership?.business;
    if (business && business.status === 'APPROVED' && business.priceList && business.priceList.isActive) {
      const list: PriceListInfo = {
        id: business.priceList.id,
        code: business.priceList.code,
        name: business.priceList.name,
        kind: business.priceList.kind,
        currency: business.priceList.currency,
      };
      return this.toContext(list, retail);
    }
    return this.toContext(retail, retail);
  }

  /** Price context for an explicit business (used when fulfilling B2B carts). */
  async contextForBusiness(businessId: string): Promise<PriceContext> {
    const retail = await this.retailList();
    const business = await this.prisma.business.findUnique({ where: { id: businessId }, include: { priceList: true } });
    if (business?.status === 'APPROVED' && business.priceList?.isActive) {
      return this.toContext(
        {
          id: business.priceList.id,
          code: business.priceList.code,
          name: business.priceList.name,
          kind: business.priceList.kind,
          currency: business.priceList.currency,
        },
        retail,
      );
    }
    return this.toContext(retail, retail);
  }

  /** Public context for anonymous catalogue browsing. */
  async publicContext(): Promise<PriceContext> {
    const retail = await this.retailList();
    return this.toContext(retail, retail);
  }

  /** Apply quantity-break resolution against a variant's price rows. */
  resolve(
    rows: Pick<PriceRow, 'priceListId' | 'amountMinor' | 'compareAtMinor' | 'minQuantity'>[],
    ctx: PriceContext,
    quantity = 1,
  ): { amountMinor: number; compareAtMinor: number | null; currency: string; breakApplied: boolean; minQuantity: number; usedPriceListId: string } {
    const hasAssigned = rows.some((row) => row.priceListId === ctx.priceListId);
    const primaryList = hasAssigned ? ctx.priceListId : ctx.retailPriceListId;
    const resolved =
      resolveUnitPrice(rows as PriceRow[], primaryList, quantity) ??
      resolveUnitPrice(rows as PriceRow[], ctx.retailPriceListId, quantity);
    if (!resolved) {
      return { amountMinor: 0, compareAtMinor: null, currency: ctx.currency, breakApplied: false, minQuantity: 1, usedPriceListId: primaryList };
    }
    return {
      amountMinor: resolved.amountMinor,
      compareAtMinor: resolved.compareAtMinor,
      currency: primaryList === ctx.priceListId ? ctx.currency : ctx.retailCurrency,
      breakApplied: resolved.breakApplied,
      minQuantity: resolved.minQuantity,
      usedPriceListId: primaryList,
    };
  }
}
