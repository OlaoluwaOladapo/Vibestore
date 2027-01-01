import { Injectable } from '@nestjs/common';
import type { Prisma } from '@vibestore/db';
import type {
  AvailabilityDTO,
  CategoryDTO,
  CollectionDTO,
  PriceDTO,
  ProductCardDTO,
  ProductDetailDTO,
  ProductListResponse,
  ProductQueryInput,
  Paginated,
  VariantDTO,
} from '@vibestore/shared';
import { PrismaService } from '../../core/prisma.service';
import { notFound } from '../../common/errors';
import { AvailabilityService } from '../pricing/availability.service';
import { PricingService, type PriceContext } from '../pricing/pricing.service';

export const productInclude = {
  category: true,
  media: { orderBy: { position: 'asc' } },
  collections: { include: { collection: true } },
  variants: {
    where: { isActive: true },
    orderBy: { position: 'asc' as const },
    include: { prices: true, availability: true },
  },
} satisfies Prisma.ProductInclude;

export type ProductWithRelations = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

/** Tokenise free text (used for relevance ranking and grounded AI retrieval). */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9₦\s-]/g, ' ')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 1);
}

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'for', 'with', 'to', 'of', 'in', 'on', 'is', 'are', 'it', 'that', 'this',
  'i', 'im', 'i’m', 'you', 'your', 'my', 'me', 'we', 'need', 'want', 'looking', 'look', 'find', 'show', 'some',
  'something', 'good', 'best', 'please', 'can', 'could', 'would', 'like', 'about', 'under', 'below', 'over',
  'less', 'than', 'between', 'around', 'budget', 'price', 'cheap', 'buy', 'get', 'have', 'has', 'any',
]);

export interface ScoredProduct {
  row: ProductWithRelations;
  score: number;
}

