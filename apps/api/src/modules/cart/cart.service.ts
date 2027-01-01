import { Injectable } from '@nestjs/common';
import { Prisma, type Promotion } from '@vibestore/db';
import {
  computeTotals,
  formatMoney,
  percentageOf,
  type AvailabilityDTO,
  type CartDTO,
  type CartLineDTO,
  type PurchaseDecision,
} from '@vibestore/shared';
import { badRequest, conflict, notFound } from '../../common/errors';
import { PrismaService } from '../../core/prisma.service';
import { SettingsService, type StoreSettings } from '../../core/settings.service';
import { AvailabilityService, type AvailabilityRow } from '../pricing/availability.service';
import { PricingService, type PriceContext } from '../pricing/pricing.service';

export interface CartIdentity {
  userId?: string | null;
  anonymousId?: string | null;
}

const cartInclude = {
  items: {
    orderBy: { createdAt: 'asc' },
    include: {
      variant: {
        include: {
          prices: true,
          availability: true,
          product: { include: { media: { orderBy: { position: 'asc' as const }, take: 1 } } },
        },
      },
    },
  },
} satisfies Prisma.CartInclude;

export type CartWithItems = Prisma.CartGetPayload<{ include: typeof cartInclude }>;

export interface CartLineInternal {
  itemId: string;
  variantId: string;
  productId: string;
  productSlug: string;
  productName: string;
  variantName: string;
  sku: string;
  imageUrl: string | null;
  quantity: number;
  unitAmountMinor: number;
  lineTotalMinor: number;
  decision: PurchaseDecision;
  availabilityRow: AvailabilityRow | null;
  availability: AvailabilityDTO;
  /** Price row id of the assigned price list, if one exists (for order audit). */
  priceListId: string;
}

export interface CartSummary {
  cart: CartWithItems | null;
  view: CartDTO;
  lines: CartLineInternal[];
  promotion: Promotion | null;
  promotionReason: string | null;
  settings: StoreSettings;
  context: PriceContext;
  /** Shipping discount flag when a FREE_SHIPPING promotion is applied. */
  freeShipping: boolean;
}

