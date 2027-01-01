import { Injectable, Logger } from '@nestjs/common';
import { Prisma, type Order, type Payment } from '@vibestore/db';
import {
  computeTotals,
  type CheckoutInput,
  type CheckoutQuoteDTO,
  type CheckoutResponseDTO,
  type DeliveryOptionDTO,
  type OrderDetailDTO,
  type OrderSummaryDTO,
  type PaymentDTO,
} from '@vibestore/shared';
import { randomBytes } from 'node:crypto';
import { badRequest, conflict, forbidden, notFound } from '../../common/errors';
import { AuditService } from '../../core/audit.service';
import { PrismaService } from '../../core/prisma.service';
import { SettingsService } from '../../core/settings.service';
import { CartService, type CartIdentity } from '../cart/cart.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentsService, toPaymentDTO } from '../payments/payments.service';

const orderInclude = {
  items: { orderBy: { createdAt: 'asc' as const } },
  payments: { orderBy: { createdAt: 'desc' as const } },
  shipments: { orderBy: { createdAt: 'desc' as const } },
  statusEvents: { orderBy: { createdAt: 'asc' as const } },
  invoice: true,
  business: { select: { id: true, name: true } },
} satisfies Prisma.OrderInclude;

export type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export interface OrderActor {
  userId: string;
  role: string;
}