@Injectable()
export class CatalogueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: PricingService,
    private readonly availability: AvailabilityService,
  ) {}

  /* ----------------------------- mapping ---------------------------------- */

  private variantPrice(variant: ProductWithRelations['variants'][number], ctx: PriceContext, quantity = 1): PriceDTO {
    const resolved = this.pricing.resolve(variant.prices, ctx, quantity);
    return {
      amountMinor: resolved.amountMinor,
      compareAtMinor: resolved.compareAtMinor,
      currency: resolved.currency,
      breakApplied: resolved.breakApplied,
      minQuantity: resolved.minQuantity,
    };
  }

  private toCard(row: ProductWithRelations, ctx: PriceContext): ProductCardDTO {
    const variants = row.variants;
    if (variants.length === 0) {
      return {
        id: row.id,
        slug: row.slug,
        name: row.name,
        tagline: row.tagline,
        category: { slug: row.category.slug, name: row.category.name },
        image: row.media[0] ? { url: row.media[0].url, alt: row.media[0].alt, width: row.media[0].width ?? undefined, height: row.media[0].height ?? undefined } : null,
        price: { amountMinor: 0, compareAtMinor: null, currency: ctx.currency },
        availability: this.availability.toDTO(null, 1),
        badge: row.badge,
        variantCount: 0,
        createdAt: row.createdAt.toISOString(),
      };
    }

    const priced = variants.map((variant) => ({
      variant,
      price: this.variantPrice(variant, ctx, 1),
      decision: this.availability.check(variant.availability, 1),
    }));
    const purchasable = priced.filter((entry) => entry.decision.allowed);
    const pool = purchasable.length > 0 ? purchasable : priced;
    const cheapest = pool.reduce((min, entry) => (entry.price.amountMinor < min.price.amountMinor ? entry : min), pool[0]!);

    const firstMedia = row.media[0];
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      tagline: row.tagline,
      category: { slug: row.category.slug, name: row.category.name },
      image: firstMedia ? { url: firstMedia.url, alt: firstMedia.alt, width: firstMedia.width ?? undefined, height: firstMedia.height ?? undefined } : null,
      price: cheapest.price,
      availability: this.availability.toDTO(cheapest.variant.availability, 1),
      badge: row.badge,
      variantCount: variants.length,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private toVariant(variant: ProductWithRelations['variants'][number], ctx: PriceContext): VariantDTO {
    const decision = this.availability.check(variant.availability, 1);
    return {
      id: variant.id,
      sku: variant.sku,
      name: variant.name,
      options: (variant.options ?? {}) as Record<string, string>,
      price: this.variantPrice(variant, ctx, 1),
      availability: this.availability.toDTO(variant.availability, 1),
      label: decision.label,
      maxQuantity: decision.maxQuantity,
    };
  }

  private toDetail(row: ProductWithRelations, ctx: PriceContext): ProductDetailDTO {
    const card = this.toCard(row, ctx);
    return {
      ...card,
      description: row.description,
      highlights: row.highlights,
      attributes: (row.attributes ?? {}) as Record<string, string>,
      media: row.media.map((m) => ({ url: m.url, alt: m.alt, width: m.width ?? undefined, height: m.height ?? undefined })),
      variants: row.variants.map((variant) => this.toVariant(variant, ctx)),
      collections: row.collections.map((cp) => ({ slug: cp.collection.slug, title: cp.collection.title })),
      deliveryNote: row.deliveryNote,
      priceList: { code: ctx.priceListCode, name: ctx.priceListName, kind: ctx.priceListKind },
      variantCount: row.variants.length,
    };
  }

  /* ----------------------------- relevance -------------------------------- */

  private scoreRow(row: ProductWithRelations, tokens: string[]): number {
    if (tokens.length === 0) return 0;
    const name = row.name.toLowerCase();
    const tagline = (row.tagline ?? '').toLowerCase();
    const description = row.description.toLowerCase();
    const badge = (row.badge ?? '').toLowerCase();
    const category = row.category.name.toLowerCase();
    const attributes = JSON.stringify(row.attributes ?? {}).toLowerCase();
    const highlights = row.highlights.join(' ').toLowerCase();
    const variantNames = row.variants.map((v) => v.name.toLowerCase()).join(' ');

    let score = 0;
    for (const token of tokens) {
      if (STOP_WORDS.has(token)) continue;
      if (name.includes(token)) score += 10;
      if (name.startsWith(token)) score += 4;
      if (tagline.includes(token)) score += 5;
      if (category.includes(token)) score += 5;
      if (variantNames.includes(token)) score += 4;
      if (highlights.includes(token)) score += 3;
      if (attributes.includes(token)) score += 2;
      if (description.includes(token)) score += 1.5;
      if (badge.includes(token)) score += 2;
    }
    return score;
  }

  /** Ranked keyword search over active products (returns rows + score). */
  async searchRanked(term: string, limit = 24): Promise<ScoredProduct[]> {
    const tokens = tokenize(term).filter((token) => !STOP_WORDS.has(token));
    const rows = await this.prisma.product.findMany({
      where: { status: 'ACTIVE' },
      include: productInclude,
      orderBy: [{ featured: 'desc' }, { position: 'asc' }],
      take: 500,
    });
    if (tokens.length === 0) return rows.slice(0, limit).map((row) => ({ row, score: 0 }));
    return rows
      .map((row) => ({ row, score: this.scoreRow(row, tokens) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  /* ------------------------------ listing --------------------------------- */

  async listProducts(query: ProductQueryInput, ctx: PriceContext): Promise<ProductListResponse> {
    const rows = await this.prisma.product.findMany({
      where: { status: 'ACTIVE' },
      include: productInclude,
      orderBy: [{ featured: 'desc' }, { position: 'asc' }],
      take: 500,
    });

    const tokens = query.q ? tokenize(query.q).filter((token) => !STOP_WORDS.has(token)) : [];
    const scored = rows.map((row) => ({ row, score: tokens.length > 0 ? this.scoreRow(row, tokens) : 0 }));

    // Category facet over the un-narrowed set (so shoppers can switch category).
    const categoryCounts = new Map<string, { name: string; count: number }>();
    for (const { row } of scored) {
      const entry = categoryCounts.get(row.category.slug) ?? { name: row.category.name, count: 0 };
      entry.count += 1;
      categoryCounts.set(row.category.slug, entry);
    }

    let filtered = scored.filter(({ row, score }) => {
      if (query.category && row.category.slug !== query.category) return false;
      if (query.collection && !row.collections.some((cp) => cp.collection.slug === query.collection)) return false;
      if (query.q && score <= 0) return false;
      return true;
    });

    if (tokens.length > 0) filtered = filtered.sort((a, b) => b.score - a.score);

    let cards = filtered.map(({ row }) => this.toCard(row, ctx)).filter((card) => {
      if (query.minPrice !== undefined && card.price.amountMinor < query.minPrice) return false;
      if (query.maxPrice !== undefined && card.price.amountMinor > query.maxPrice) return false;
      if (query.inStock && !card.availability.purchasable) return false;
      return true;
    });

    switch (query.sort) {
      case 'price_asc':
        cards = [...cards].sort((a, b) => a.price.amountMinor - b.price.amountMinor);
        break;
      case 'price_desc':
        cards = [...cards].sort((a, b) => b.price.amountMinor - a.price.amountMinor);
        break;
      case 'name_asc':
        cards = [...cards].sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'newest':
        cards = [...cards].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        break;
      default:
        break; // 'featured' keeps DB ordering
    }

    const total = cards.length;
    const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
    const page = Math.min(query.page, totalPages);
    const items = cards.slice((page - 1) * query.pageSize, page * query.pageSize);

    return {
      items,
      total,
      page,
      pageSize: query.pageSize,
      totalPages,
      facets: {
        categories: Array.from(categoryCounts.entries()).map(([value, info]) => ({ value, count: info.count })),
      },
    };
  }

  /* ------------------------------ detail ---------------------------------- */

  async getProductBySlug(slug: string, ctx: PriceContext): Promise<ProductDetailDTO> {
    const row = await this.prisma.product.findFirst({ where: { slug, status: 'ACTIVE' }, include: productInclude });
    if (!row) throw notFound('Product');
    return this.toDetail(row, ctx);
  }

  async getRelated(slug: string, ctx: PriceContext, limit = 4): Promise<ProductCardDTO[]> {
    const current = await this.prisma.product.findFirst({
      where: { slug, status: 'ACTIVE' },
      include: { collections: true },
    });
    if (!current) return [];
    const collectionIds = current.collections.map((cp) => cp.collectionId);
    const rows = await this.prisma.product.findMany({
      where: {
        status: 'ACTIVE',
        id: { not: current.id },
        OR: [{ categoryId: current.categoryId }, ...(collectionIds.length > 0 ? [{ collections: { some: { collectionId: { in: collectionIds } } } }] : [])],
      },
      include: productInclude,
      orderBy: [{ featured: 'desc' }, { position: 'asc' }],
      take: limit,
    });
    return rows.map((row) => this.toCard(row, ctx));
  }

  async compare(slugs: string[], ctx: PriceContext): Promise<ProductDetailDTO[]> {
    const unique = Array.from(new Set(slugs)).slice(0, 4);
    if (unique.length === 0) return [];
    const rows = await this.prisma.product.findMany({ where: { slug: { in: unique }, status: 'ACTIVE' }, include: productInclude });
    return unique.map((slug) => rows.find((row) => row.slug === slug)).filter((row): row is ProductWithRelations => Boolean(row)).map((row) => this.toDetail(row, ctx));
  }

  /* ---------------------------- categories -------------------------------- */

  async listCategories(): Promise<CategoryDTO[]> {
    const rows = await this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: { position: 'asc' },
      include: { _count: { select: { products: { where: { status: 'ACTIVE' } } } } },
    });
    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      imageUrl: row.imageUrl,
      productCount: row._count.products,
    }));
  }

  async getCategory(slug: string): Promise<CategoryDTO> {
    const row = await this.prisma.category.findFirst({
      where: { slug, isActive: true },
      include: { _count: { select: { products: { where: { status: 'ACTIVE' } } } } },
    });
    if (!row) throw notFound('Category');
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      imageUrl: row.imageUrl,
      productCount: row._count.products,
    };
  }

  /* ---------------------------- collections ------------------------------- */

  async listCollections(): Promise<CollectionDTO[]> {
    const rows = await this.prisma.collection.findMany({
      orderBy: { position: 'asc' },
      include: { _count: { select: { products: { where: { product: { status: 'ACTIVE' } } } } } },
    });
    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      description: row.description,
      heroImageUrl: row.heroImageUrl,
      productCount: row._count.products,
    }));
  }

  async getCollection(slug: string): Promise<CollectionDTO> {
    const row = await this.prisma.collection.findUnique({
      where: { slug },
      include: { _count: { select: { products: { where: { product: { status: 'ACTIVE' } } } } } },
    });
    if (!row) throw notFound('Collection');
    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      description: row.description,
      heroImageUrl: row.heroImageUrl,
      productCount: row._count.products,
    };
  }

  /* --------------------------- recommendations ---------------------------- */

  async recommendations(slug: string, ctx: PriceContext, limit = 4): Promise<ProductCardDTO[]> {
    return this.getRelated(slug, ctx, limit);
  }

  /* -------------------- helpers for other modules ------------------------- */

  /** Map a set of product ids to priced cards (used by saved items). */
  async getCardsByIds(ids: string[], ctx: PriceContext): Promise<ProductCardDTO[]> {
    if (ids.length === 0) return [];
    const rows = await this.prisma.product.findMany({ where: { id: { in: ids }, status: 'ACTIVE' }, include: productInclude });
    return ids
      .map((id) => rows.find((row) => row.id === id))
      .filter((row): row is ProductWithRelations => Boolean(row))
      .map((row) => this.toCard(row, ctx));
  }

  /** Ranked keyword search returning priced cards (used by the AI assistant). */
  async assistantSearch(term: string, ctx: PriceContext, limit = 8): Promise<ProductCardDTO[]> {
    const ranked = await this.searchRanked(term, limit);
    return ranked.map((entry) => this.toCard(entry.row, ctx));
  }

  /** All active products as priced cards in curated order (fallback browsing). */
  async allActiveCards(ctx: PriceContext, limit = 50): Promise<ProductCardDTO[]> {
    const rows = await this.prisma.product.findMany({
      where: { status: 'ACTIVE' },
      include: productInclude,
      orderBy: [{ featured: 'desc' }, { position: 'asc' }],
      take: limit,
    });
    return rows.map((row) => this.toCard(row, ctx));
  }

  async paginate<T>(items: T[], page: number, pageSize: number): Promise<Paginated<T>> {
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    return { items: items.slice((safePage - 1) * pageSize, safePage * pageSize), total, page: safePage, pageSize, totalPages };
  }
}
