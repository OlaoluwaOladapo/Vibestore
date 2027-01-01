import { Injectable } from '@nestjs/common';
import { Prisma } from '@vibestore/db';
import type {
  AdminDashboardDTO,
  AdminProductInput,
  AdminVariantInput,
  OrderDetailDTO,
  OrderSummaryDTO,
} from '@vibestore/shared';
import { badRequest, conflict, notFound } from '../../common/errors';
import { slugify, withSlugSuffix } from '../../common/slug';
import { AuditService } from '../../core/audit.service';
import { PrismaService } from '../../core/prisma.service';
import { SettingsService, type StoreSettings } from '../../core/settings.service';
import { BusinessService } from '../business/business.service';
import { OrdersService } from '../orders/orders.service';

export interface AdminVariantView {
  id: string;
  sku: string;
  name: string;
  options: Record<string, string>;
  priceMinor: number;
  compareAtMinor: number | null;
  businessPriceMinor: number | null;
  businessMinQuantity: number | null;
  availabilityState: string;
  sellableQuantity: number;
  policy: string;
  leadTimeDays: number | null;
  isActive: boolean;
}

export interface AdminProductView {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  description: string;
  status: string;
  badge: string | null;
  deliveryNote: string | null;
  highlights: string[];
  attributes: Record<string, string>;
  media: { url: string; alt: string }[];
  featured: boolean;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  imageUrl: string | null;
  collectionIds: string[];
  totalQuantity: number;
  variants: AdminVariantView[];
  updatedAt: string;
}

export interface AdminOrderRow extends OrderSummaryDTO {
  customerEmail: string;
  customerName: string | null;
  businessName: string | null;
}

const adminProductInclude = {
  category: true,
  media: { orderBy: { position: 'asc' as const } },
  collections: true,
  variants: {
    orderBy: { position: 'asc' as const },
    include: {
      prices: { include: { priceList: true } },
      availability: true,
    },
  },
} satisfies Prisma.ProductInclude;