@Injectable()
export class CartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: PricingService,
    private readonly availability: AvailabilityService,
    private readonly settings: SettingsService,
  ) {}

  /* ------------------------------ identity -------------------------------- */

  private ownership(identity: CartIdentity): Prisma.CartWhereInput {
    if (identity.userId) return { userId: identity.userId };
    if (identity.anonymousId) return { anonymousId: identity.anonymousId };
    throw badRequest('CART_IDENTITY_REQUIRED', 'A cart session could not be identified.');
  }

  async findActiveCart(identity: CartIdentity): Promise<CartWithItems | null> {
    if (!identity.userId && !identity.anonymousId) return null;
    return this.prisma.cart.findFirst({
      where: { ...this.ownership(identity), status: 'ACTIVE' },
      include: cartInclude,
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getOrCreateCart(identity: CartIdentity): Promise<CartWithItems> {
    const existing = await this.findActiveCart(identity);
    if (existing) return existing;
    const retail = await this.pricing.retailList();
    return this.prisma.cart.create({
      data: {
        userId: identity.userId ?? null,
        anonymousId: identity.userId ? null : (identity.anonymousId ?? null),
        currency: retail.currency,
      },
      include: cartInclude,
    });
  }

  /* ----------------------------- promotions ------------------------------- */

  private promotionStatus(promotion: Promotion | null, subtotalMinor: number): { usable: boolean; reason: string | null } {
    if (!promotion) return { usable: false, reason: 'This code isn’t valid.' };
    const now = new Date();
    if (!promotion.isActive) return { usable: false, reason: 'This code isn’t valid.' };
    if (promotion.startsAt && promotion.startsAt > now) return { usable: false, reason: 'This code isn’t active yet.' };
    if (promotion.endsAt && promotion.endsAt < now) return { usable: false, reason: 'This code has expired.' };
    if (promotion.usageLimit !== null && promotion.usedCount >= promotion.usageLimit) {
      return { usable: false, reason: 'This code has reached its usage limit.' };
    }
    if (subtotalMinor < promotion.minSubtotalMinor) {
      return { usable: false, reason: `Add ${formatMoney(promotion.minSubtotalMinor - subtotalMinor)} more to use this code.` };
    }
    return { usable: true, reason: null };
  }

  discountFor(promotion: Promotion | null, subtotalMinor: number): number {
    if (!promotion) return 0;
    switch (promotion.type) {
      case 'PERCENT': {
        const raw = percentageOf(subtotalMinor, promotion.value);
        return promotion.maxDiscountMinor !== null ? Math.min(raw, promotion.maxDiscountMinor) : raw;
      }
      case 'FIXED':
        return Math.min(promotion.value, subtotalMinor);
      case 'FREE_SHIPPING':
      default:
        return 0;
    }
  }

  /* -------------------------------- summary ------------------------------- */

  async summarize(identity: CartIdentity): Promise<CartSummary> {
    const context = await this.pricing.contextForUser(identity.userId);
    const settings = await this.settings.get();
    const cart = await this.findActiveCart(identity);

    if (!cart) {
      const view: CartDTO = {
        id: '',
        status: 'ACTIVE',
        currency: context.currency,
        priceList: { code: context.priceListCode, name: context.priceListName, kind: context.priceListKind },
        items: [],
        itemCount: 0,
        totals: { subtotalMinor: 0, discountMinor: 0, shippingMinor: 0, taxMinor: 0, totalMinor: 0, currency: context.currency },
        couponCode: null,
        warnings: [],
      };
      return { cart: null, view, lines: [], promotion: null, promotionReason: null, settings, context, freeShipping: false };
    }

    const lines: CartLineInternal[] = [];
    const dtoItems: CartLineDTO[] = [];
    const warnings: string[] = [];

    for (const item of cart.items) {
      const variant = item.variant;
      const product = variant.product;
      const availabilityRow = (variant.availability ?? null) as AvailabilityRow | null;
      const decision = this.availability.check(availabilityRow, item.quantity);
      const price = this.pricing.resolve(variant.prices, context, item.quantity);
      const lineTotalMinor = price.amountMinor * item.quantity;
      const image = product.media[0] ?? null;
      const note = !decision.allowed
        ? decision.reason === 'INSUFFICIENT_QUANTITY'
          ? `Only ${decision.maxQuantity ?? 0} available`
          : 'No longer available'
        : decision.backordered
          ? 'Part of this quantity is on backorder'
          : decision.requiresConfirmation
            ? 'Availability confirmed before fulfilment'
            : null;

      if (!decision.allowed) {
        warnings.push(`${product.name} (${variant.name}) — ${note}`);
      }

      lines.push({
        itemId: item.id,
        variantId: variant.id,
        productId: product.id,
        productSlug: product.slug,
        productName: product.name,
        variantName: variant.name,
        sku: variant.sku,
        imageUrl: image?.url ?? null,
        quantity: item.quantity,
        unitAmountMinor: price.amountMinor,
        lineTotalMinor,
        decision,
        availabilityRow,
        availability: this.availability.toDTO(availabilityRow, item.quantity),
        priceListId: price.usedPriceListId,
      });

      dtoItems.push({
        id: item.id,
        variantId: variant.id,
        productId: product.id,
        productSlug: product.slug,
        productName: product.name,
        variantName: variant.name,
        sku: variant.sku,
        image: image ? { url: image.url, alt: image.alt } : null,
        quantity: item.quantity,
        unitAmountMinor: price.amountMinor,
        lineTotalMinor,
        currency: price.currency,
        availability: this.availability.toDTO(availabilityRow, item.quantity),
        priceChanged: item.unitAmountMinor !== price.amountMinor,
        maxQuantity: decision.maxQuantity,
        note,
      });
    }

    const subtotalMinor = lines.reduce((sum, line) => sum + line.lineTotalMinor, 0);

    let promotion: Promotion | null = null;
    let promotionReason: string | null = null;
    if (cart.couponCode) {
      promotion = await this.prisma.promotion.findUnique({ where: { code: cart.couponCode } });
      const status = this.promotionStatus(promotion, subtotalMinor);
      if (!status.usable) {
        promotionReason = status.reason;
        warnings.push(status.reason ?? 'This code can’t be used with your current bag.');
      }
    }
    const usablePromotion = promotion && !promotionReason ? promotion : null;
    const discountMinor = this.discountFor(usablePromotion, subtotalMinor);
    const freeShipping = usablePromotion?.type === 'FREE_SHIPPING';
    const taxRateBps = settings.taxMode === 'EXCLUSIVE' ? settings.taxRateBps : 0;

    const totals = computeTotals({
      subtotalMinor,
      discountMinor,
      shippingMinor: 0,
      taxRateBps,
      taxInclusive: false,
    });

    const view: CartDTO = {
      id: cart.id,
      status: cart.status,
      currency: context.currency,
      priceList: { code: context.priceListCode, name: context.priceListName, kind: context.priceListKind },
      items: dtoItems,
      itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
      totals: { ...totals, currency: context.currency },
      couponCode: cart.couponCode,
      warnings,
    };

    return { cart, view, lines, promotion: usablePromotion, promotionReason, settings, context, freeShipping };
  }

  /* ------------------------------- mutations ------------------------------ */

  async addItem(identity: CartIdentity, input: { variantId: string; quantity: number }): Promise<CartDTO> {
    const variant = await this.prisma.variant.findFirst({
      where: { id: input.variantId, isActive: true, product: { status: 'ACTIVE' } },
      include: { prices: true, availability: true, product: true },
    });
    if (!variant) throw notFound('Product');

    const cart = await this.getOrCreateCart(identity);
    const existing = cart.items.find((item) => item.variantId === variant.id);
    const newQuantity = (existing?.quantity ?? 0) + input.quantity;

    const availabilityRow = (variant.availability ?? null) as AvailabilityRow | null;
    const decision = this.availability.check(availabilityRow, newQuantity);
    if (!decision.allowed) {
      throw conflict(
        'ITEM_UNAVAILABLE',
        decision.reason === 'INSUFFICIENT_QUANTITY'
          ? `Only ${decision.maxQuantity ?? 0} of ${variant.product.name} (${variant.name}) can be added.`
          : `${variant.product.name} (${variant.name}) is currently unavailable.`,
        { maxQuantity: decision.maxQuantity, reason: decision.reason },
      );
    }

    const context = await this.pricing.contextForUser(identity.userId);
    const price = this.pricing.resolve(variant.prices, context, 1);

    await this.prisma.cartItem.upsert({
      where: { cartId_variantId: { cartId: cart.id, variantId: variant.id } },
      create: {
        cartId: cart.id,
        variantId: variant.id,
        quantity: input.quantity,
        unitAmountMinor: price.amountMinor,
        priceListId: price.usedPriceListId,
      },
      update: { quantity: newQuantity },
    });
    await this.prisma.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });
    return (await this.summarize(identity)).view;
  }

  async updateItem(identity: CartIdentity, itemId: string, quantity: number): Promise<CartDTO> {
    const cart = await this.findActiveCart(identity);
    if (!cart) throw notFound('Cart');
    const item = cart.items.find((entry) => entry.id === itemId);
    if (!item) throw notFound('Cart item');

    if (quantity <= 0) {
      await this.prisma.cartItem.delete({ where: { id: item.id } });
      return (await this.summarize(identity)).view;
    }

    const decision = this.availability.check(item.variant.availability as AvailabilityRow | null, quantity);
    if (!decision.allowed) {
      throw conflict(
        'ITEM_UNAVAILABLE',
        decision.reason === 'INSUFFICIENT_QUANTITY'
          ? `Only ${decision.maxQuantity ?? 0} available.`
          : 'This item is currently unavailable.',
        { maxQuantity: decision.maxQuantity, reason: decision.reason },
      );
    }
    await this.prisma.cartItem.update({ where: { id: item.id }, data: { quantity } });
    return (await this.summarize(identity)).view;
  }

  async removeItem(identity: CartIdentity, itemId: string): Promise<CartDTO> {
    const cart = await this.findActiveCart(identity);
    if (!cart) throw notFound('Cart');
    const item = cart.items.find((entry) => entry.id === itemId);
    if (!item) throw notFound('Cart item');
    await this.prisma.cartItem.delete({ where: { id: item.id } });
    return (await this.summarize(identity)).view;
  }

  async applyCoupon(identity: CartIdentity, code: string): Promise<CartDTO> {
    const cart = await this.getOrCreateCart(identity);
    const normalized = code.trim().toUpperCase();
    const promotion = await this.prisma.promotion.findUnique({ where: { code: normalized } });
    const summary = await this.summarize(identity);
    const subtotal = summary.lines.reduce((sum, line) => sum + line.lineTotalMinor, 0);
    const status = this.promotionStatus(promotion, subtotal);
    if (!status.usable) throw badRequest('INVALID_PROMOTION', status.reason ?? 'This code isn’t valid.');
    await this.prisma.cart.update({ where: { id: cart.id }, data: { couponCode: normalized } });
    return (await this.summarize(identity)).view;
  }

  async removeCoupon(identity: CartIdentity): Promise<CartDTO> {
    const cart = await this.findActiveCart(identity);
    if (cart) await this.prisma.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
    return (await this.summarize(identity)).view;
  }

  async clear(identity: CartIdentity): Promise<CartDTO> {
    const cart = await this.findActiveCart(identity);
    if (cart) await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    return (await this.summarize(identity)).view;
  }
}