const ORDER_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateOrderNumber(): string {
  const now = new Date();
  const date = `${String(now.getUTCFullYear()).slice(2)}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}`;
  const bytes = randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i += 1) suffix += ORDER_ALPHABET[bytes[i]! % ORDER_ALPHABET.length];
  return `VS-${date}-${suffix}`;
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cart: CartService,
    private readonly payments: PaymentsService,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  /* ------------------------------ mapping --------------------------------- */

  private toSummary(order: Order & { items: { quantity: number }[] }): OrderSummaryDTO {
    return {
      id: order.id,
      number: order.number,
      status: order.status,
      paymentStatus: order.paymentStatus,
      currency: order.currency,
      totalMinor: order.totalMinor,
      itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
      placedAt: order.placedAt.toISOString(),
      createdAt: order.createdAt.toISOString(),
    };
  }

  private toDetail(order: OrderWithRelations): OrderDetailDTO {
    return {
      ...this.toSummary(order),
      email: order.email,
      phone: order.phone,
      subtotalMinor: order.subtotalMinor,
      discountMinor: order.discountMinor,
      shippingMinor: order.shippingMinor,
      taxMinor: order.taxMinor,
      shippingAddress: (order.shippingAddress ?? {}) as Record<string, unknown>,
      billingAddress: (order.billingAddress ?? null) as Record<string, unknown> | null,
      customerNote: order.customerNote,
      items: order.items.map((item) => ({
        id: item.id,
        productSlug: item.productSlug,
        productName: item.productName,
        variantName: item.variantName,
        sku: item.sku,
        quantity: item.quantity,
        unitAmountMinor: item.unitAmountMinor,
        lineTotalMinor: item.lineTotalMinor,
        imageUrl: item.imageUrl,
      })),
      payments: order.payments.map((payment) => toPaymentDTO(payment)),
      shipments: order.shipments.map((shipment) => ({
        id: shipment.id,
        carrier: shipment.carrier,
        trackingNumber: shipment.trackingNumber,
        status: shipment.status,
        shippedAt: shipment.shippedAt?.toISOString() ?? null,
        deliveredAt: shipment.deliveredAt?.toISOString() ?? null,
      })),
      invoice: order.invoice
        ? {
            id: order.invoice.id,
            number: order.invoice.number,
            status: order.invoice.status,
            amountMinor: order.invoice.amountMinor,
            currency: order.invoice.currency,
            issuedAt: order.invoice.issuedAt.toISOString(),
            dueAt: order.invoice.dueAt?.toISOString() ?? null,
          }
        : null,
      business: order.business ? { id: order.business.id, name: order.business.name } : null,
      timeline: order.statusEvents.map((event) => ({ status: event.status, at: event.createdAt.toISOString(), note: event.note })),
      paidAt: order.paidAt?.toISOString() ?? null,
      cancelledAt: order.cancelledAt?.toISOString() ?? null,
    };
  }

  /* ------------------------------- quote ---------------------------------- */

  private deliveryFee(option: { feeMinor: number; freeOverMinor: number | null }, discountedSubtotalMinor: number, freeShipping: boolean): number {
    if (freeShipping) return 0;
    if (option.freeOverMinor !== null && discountedSubtotalMinor >= option.freeOverMinor) return 0;
    return option.feeMinor;
  }

  async quote(identity: CartIdentity): Promise<CheckoutQuoteDTO> {
    const summary = await this.cart.summarize(identity);
    const options = await this.prisma.deliveryOption.findMany({ where: { isActive: true }, orderBy: { position: 'asc' } });
    const discountedSubtotal = summary.view.totals.subtotalMinor - summary.view.totals.discountMinor;
    const deliveryOptions: DeliveryOptionDTO[] = options.map((option) => ({
      id: option.id,
      name: option.name,
      description: option.description,
      feeMinor: this.deliveryFee(option, discountedSubtotal, summary.freeShipping),
      etaMinDays: option.etaMinDays,
      etaMaxDays: option.etaMaxDays,
    }));
    return {
      cart: summary.view,
      deliveryOptions,
      taxMode: summary.settings.taxMode,
      taxRateBps: summary.settings.taxMode === 'EXCLUSIVE' ? summary.settings.taxRateBps : 0,
    };
  }

  /* ------------------------------ checkout -------------------------------- */

  async checkout(identity: CartIdentity, input: CheckoutInput): Promise<CheckoutResponseDTO> {
    // 1. Idempotency — the same attempt key always returns the same order.
    if (input.idempotencyKey) {
      const existing = await this.prisma.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: orderInclude });
      if (existing) return this.buildCheckoutResponse(existing);
    }

    const summary = await this.cart.summarize(identity);
    if (!summary.cart || summary.lines.length === 0) {
      throw badRequest('CART_EMPTY', 'Your bag is empty. Add something you love before checking out.');
    }

    const blocked = summary.lines.filter((line) => !line.decision.allowed);
    if (blocked.length > 0) {
      throw conflict(
        'ITEMS_UNAVAILABLE',
        'Some items in your bag are no longer available in the requested quantity. Please update your bag and try again.',
        { items: blocked.map((line) => ({ productName: line.productName, variantName: line.variantName, note: line.availability.label })) },
      );
    }

    const email = (input.email ?? '').trim().toLowerCase();
    if (!email) throw badRequest('EMAIL_REQUIRED', 'An email address is required for your order confirmation.');

    const deliveryOption = await this.prisma.deliveryOption.findFirst({ where: { id: input.deliveryOptionId, isActive: true } });
    if (!deliveryOption) throw badRequest('INVALID_DELIVERY_OPTION', 'Please choose a delivery option.');

    const adapter = this.payments.adapter(input.paymentProvider);

    const subtotalMinor = summary.view.totals.subtotalMinor;
    const discountMinor = summary.view.totals.discountMinor;
    const shippingMinor = this.deliveryFee(deliveryOption, subtotalMinor - discountMinor, summary.freeShipping);
    const settings = summary.settings;
    const totals = computeTotals({
      subtotalMinor,
      discountMinor,
      shippingMinor,
      taxRateBps: settings.taxMode === 'EXCLUSIVE' ? settings.taxRateBps : 0,
    });

    // Business orders: attach the approved business the buyer belongs to.
    let businessId: string | null = null;
    if (identity.userId) {
      const membership = await this.prisma.businessMember.findFirst({
        where: { userId: identity.userId, role: { in: ['OWNER', 'PURCHASER'] }, business: { status: 'APPROVED' } },
        orderBy: { createdAt: 'asc' },
      });
      if (membership && summary.context.priceListKind === 'BUSINESS') businessId = membership.businessId;
    }

    const orderNumber = generateOrderNumber();
    const paymentReference = this.payments.newReference(orderNumber);
    const cartId = summary.cart.id;

    // 2. Atomic order placement: stock reservation + order + items + payment.
    const created = await this.prisma.$transaction(async (tx) => {
      // Reserve availability — policy-aware. The guarded updateMany prevents
      // overselling under concurrent checkouts.
      for (const line of summary.lines) {
        const row = line.availabilityRow;
        const policy = row?.policy ?? 'TRACK_RESERVATIONS';
        if (!row || policy === 'SUPPLIER_CONFIRMATION') continue;

        const current = await tx.availability.findUnique({ where: { variantId: line.variantId } });
        if (!current) continue;
        const available = Math.max(0, current.sellableQuantity);
        const decrement = policy === 'ALLOW_BACKORDER' ? Math.min(available, line.quantity) : line.quantity;
        if (policy === 'TRACK_RESERVATIONS' && available < line.quantity) {
          throw conflict('ITEMS_UNAVAILABLE', `${line.productName} (${line.variantName}) just went out of stock. Please update your bag.`);
        }
        const remaining = available - decrement;
        await tx.availability.updateMany({
          where: { variantId: line.variantId, sellableQuantity: { gte: decrement } },
          data: { sellableQuantity: { decrement } },
        });
        if (policy === 'TRACK_RESERVATIONS') {
          const lowThreshold = current.lowStockThreshold ?? settings.lowStockThreshold;
          await tx.availability.update({
            where: { variantId: line.variantId },
            data: { state: remaining <= 0 ? 'OUT_OF_STOCK' : remaining <= lowThreshold ? 'LOW_STOCK' : 'IN_STOCK' },
          });
        }
      }

      const order = await tx.order.create({
        data: {
          number: orderNumber,
          userId: identity.userId ?? null,
          businessId,
          status: 'PENDING_PAYMENT',
          paymentStatus: 'PENDING',
          currency: summary.context.currency,
          email,
          phone: input.phone,
          subtotalMinor: totals.subtotalMinor,
          discountMinor: totals.discountMinor,
          shippingMinor: totals.shippingMinor,
          taxMinor: totals.taxMinor,
          totalMinor: totals.totalMinor,
          couponCode: summary.promotion?.code ?? null,
          promotionId: summary.promotion?.id ?? null,
          shippingAddress: input.shippingAddress as unknown as Prisma.InputJsonValue,
          billingAddress: input.shippingAddress as unknown as Prisma.InputJsonValue,
          deliveryOptionId: deliveryOption.id,
          deliveryOptionName: deliveryOption.name,
          customerNote: input.customerNote ?? null,
          idempotencyKey: input.idempotencyKey ?? null,
          items: {
            create: summary.lines.map((line) => ({
              variantId: line.variantId,
              productId: line.productId,
              productSlug: line.productSlug,
              productName: line.productName,
              variantName: line.variantName,
              sku: line.sku,
              imageUrl: line.imageUrl,
              quantity: line.quantity,
              unitAmountMinor: line.unitAmountMinor,
              lineTotalMinor: line.lineTotalMinor,
              availabilitySnapshot: {
                state: line.availabilityRow?.state ?? null,
                policy: line.availabilityRow?.policy ?? null,
                backordered: line.decision.backordered,
                requiresConfirmation: line.decision.requiresConfirmation,
              } as Prisma.InputJsonValue,
            })),
          },
          statusEvents: { create: { status: 'PENDING_PAYMENT', note: 'Order placed' } },
        },
        include: orderInclude,
      });

      const payment = await tx.payment.create({
        data: {
          orderId: order.id,
          provider: adapter.key,
          reference: paymentReference,
          status: 'PENDING',
          amountMinor: totals.totalMinor,
          currency: summary.context.currency,
        },
      });

      if (businessId) {
        await tx.invoice.create({
          data: {
            number: `INV-${orderNumber}`,
            orderId: order.id,
            businessId,
            status: 'ISSUED',
            amountMinor: totals.totalMinor,
            currency: summary.context.currency,
            dueAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          },
        });
      }

      await tx.cart.update({ where: { id: cartId }, data: { status: 'CONVERTED' } });

      return { order, payment };
    }, { timeout: 20_000 });

    // 3. Start the provider payment session outside the DB transaction.
    const paymentDTO = await this.payments.initiateForOrder(created.payment, { number: created.order.number, email });

    await this.notifications.sendEmail({
      to: email,
      subject: `We’ve received your VibeStore order ${orderNumber}`,
      text: `Thanks for shopping with VibeStore. Order ${orderNumber} is awaiting payment confirmation.`,
      tag: 'order',
    });
    await this.audit.record({
      actorId: identity.userId ?? null,
      action: 'order.created',
      entityType: 'Order',
      entityId: created.order.id,
      metadata: { orderNumber, totalMinor: totals.totalMinor, currency: summary.context.currency, itemCount: summary.lines.length },
    });

    const fresh = await this.prisma.order.findUniqueOrThrow({ where: { id: created.order.id }, include: orderInclude });
    const detail = this.toDetail(fresh);
    return {
      order: detail,
      payment: paymentDTO,
      nextAction: paymentDTO.authorizationUrl
        ? { type: adapter.key === 'MOCK' ? 'CONFIRM_MOCK' : 'REDIRECT', url: paymentDTO.authorizationUrl }
        : { type: 'NONE' },
    };
  }

  private async buildCheckoutResponse(order: OrderWithRelations): Promise<CheckoutResponseDTO> {
    const payment = order.payments[0];
    const detail = this.toDetail(order);
    if (!payment) return { order: detail, payment: { id: '', provider: 'MOCK', reference: '', status: 'PENDING', amountMinor: order.totalMinor, currency: order.currency, paidAt: null, authorizationUrl: null }, nextAction: { type: 'NONE' } };
    const paymentDTO = toPaymentDTO(payment);
    if (payment.status === 'PAID') {
      return { order: detail, payment: paymentDTO, nextAction: { type: 'NONE' } };
    }
    // Re-create a checkout session when the provider needs one (e.g. previous attempt failed).
    if (!paymentDTO.authorizationUrl) {
      const refreshed = await this.payments.initiateForOrder(payment, { number: order.number, email: order.email });
      return {
        order: detail,
        payment: refreshed,
        nextAction: refreshed.authorizationUrl ? { type: refreshed.provider === 'MOCK' ? 'CONFIRM_MOCK' : 'REDIRECT', url: refreshed.authorizationUrl } : { type: 'NONE' },
      };
    }
    return {
      order: detail,
      payment: paymentDTO,
      nextAction: { type: payment.provider === 'MOCK' ? 'CONFIRM_MOCK' : 'REDIRECT', url: paymentDTO.authorizationUrl! },
    };
  }

  /** Start a new payment attempt for an unpaid order owned by the actor. */
  async retryPayment(orderNumber: string, actor: { userId?: string | null }): Promise<CheckoutResponseDTO> {
    const order = await this.prisma.order.findUnique({ where: { number: orderNumber }, include: orderInclude });
    if (!order) throw notFound('Order');
    if (actor.userId && order.userId && order.userId !== actor.userId) throw notFound('Order');
    if (order.status !== 'PENDING_PAYMENT') throw badRequest('ORDER_NOT_PAYABLE', 'This order is not awaiting payment.');
    if (!actor.userId && !order.idempotencyKey) {
      throw forbidden('Sign in to retry payment for this order.');
    }

    const adapter = this.payments.adapter();
    const payment = await this.prisma.payment.create({
      data: {
        orderId: order.id,
        provider: adapter.key,
        reference: this.payments.newReference(order.number),
        status: 'PENDING',
        amountMinor: order.totalMinor,
        currency: order.currency,
      },
    });
    const dto = await this.payments.initiateForOrder(payment, { number: order.number, email: order.email });
    const fresh = await this.prisma.order.findUniqueOrThrow({ where: { id: order.id }, include: orderInclude });
    return {
      order: this.toDetail(fresh),
      payment: dto,
      nextAction: dto.authorizationUrl ? { type: dto.provider === 'MOCK' ? 'CONFIRM_MOCK' : 'REDIRECT', url: dto.authorizationUrl } : { type: 'NONE' },
    };
  }

  /* ------------------------------- reads ---------------------------------- */

  async listForUser(userId: string): Promise<OrderSummaryDTO[]> {
    const orders = await this.prisma.order.findMany({
      where: { userId },
      include: { items: { select: { quantity: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return orders.map((order) => this.toSummary(order));
  }

  async listForBusiness(businessId: string): Promise<OrderSummaryDTO[]> {
    const orders = await this.prisma.order.findMany({
      where: { businessId },
      include: { items: { select: { quantity: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return orders.map((order) => this.toSummary(order));
  }

  async getByNumber(orderNumber: string, actor: { userId?: string | null; role?: string | null }): Promise<OrderDetailDTO> {
    const order = await this.prisma.order.findUnique({ where: { number: orderNumber }, include: orderInclude });
    if (!order) throw notFound('Order');

    const isOwner = Boolean(actor.userId && order.userId === actor.userId);
    const isStaff = actor.role === 'ADMIN' || actor.role === 'SUPER_ADMIN' || actor.role === 'SUPPORT';
    let isBusinessMember = false;
    if (actor.userId && order.businessId) {
      const membership = await this.prisma.businessMember.findUnique({
        where: { businessId_userId: { businessId: order.businessId, userId: actor.userId } },
      });
      isBusinessMember = Boolean(membership);
    }
    if (!isOwner && !isStaff && !isBusinessMember) throw notFound('Order');
    return this.toDetail(order);
  }

  async getByIdForStaff(orderId: string): Promise<OrderDetailDTO> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: orderInclude });
    if (!order) throw notFound('Order');
    return this.toDetail(order);
  }

  /* ------------------------------ lifecycle ------------------------------- */

  async cancelByCustomer(orderNumber: string, userId: string): Promise<OrderDetailDTO> {
    const order = await this.prisma.order.findUnique({ where: { number: orderNumber }, include: orderInclude });
    if (!order) throw notFound('Order');
    if (order.userId !== userId) throw notFound('Order');
    if (order.status !== 'PENDING_PAYMENT') {
      throw badRequest('ORDER_NOT_CANCELLABLE', 'Only orders awaiting payment can be cancelled online. Contact support for help with a paid order.');
    }
    return this.transitionOrder(order.id, 'CANCELLED', { actorId: userId, actorRole: 'CUSTOMER', note: 'Cancelled by customer', restock: true });
  }

  async deleteDraftPayment(orderNumber: string): Promise<void> {
    const order = await this.prisma.order.findUnique({ where: { number: orderNumber }, include: { payments: true } });
    if (!order) return;
    if (order.status === 'PENDING_PAYMENT' && order.payments.length === 0) {
      await this.prisma.order.delete({ where: { id: order.id } });
    }
  }

  /**
   * Shared status transition used by both customer cancellation and admin
   * order management. `restock` returns reserved availability for lines that
   * were previously reserved under TRACK_RESERVATIONS.
   */
  async transitionOrder(
    orderId: string,
    status: Order['status'],
    options: { actorId?: string | null; actorRole?: string | null; note?: string | null; restock?: boolean } = {},
  ): Promise<OrderDetailDTO> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { items: true, payments: true } });
    if (!order) throw notFound('Order');
    if (order.status === status) return this.getByIdForStaff(orderId);

    const restock = options.restock ?? (status === 'CANCELLED' || status === 'REFUNDED');
    await this.prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: orderId },
        data: {
          status,
          ...(status === 'CANCELLED' ? { cancelledAt: new Date() } : {}),
        },
      });
      await tx.orderStatusEvent.create({ data: { orderId, status, note: options.note ?? null, actorId: options.actorId ?? null } });

      if (restock) {
        for (const item of order.items) {
          if (!item.variantId) continue;
          const snapshot = (item.availabilitySnapshot ?? {}) as { policy?: string; backordered?: boolean };
          const policy = snapshot.policy ?? 'TRACK_RESERVATIONS';
          const row = await tx.availability.findUnique({ where: { variantId: item.variantId } });
          if (!row || policy === 'SUPPLIER_CONFIRMATION') continue;
          const reserved = Math.max(0, row.sellableQuantity);
          const returned = policy === 'ALLOW_BACKORDER' ? Math.min(item.quantity, Math.max(0, 99 - reserved)) : item.quantity;
          const next = reserved + returned;
          await tx.availability.update({
            where: { variantId: item.variantId },
            data: {
              sellableQuantity: next,
              state: next > row.lowStockThreshold ? 'IN_STOCK' : next > 0 ? 'LOW_STOCK' : 'OUT_OF_STOCK',
            },
          });
        }
      }

      if (status === 'DELIVERED' || status === 'SHIPPED') {
        const shipmentStatus = status === 'SHIPPED' ? 'IN_TRANSIT' : 'DELIVERED';
        const existing = await tx.shipment.findFirst({ where: { orderId } });
        if (existing) {
          await tx.shipment.update({
            where: { id: existing.id },
            data: { status: shipmentStatus, ...(status === 'SHIPPED' && !existing.shippedAt ? { shippedAt: new Date() } : {}), ...(status === 'DELIVERED' ? { deliveredAt: new Date() } : {}) },
          });
        } else {
          await tx.shipment.create({
            data: { orderId, status: shipmentStatus, ...(status === 'SHIPPED' ? { shippedAt: new Date() } : { deliveredAt: new Date() }) },
          });
        }
      }
    }, { timeout: 20_000 });

    await this.audit.record({
      actorId: options.actorId ?? null,
      actorRole: options.actorRole ?? null,
      action: 'order.status_changed',
      entityType: 'Order',
      entityId: orderId,
      metadata: { from: order.status, to: status, note: options.note ?? null, orderNumber: order.number },
    });

    await this.notifications.sendEmail({
      to: order.email,
      subject: `Your VibeStore order ${order.number} is now ${status.replace(/_/g, ' ').toLowerCase()}`,
      text: `Order ${order.number} status update: ${status}.`,
      tag: 'order',
    });

    return this.getByIdForStaff(orderId);
  }
}