type AdminProductRow = Prisma.ProductGetPayload<{ include: typeof adminProductInclude }>;

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly orders: OrdersService,
    private readonly business: BusinessService,
    private readonly audit: AuditService,
  ) {}

  /* ------------------------------ dashboard ------------------------------- */

  async dashboard(): Promise<AdminDashboardDTO> {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const seriesStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 13));

    const [paidOrders, statusGroups, totalCustomers, newCustomers, businessCount, pendingBusinesses, activeProducts, draftProducts, lowStock, outOfStock, recentOrders, topItems] =
      await Promise.all([
        this.prisma.order.findMany({
          where: { paymentStatus: 'PAID' },
          select: { totalMinor: true, currency: true, paidAt: true, createdAt: true, items: { select: { productId: true, productName: true, quantity: true, lineTotalMinor: true } } },
        }),
        this.prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
        this.prisma.user.count(),
        this.prisma.user.count({ where: { createdAt: { gte: monthStart } } }),
        this.prisma.business.count(),
        this.prisma.business.count({ where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } } }),
        this.prisma.product.count({ where: { status: 'ACTIVE' } }),
        this.prisma.product.count({ where: { status: 'DRAFT' } }),
        this.prisma.availability.count({ where: { state: 'LOW_STOCK', variant: { isActive: true } } }),
        this.prisma.availability.count({ where: { state: 'OUT_OF_STOCK', variant: { isActive: true } } }),
        this.prisma.order.findMany({
          orderBy: { createdAt: 'desc' },
          take: 8,
          include: { items: { select: { quantity: true } }, user: { select: { email: true, firstName: true, lastName: true } }, business: { select: { name: true } } },
        }),
        this.prisma.orderItem.groupBy({
          by: ['productId', 'productName'],
          where: { order: { paymentStatus: 'PAID' } },
          _sum: { quantity: true, lineTotalMinor: true },
          orderBy: { _sum: { lineTotalMinor: 'desc' } },
          take: 5,
        }),
      ]);

    const revenueTotal = paidOrders.reduce((sum, order) => sum + order.totalMinor, 0);
    const currency = paidOrders[0]?.currency ?? 'NGN';

    const seriesMap = new Map<string, number>();
    for (let i = 0; i < 14; i += 1) {
      const day = new Date(seriesStart.getTime() + i * 24 * 60 * 60 * 1000);
      seriesMap.set(day.toISOString().slice(0, 10), 0);
    }
    for (const order of paidOrders) {
      const day = (order.paidAt ?? order.createdAt).toISOString().slice(0, 10);
      if (seriesMap.has(day)) seriesMap.set(day, (seriesMap.get(day) ?? 0) + order.totalMinor);
    }

    const topMap = new Map<string, { productId: string; name: string; quantity: number; revenueMinor: number }>();
    for (const item of topItems) {
      const id = item.productId ?? item.productName;
      const existing = topMap.get(id) ?? { productId: item.productId ?? '', name: item.productName, quantity: 0, revenueMinor: 0 };
      existing.quantity += item._sum.quantity ?? 0;
      existing.revenueMinor += item._sum.lineTotalMinor ?? 0;
      topMap.set(id, existing);
    }

    return {
      revenue: {
        totalMinor: revenueTotal,
        currency,
        orderCount: paidOrders.length,
        averageOrderMinor: paidOrders.length > 0 ? Math.round(revenueTotal / paidOrders.length) : 0,
      },
      ordersByStatus: statusGroups
        .map((group) => ({ status: group.status, count: group._count._all }))
        .sort((a, b) => b.count - a.count),
      customers: { total: totalCustomers, newThisMonth: newCustomers, businesses: businessCount, pendingBusinesses },
      catalogue: { activeProducts, draftProducts, lowStockVariants: lowStock, outOfStockVariants: outOfStock },
      recentOrders: recentOrders.map((order) => ({
        id: order.id,
        number: order.number,
        status: order.status,
        paymentStatus: order.paymentStatus,
        currency: order.currency,
        totalMinor: order.totalMinor,
        itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
        placedAt: order.placedAt.toISOString(),
        createdAt: order.createdAt.toISOString(),
        customerEmail: order.user?.email ?? order.email,
        customerName: order.user ? `${order.user.firstName} ${order.user.lastName}` : null,
        businessName: order.business?.name ?? null,
      })),
      revenueSeries: Array.from(seriesMap.entries()).map(([date, amountMinor]) => ({ date, amountMinor })),
      topProducts: Array.from(topMap.values())
        .sort((a, b) => b.revenueMinor - a.revenueMinor)
        .slice(0, 5),
    };
  }

  /* ------------------------------- products ------------------------------- */

  private toAdminProduct(row: AdminProductRow): AdminProductView {
    const retailList = row.variants[0]?.prices.find((p) => p.priceList.kind === 'RETAIL' && p.minQuantity === 1);
    void retailList;
    const variants: AdminVariantView[] = row.variants.map((variant) => {
      const retail = variant.prices.find((p) => p.priceList.kind === 'RETAIL' && p.minQuantity === 1) ?? variant.prices.find((p) => p.priceList.kind === 'RETAIL');
      const businessRows = variant.prices.filter((p) => p.priceList.kind === 'BUSINESS').sort((a, b) => a.minQuantity - b.minQuantity);
      const baseBusiness = businessRows.find((p) => p.minQuantity === 1) ?? businessRows[0] ?? null;
      const breakRow = businessRows.length > 1 ? businessRows[businessRows.length - 1]! : null;
      return {
        id: variant.id,
        sku: variant.sku,
        name: variant.name,
        options: (variant.options ?? {}) as Record<string, string>,
        priceMinor: retail?.amountMinor ?? 0,
        compareAtMinor: retail?.compareAtMinor ?? null,
        businessPriceMinor: baseBusiness?.amountMinor ?? null,
        businessMinQuantity: breakRow?.minQuantity ?? null,
        availabilityState: variant.availability?.state ?? 'OUT_OF_STOCK',
        sellableQuantity: variant.availability?.sellableQuantity ?? 0,
        policy: variant.availability?.policy ?? 'TRACK_RESERVATIONS',
        leadTimeDays: variant.availability?.leadTimeDays ?? null,
        isActive: variant.isActive,
      };
    });
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      tagline: row.tagline,
      description: row.description,
      status: row.status,
      badge: row.badge,
      featured: row.featured,
      deliveryNote: row.deliveryNote,
      highlights: Array.isArray(row.highlights) ? (row.highlights as string[]) : [],
      attributes: (row.attributes ?? {}) as Record<string, string>,
      media: row.media.map((item) => ({ url: item.url, alt: item.alt })),
      categoryId: row.categoryId,
      categoryName: row.category.name,
      categorySlug: row.category.slug,
      imageUrl: row.media[0]?.url ?? null,
      collectionIds: row.collections.map((cp) => cp.collectionId),
      totalQuantity: variants.filter((variant) => variant.isActive).reduce((sum, variant) => sum + variant.sellableQuantity, 0),
      variants,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async listProducts(): Promise<AdminProductView[]> {
    const rows = await this.prisma.product.findMany({ include: adminProductInclude, orderBy: [{ status: 'asc' }, { position: 'asc' }, { name: 'asc' }] });
    return rows.map((row) => this.toAdminProduct(row));
  }

  async getProduct(id: string): Promise<AdminProductView> {
    const row = await this.prisma.product.findUnique({ where: { id }, include: adminProductInclude });
    if (!row) throw notFound('Product');
    return this.toAdminProduct(row);
  }

  private async activePriceLists() {
    const lists = await this.prisma.priceList.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } });
    const retail = lists.find((list) => list.kind === 'RETAIL') ?? null;
    const business = lists.find((list) => list.kind === 'BUSINESS') ?? null;
    return { retail, business };
  }

  private async writeVariant(
    tx: Prisma.TransactionClient,
    variantId: string,
    input: AdminVariantInput,
    retailListId: string,
    businessListId: string | null,
  ): Promise<void> {
    // Retail price (base row at minQuantity = 1).
    await tx.price.upsert({
      where: { variantId_priceListId_minQuantity: { variantId, priceListId: retailListId, minQuantity: 1 } },
      create: { variantId, priceListId: retailListId, minQuantity: 1, amountMinor: input.priceMinor, compareAtMinor: input.compareAtMinor ?? null },
      update: { amountMinor: input.priceMinor, compareAtMinor: input.compareAtMinor ?? null },
    });

    if (businessListId) {
      const businessRows = await tx.price.findMany({ where: { variantId, priceListId: businessListId }, orderBy: { minQuantity: 'asc' } });
      const base = businessRows.find((row) => row.minQuantity === 1) ?? null;
      const breakRow = businessRows.find((row) => row.minQuantity > 1) ?? null;

      if (input.businessPriceMinor !== null && input.businessPriceMinor !== undefined) {
        if (base) await tx.price.update({ where: { id: base.id }, data: { amountMinor: input.businessPriceMinor } });
        else await tx.price.create({ data: { variantId, priceListId: businessListId, minQuantity: 1, amountMinor: input.businessPriceMinor } });
      }
      const breakQty = input.businessMinQuantity && input.businessMinQuantity > 1 ? input.businessMinQuantity : null;
      if (breakQty && input.businessPriceMinor !== null && input.businessPriceMinor !== undefined) {
        if (breakRow) {
          await tx.price.update({ where: { id: breakRow.id }, data: { minQuantity: breakQty, amountMinor: input.businessPriceMinor } });
        } else {
          await tx.price.create({ data: { variantId, priceListId: businessListId, minQuantity: breakQty, amountMinor: input.businessPriceMinor } });
        }
      } else if (breakRow) {
        await tx.price.delete({ where: { id: breakRow.id } });
      }
      if (base && breakRow && breakRow.minQuantity <= 1) {
        await tx.price.delete({ where: { id: breakRow.id } });
      }
    }

    await tx.availability.upsert({
      where: { variantId },
      create: {
        variantId,
        state: input.availabilityState,
        sellableQuantity: input.sellableQuantity,
        policy: input.policy,
        leadTimeDays: input.leadTimeDays ?? null,
      },
      update: {
        state: input.availabilityState,
        sellableQuantity: input.sellableQuantity,
        policy: input.policy,
        leadTimeDays: input.leadTimeDays ?? null,
      },
    });
  }

  async createProduct(input: AdminProductInput, actor: { id: string; role: string }): Promise<AdminProductView> {
    const category = await this.prisma.category.findUnique({ where: { id: input.categoryId } });
    if (!category) throw badRequest('INVALID_CATEGORY', 'Choose a valid category.');
    const skus = input.variants.map((variant) => variant.sku);
    if (new Set(skus).size !== skus.length) throw badRequest('DUPLICATE_SKU', 'Each variant needs a unique SKU.');
    const existingSku = await this.prisma.variant.findFirst({ where: { sku: { in: skus } } });
    if (existingSku) throw conflict('SKU_IN_USE', `SKU ${existingSku.sku} is already in use.`);

    let slug = input.slug ?? slugify(input.name);
    if (await this.prisma.product.findUnique({ where: { slug } })) {
      if (input.slug) throw conflict('SLUG_IN_USE', 'That URL slug is already in use.');
      slug = withSlugSuffix(slug);
    }

    const { retail, business } = await this.activePriceLists();
    if (!retail) throw conflict('NO_RETAIL_PRICE_LIST', 'No active retail price list is configured.');

    const productId = await this.prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          name: input.name,
          slug,
          tagline: input.tagline ?? null,
          description: input.description,
          highlights: input.highlights,
          attributes: (input.attributes ?? {}) as Prisma.InputJsonValue,
          categoryId: category.id,
          status: input.status,
          badge: input.badge ?? null,
          deliveryNote: input.deliveryNote ?? null,
          media: { create: input.media.map((media, index) => ({ url: media.url, alt: media.alt, position: index })) },
          collections: { create: input.collectionIds.map((collectionId) => ({ collectionId })) },
        },
      });

      for (const [index, variantInput] of input.variants.entries()) {
        const variant = await tx.variant.create({
          data: {
            productId: created.id,
            sku: variantInput.sku,
            name: variantInput.name,
            options: (variantInput.options ?? {}) as Prisma.InputJsonValue,
            position: index,
          },
        });
        await this.writeVariant(tx, variant.id, variantInput, retail.id, business?.id ?? null);
      }
      return created.id;
    });

    await this.audit.record({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'catalogue.product_created',
      entityType: 'Product',
      entityId: productId,
      metadata: { name: input.name, slug, status: input.status },
    });
    return this.getProduct(productId);
  }

  async updateProduct(id: string, input: AdminProductInput, actor: { id: string; role: string }): Promise<AdminProductView> {
    const existing = await this.prisma.product.findUnique({ where: { id }, include: { variants: true } });
    if (!existing) throw notFound('Product');
    const category = await this.prisma.category.findUnique({ where: { id: input.categoryId } });
    if (!category) throw badRequest('INVALID_CATEGORY', 'Choose a valid category.');

    const skus = input.variants.map((variant) => variant.sku);
    if (new Set(skus).size !== skus.length) throw badRequest('DUPLICATE_SKU', 'Each variant needs a unique SKU.');
    const conflictSku = await this.prisma.variant.findFirst({ where: { sku: { in: skus }, productId: { not: id } } });
    if (conflictSku) throw conflict('SKU_IN_USE', `SKU ${conflictSku.sku} is already in use on another product.`);

    let slug = input.slug ?? existing.slug;
    if (slug !== existing.slug) {
      const taken = await this.prisma.product.findUnique({ where: { slug } });
      if (taken) throw conflict('SLUG_IN_USE', 'That URL slug is already in use.');
    }

    const { retail, business } = await this.activePriceLists();
    if (!retail) throw conflict('NO_RETAIL_PRICE_LIST', 'No active retail price list is configured.');

    await this.prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id },
        data: {
          name: input.name,
          slug,
          tagline: input.tagline ?? null,
          description: input.description,
          highlights: input.highlights,
          attributes: (input.attributes ?? {}) as Prisma.InputJsonValue,
          categoryId: category.id,
          status: input.status,
          badge: input.badge ?? null,
          deliveryNote: input.deliveryNote ?? null,
        },
      });

      // Media: replace the set.
      await tx.productMedia.deleteMany({ where: { productId: id } });
      if (input.media.length > 0) {
        await tx.productMedia.createMany({ data: input.media.map((media, index) => ({ productId: id, url: media.url, alt: media.alt, position: index })) });
      }

      // Collections: sync membership.
      await tx.collectionProduct.deleteMany({ where: { productId: id } });
      if (input.collectionIds.length > 0) {
        await tx.collectionProduct.createMany({ data: input.collectionIds.map((collectionId) => ({ collectionId, productId: id })) });
      }

      const existingIds = new Set(existing.variants.map((variant) => variant.id));
      const keptIds = new Set<string>();
      for (const [index, variantInput] of input.variants.entries()) {
        if (variantInput.id && existingIds.has(variantInput.id)) {
          keptIds.add(variantInput.id);
          await tx.variant.update({
            where: { id: variantInput.id },
            data: {
              sku: variantInput.sku,
              name: variantInput.name,
              options: (variantInput.options ?? {}) as Prisma.InputJsonValue,
              position: index,
              isActive: true,
            },
          });
          await this.writeVariant(tx, variantInput.id, variantInput, retail.id, business?.id ?? null);
        } else {
          const variant = await tx.variant.create({
            data: {
              productId: id,
              sku: variantInput.sku,
              name: variantInput.name,
              options: (variantInput.options ?? {}) as Prisma.InputJsonValue,
              position: index,
            },
          });
          keptIds.add(variant.id);
          await this.writeVariant(tx, variant.id, variantInput, retail.id, business?.id ?? null);
        }
      }
      // Variants removed from the edit form are deactivated, never deleted, so
      // historical order lines keep their references.
      const toDeactivate = [...existingIds].filter((variantId) => !keptIds.has(variantId));
      if (toDeactivate.length > 0) {
        await tx.variant.updateMany({ where: { id: { in: toDeactivate } }, data: { isActive: false } });
      }
    });

    await this.audit.record({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'catalogue.product_updated',
      entityType: 'Product',
      entityId: id,
      metadata: { name: input.name, status: input.status },
    });
    return this.getProduct(id);
  }

  async archiveProduct(id: string, actor: { id: string; role: string }): Promise<AdminProductView> {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) throw notFound('Product');
    await this.prisma.product.update({ where: { id }, data: { status: 'ARCHIVED', featured: false } });
    await this.audit.record({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'catalogue.product_archived',
      entityType: 'Product',
      entityId: id,
      metadata: { name: existing.name },
    });
    return this.getProduct(id);
  }

  async listCategoriesAdmin() {
    const rows = await this.prisma.category.findMany({ orderBy: { position: 'asc' }, include: { _count: { select: { products: true } } } });
    return rows.map((row) => ({ id: row.id, slug: row.slug, name: row.name, isActive: row.isActive, productCount: row._count.products }));
  }

  async listCollectionsAdmin() {
    const rows = await this.prisma.collection.findMany({ orderBy: { position: 'asc' } });
    return rows.map((row) => ({ id: row.id, slug: row.slug, title: row.title }));
  }

  /* -------------------------------- pricing ------------------------------- */

  async priceLists() {
    const lists = await this.prisma.priceList.findMany({
      orderBy: { code: 'asc' },
      include: {
        prices: {
          orderBy: [{ minQuantity: 'asc' }],
          include: { variant: { include: { product: { select: { name: true, slug: true } } } } },
        },
      },
    });
    return lists.map((list) => ({
      id: list.id,
      code: list.code,
      name: list.name,
      kind: list.kind,
      currency: list.currency,
      isActive: list.isActive,
      isDefault: list.isDefault,
      prices: list.prices.map((price) => ({
        id: price.id,
        variantId: price.variantId,
        sku: price.variant.sku,
        productName: price.variant.product.name,
        productSlug: price.variant.product.slug,
        variantName: price.variant.name,
        minQuantity: price.minQuantity,
        amountMinor: price.amountMinor,
        compareAtMinor: price.compareAtMinor,
      })),
    }));
  }

  async upsertPrices(input: { priceListId: string; prices: { variantId: string; minQuantity: number; amountMinor: number }[] }, actor: { id: string; role: string }) {
    const list = await this.prisma.priceList.findUnique({ where: { id: input.priceListId } });
    if (!list) throw notFound('Price list');
    await this.prisma.$transaction(
      input.prices.map((price) =>
        this.prisma.price.upsert({
          where: { variantId_priceListId_minQuantity: { variantId: price.variantId, priceListId: list.id, minQuantity: price.minQuantity } },
          create: { variantId: price.variantId, priceListId: list.id, minQuantity: price.minQuantity, amountMinor: price.amountMinor },
          update: { amountMinor: price.amountMinor },
        }),
      ),
    );
    await this.audit.record({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'pricing.updated',
      entityType: 'PriceList',
      entityId: list.id,
      metadata: { code: list.code, rows: input.prices.length },
    });
    return { updated: input.prices.length };
  }

  /* ------------------------------ availability ---------------------------- */

  async updateAvailability(
    variantId: string,
    input: { state: 'IN_STOCK' | 'LOW_STOCK' | 'BACKORDER' | 'PREORDER' | 'OUT_OF_STOCK' | 'DISCONTINUED'; sellableQuantity: number; policy: 'TRACK_RESERVATIONS' | 'ALLOW_BACKORDER' | 'SUPPLIER_CONFIRMATION'; leadTimeDays?: number | null },
    actor: { id: string; role: string },
  ) {
    const variant = await this.prisma.variant.findUnique({ where: { id: variantId }, include: { product: { select: { name: true } } } });
    if (!variant) throw notFound('Variant');
    const saved = await this.prisma.availability.upsert({
      where: { variantId },
      create: { variantId, state: input.state, sellableQuantity: input.sellableQuantity, policy: input.policy, leadTimeDays: input.leadTimeDays ?? null },
      update: { state: input.state, sellableQuantity: input.sellableQuantity, policy: input.policy, leadTimeDays: input.leadTimeDays ?? null },
    });
    await this.audit.record({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'availability.updated',
      entityType: 'Variant',
      entityId: variantId,
      metadata: { sku: variant.sku, product: variant.product.name, state: saved.state, quantity: saved.sellableQuantity, policy: saved.policy },
    });
    return { variantId, state: saved.state, sellableQuantity: saved.sellableQuantity, policy: saved.policy, leadTimeDays: saved.leadTimeDays };
  }

  /* -------------------------------- orders -------------------------------- */

  async listOrders(query: { status?: string; q?: string; page: number; pageSize: number }) {
    const where: Prisma.OrderWhereInput = {};
    if (query.status) where.status = query.status as never;
    if (query.q) {
      const q = query.q.trim();
      where.OR = [
        { number: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { user: { is: { OR: [{ firstName: { contains: q, mode: 'insensitive' } }, { lastName: { contains: q, mode: 'insensitive' } }] } } },
      ];
    }
    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: {
          items: { select: { quantity: true } },
          user: { select: { email: true, firstName: true, lastName: true } },
          business: { select: { name: true } },
        },
      }),
      this.prisma.order.count({ where }),
    ]);
    const items: AdminOrderRow[] = rows.map((order) => ({
      id: order.id,
      number: order.number,
      status: order.status,
      paymentStatus: order.paymentStatus,
      currency: order.currency,
      totalMinor: order.totalMinor,
      itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
      placedAt: order.placedAt.toISOString(),
      createdAt: order.createdAt.toISOString(),
      customerEmail: order.user?.email ?? order.email,
      customerName: order.user ? `${order.user.firstName} ${order.user.lastName}` : null,
      businessName: order.business?.name ?? null,
    }));
    return { items, total, page: query.page, pageSize: query.pageSize, totalPages: Math.max(1, Math.ceil(total / query.pageSize)) };
  }

  /** Read-only order detail for staff. */
  async updateOrderStatusRead(orderId: string): Promise<OrderDetailDTO> {
    return this.orders.getByIdForStaff(orderId);
  }

  /* ------------------------------ businesses ------------------------------ */

  async listBusinesses() {
    return this.business.listForAdmin();
  }

  async reviewBusiness(businessId: string, input: { decision: 'APPROVE' | 'REJECT' | 'SUSPEND'; tier?: string; reviewNote?: string }, actor: { id: string; role: string }) {
    return this.business.review(businessId, input, actor);
  }

  async updateOrderStatus(
    orderId: string,
    status: OrderDetailDTO['status'],
    note: string | null | undefined,
    actor: { id: string; role: string },
  ): Promise<OrderDetailDTO> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw notFound('Order');
    if (order.status === status) return this.orders.getByIdForStaff(orderId);
    if (order.status === 'CANCELLED' && status !== 'REFUNDED') {
      throw conflict('INVALID_TRANSITION', 'A cancelled order cannot be moved to another status.');
    }
    if ((status === 'SHIPPED' || status === 'DELIVERED') && order.paymentStatus !== 'PAID') {
      throw conflict('PAYMENT_REQUIRED', 'Only paid orders can be marked as shipped or delivered.');
    }
    if (status === 'REFUNDED' && order.paymentStatus !== 'PAID') {
      throw conflict('PAYMENT_REQUIRED', 'Only paid orders can be refunded.');
    }
    return this.orders.transitionOrder(orderId, status, {
      actorId: actor.id,
      actorRole: actor.role,
      note: note ?? `Status changed to ${status} by ${actor.role.toLowerCase()}`,
      restock: status === 'CANCELLED' || status === 'REFUNDED',
    });
  }

  /* ------------------------------- customers ------------------------------ */

  async listCustomers(query: { q?: string; page: number; pageSize: number }) {
    const where: Prisma.UserWhereInput = {};
    if (query.q) {
      const q = query.q.trim();
      where.OR = [
        { email: { contains: q, mode: 'insensitive' } },
        { firstName: { contains: q, mode: 'insensitive' } },
        { lastName: { contains: q, mode: 'insensitive' } },
      ];
    }
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: { orders: { where: { paymentStatus: 'PAID' }, select: { totalMinor: true, currency: true } }, businessMembers: { include: { business: { select: { name: true, status: true } } } } },
      }),
      this.prisma.user.count({ where }),
    ]);
    return {
      items: rows.map((user) => ({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        role: user.role,
        status: user.status,
        emailVerified: Boolean(user.emailVerifiedAt),
        createdAt: user.createdAt.toISOString(),
        lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
        orderCount: user.orders.length,
        totalSpentMinor: user.orders.reduce((sum, order) => sum + order.totalMinor, 0),
        currency: user.orders[0]?.currency ?? 'NGN',
        businessName: user.businessMembers[0]?.business.name ?? null,
        businessStatus: user.businessMembers[0]?.business.status ?? null,
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async setCustomerStatus(userId: string, status: 'ACTIVE' | 'SUSPENDED', actor: { id: string; role: string }) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw notFound('Customer');
    if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') throw badRequest('PROTECTED_ACCOUNT', 'Staff accounts cannot be suspended here.');
    await this.prisma.user.update({ where: { id: userId }, data: { status } });
    if (status === 'SUSPENDED') {
      await this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    }
    await this.audit.record({ actorId: actor.id, actorRole: actor.role, action: `customer.${status.toLowerCase()}`, entityType: 'User', entityId: userId });
    return { id: userId, status };
  }

  /* --------------------------------- audit -------------------------------- */

  async auditLog(query: { action?: string; page: number; pageSize: number }) {
    const where: Prisma.AuditEventWhereInput = query.action ? { action: { contains: query.action } } : {};
    const [rows, total] = await Promise.all([
      this.prisma.auditEvent.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
      this.prisma.auditEvent.count({ where }),
    ]);
    return {
      items: rows.map((row) => ({
        id: row.id,
        actorId: row.actorId,
        actorRole: row.actorRole,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        metadata: row.metadata,
        ip: row.ip,
        createdAt: row.createdAt.toISOString(),
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  /* ------------------------------- settings ------------------------------- */

  async getSettings(): Promise<StoreSettings> {
    return this.settings.get();
  }

  async updateSettings(input: Partial<StoreSettings>, actor: { id: string; role: string }): Promise<StoreSettings> {
    const saved = await this.settings.update(input, actor.id);
    await this.audit.record({ actorId: actor.id, actorRole: actor.role, action: 'settings.updated', entityType: 'StoreSetting', metadata: input as Record<string, unknown> });
    return saved;
  }

  async promotions() {
    const rows = await this.prisma.promotion.findMany({ orderBy: { createdAt: 'desc' } });
    return rows.map((row) => ({
      id: row.id,
      code: row.code,
      description: row.description,
      type: row.type,
      value: row.value,
      minSubtotalMinor: row.minSubtotalMinor,
      maxDiscountMinor: row.maxDiscountMinor,
      usageLimit: row.usageLimit,
      usedCount: row.usedCount,
      isActive: row.isActive,
      startsAt: row.startsAt?.toISOString() ?? null,
      endsAt: row.endsAt?.toISOString() ?? null,
    }));
  }

  async deliveryOptions() {
    const rows = await this.prisma.deliveryOption.findMany({ orderBy: { position: 'asc' } });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      feeMinor: row.feeMinor,
      freeOverMinor: row.freeOverMinor,
      etaMinDays: row.etaMinDays,
      etaMaxDays: row.etaMaxDays,
      isActive: row.isActive,
    }));
  }
}
