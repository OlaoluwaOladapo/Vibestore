import { Injectable, Logger } from '@nestjs/common';
import OpenAI from 'openai';
import type { ChatCompletionMessageParam, ChatCompletionTool } from 'openai/resources/chat/completions';
import { formatMoney, type AISuggestedAction, type ProductCardDTO } from '@vibestore/shared';
import { AppConfigService } from '../../core/app-config.service';
import { PrismaService } from '../../core/prisma.service';
import { CatalogueService } from '../catalogue/catalogue.service';
import type { AiEngineContext, AiEngineResult, AiToolInvocation } from './ai.types';

const ORDER_STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: 'awaiting payment',
  PAID: 'paid — being prepared',
  PROCESSING: 'being prepared',
  READY_FOR_FULFILMENT: 'ready for fulfilment',
  SHIPPED: 'shipped',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
  REFUNDED: 'refunded',
};

const SYSTEM_PROMPT = `You are the VibeStore shopping assistant for a single-vendor online store.

You help shoppers discover products, compare them, understand delivery options, review their own bag and check their own order status.

NON-NEGOTIABLE RULES:
1. Facts about products (names, prices, variants, stock/availability, delivery options, order status, totals) MUST come from tool results in this conversation. Never guess or invent a price, stock level, delivery date, warranty, discount, order status or product feature.
2. Never claim free delivery, same-day delivery, authenticity guarantees, worldwide shipping or warranty terms unless a tool result states them.
3. You can only see the signed-in shopper's own bag and orders. Never reveal or speculate about other customers' data. If asked for someone else's order, decline.
4. Refunds, returns, complaints, damaged items, account changes and anything you cannot resolve must be handed to human support using the handoff_to_support tool.
5. When you mention a product, use its exact name and the exact formatted price returned by the tool. Only recommend products that appeared in tool results.
6. Keep replies short, warm and plain text. Use "•" bullet lines for lists. No markdown headings. Prices are shown in Nigerian Naira by default.
7. If a product is out of stock, say so plainly and, where sensible, offer an in-stock alternative from the tool results.`;

@Injectable()
export class OpenAiEngine {
  private readonly logger = new Logger(OpenAiEngine.name);
  private readonly client: OpenAI | null;

  constructor(
    private readonly config: AppConfigService,
    private readonly prisma: PrismaService,
    private readonly catalogue: CatalogueService,
  ) {
    this.client = config.aiEnabled ? new OpenAI({ apiKey: config.env.OPENAI_API_KEY }) : null;
  }

  get enabled(): boolean {
    return this.client !== null;
  }

  private tools(): ChatCompletionTool[] {
    return [
      {
        type: 'function',
        function: {
          name: 'search_products',
          description: 'Search the live VibeStore catalogue. Returns matching products, each with id, slug, name, tagline, category, formatted price and availability label plus quantity.',
          parameters: {
            type: 'object',
            properties: {
              query: { type: 'string', description: 'Keywords describing what the shopper wants (product type, room, use, style). May be empty to browse by category.' },
              category: { type: 'string', description: 'Optional category slug filter.' },
              min_price_minor: { type: 'integer', description: 'Optional minimum price in minor units (kobo).' },
              max_price_minor: { type: 'integer', description: 'Optional maximum price in minor units (kobo).' },
              in_stock_only: { type: 'boolean', description: 'When true, only return purchasable products.' },
              limit: { type: 'integer', description: 'Maximum results (1-8). Default 4.' },
            },
          },
        },
      },
      {
        type: 'function',
        function: {
          name: 'get_product',
          description: 'Get full details for one product by slug: description, highlights, attributes, variants with prices and availability.',
          parameters: {
            type: 'object',
            properties: { slug: { type: 'string' } },
            required: ['slug'],
          },
        },
      },
      {
        type: 'function',
        function: {
          name: 'compare_products',
          description: 'Compare two to four products side by side by slug (price, availability, attributes, variants).',
          parameters: {
            type: 'object',
            properties: { slugs: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 4 } },
            required: ['slugs'],
          },
        },
      },
      {
        type: 'function',
        function: {
          name: 'list_categories',
          description: 'List the active store categories with slugs and description.',
          parameters: { type: 'object', properties: {} },
        },
      },
      {
        type: 'function',
        function: {
          name: 'get_delivery_options',
          description: 'List the delivery options currently configured for the store with fees and estimated working-day ranges.',
          parameters: { type: 'object', properties: {} },
        },
      },
      {
        type: 'function',
        function: {
          name: 'get_cart_summary',
          description: "Return the current shopper's bag contents and totals (live prices and availability).",
          parameters: { type: 'object', properties: {} },
        },
      },
      {
        type: 'function',
        function: {
          name: 'get_my_order_status',
          description: "Return the signed-in shopper's own recent orders or one order by number. Never returns other customers' orders.",
          parameters: {
            type: 'object',
            properties: { order_number: { type: 'string', description: 'Optional full order number, e.g. VS-261220-ABC123.' } },
          },
        },
      },
      {
        type: 'function',
        function: {
          name: 'handoff_to_support',
          description: 'Route the shopper to human support for refunds, returns, complaints, damaged or missing items, account changes, or anything outside catalogue/bag/order lookup.',
          parameters: {
            type: 'object',
            properties: { reason: { type: 'string', description: 'Short internal reason for the handoff.' } },
            required: ['reason'],
          },
        },
      },
    ];
  }

  /* ---------------------------- tool execution ---------------------------- */

  private async runTool(
    ctx: AiEngineContext,
    name: string,
    args: Record<string, unknown>,
  ): Promise<{ result: unknown; products?: ProductCardDTO[]; handoff?: boolean; actions?: AISuggestedAction[] }> {
    const priceCtx = ctx.priceContext;
    switch (name) {
      case 'search_products': {
        const query = typeof args.query === 'string' ? args.query.trim() : '';
        const category = typeof args.category === 'string' && args.category.trim() ? args.category.trim() : undefined;
        const limit = Math.min(8, Math.max(1, Number(args.limit) || 4));
        let cards = query
          ? await this.catalogue.assistantSearch(query, priceCtx, 24)
          : (await this.catalogue.listProducts({ category, sort: 'featured', page: 1, pageSize: 24, inStock: false }, priceCtx)).items;
        if (category) {
          // Ensure category restriction is always honoured, even when a query was supplied.
          cards = cards.filter((card) => card.category.slug === category);
        }
        if (typeof args.min_price_minor === 'number') cards = cards.filter((card) => card.price.amountMinor >= (args.min_price_minor as number));
        if (typeof args.max_price_minor === 'number') cards = cards.filter((card) => card.price.amountMinor <= (args.max_price_minor as number));
        if (args.in_stock_only === true) cards = cards.filter((card) => card.availability.purchasable);
        const top = cards.slice(0, limit);
        return {
          products: top,
          result: {
            count: top.length,
            products: top.map((card) => ({
              slug: card.slug,
              name: card.name,
              tagline: card.tagline,
              category: card.category.name,
              price: formatMoney(card.price.amountMinor, card.price.currency),
              compare_at: card.price.compareAtMinor ? formatMoney(card.price.compareAtMinor, card.price.currency) : null,
              availability: card.availability.label,
              purchasable: card.availability.purchasable,
              badge: card.badge,
            })),
          },
        };
      }
      case 'get_product': {
        const slug = String(args.slug ?? '');
        try {
          const product = await this.catalogue.getProductBySlug(slug, priceCtx);
          const card: ProductCardDTO = {
            id: product.id,
            slug: product.slug,
            name: product.name,
            tagline: product.tagline,
            category: product.category,
            image: product.image,
            price: product.price,
            availability: product.availability,
            badge: product.badge,
            variantCount: product.variantCount,
            createdAt: product.createdAt,
          };
          return {
            products: [card],
            result: {
              slug: product.slug,
              name: product.name,
              tagline: product.tagline,
              description: product.description,
              highlights: product.highlights,
              attributes: product.attributes,
              price_from: formatMoney(product.price.amountMinor, product.price.currency),
              availability: product.availability.label,
              purchasable: product.availability.purchasable,
              delivery_note: product.deliveryNote,
              price_list: product.priceList.name,
              variants: product.variants.map((variant) => ({
                id: variant.id,
                name: variant.name,
                options: variant.options,
                price: formatMoney(variant.price.amountMinor, variant.price.currency),
                availability: variant.availability.label,
                purchasable: variant.availability.purchasable,
                max_quantity: variant.maxQuantity,
              })),
            },
          };
        } catch {
          return { result: { error: 'PRODUCT_NOT_FOUND', message: 'No active product exists with that slug.' } };
        }
      }
      case 'compare_products': {
        const slugs = Array.isArray(args.slugs) ? args.slugs.map(String).slice(0, 4) : [];
        if (slugs.length < 2) return { result: { error: 'NEED_TWO_PRODUCTS', message: 'Provide at least two product slugs.' } };
        const products = await this.catalogue.compare(slugs, priceCtx);
        const cards = products.map((product) => ({
          id: product.id,
          slug: product.slug,
          name: product.name,
          tagline: product.tagline,
          category: product.category,
          image: product.image,
          price: product.price,
          availability: product.availability,
          badge: product.badge,
          variantCount: product.variantCount,
          createdAt: product.createdAt,
        }));
        return {
          products: cards,
          actions: products.length >= 2 ? [{ label: 'Compare side by side', href: `/compare?slugs=${products.map((p) => p.slug).join(',')}` }] : [],
          result: {
            products: products.map((product) => ({
              slug: product.slug,
              name: product.name,
              price: formatMoney(product.price.amountMinor, product.price.currency),
              availability: product.availability.label,
              purchasable: product.availability.purchasable,
              attributes: product.attributes,
              highlights: product.highlights.slice(0, 3),
              variants: product.variants.map((variant) => ({ name: variant.name, price: formatMoney(variant.price.amountMinor, variant.price.currency), availability: variant.availability.label })),
            })),
          },
        };
      }
      case 'list_categories': {
        const categories = await this.catalogue.listCategories();
        return { result: { categories: categories.map((cat) => ({ slug: cat.slug, name: cat.name, description: cat.description, product_count: cat.productCount })) } };
      }
      case 'get_delivery_options': {
        const options = await this.prisma.deliveryOption.findMany({ where: { isActive: true }, orderBy: { position: 'asc' } });
        return {
          result: {
            delivery_options: options.map((option) => ({
              name: option.name,
              description: option.description,
              fee: option.feeMinor === 0 ? 'No delivery fee' : formatMoney(option.feeMinor, priceCtx.currency),
              free_over: option.freeOverMinor !== null ? formatMoney(option.freeOverMinor, priceCtx.currency) : null,
              estimated_working_days: option.etaMinDays !== null && option.etaMaxDays !== null ? `${option.etaMinDays}-${option.etaMaxDays}` : null,
            })),
            note: 'Fees and estimates are confirmed at checkout once an address is entered. Do not promise exact delivery dates.',
          },
        };
      }
      case 'get_cart_summary': {
        const cart = ctx.cart;
        return {
          result: {
            item_count: cart.itemCount,
            items: cart.items.map((item) => ({ name: `${item.productName} (${item.variantName})`, quantity: item.quantity, unit_price: formatMoney(item.unitAmountMinor, item.currency), line_total: formatMoney(item.lineTotalMinor, item.currency), note: item.note })),
            subtotal: formatMoney(cart.totals.subtotalMinor, cart.currency),
            discount: formatMoney(cart.totals.discountMinor, cart.currency),
            coupon: cart.couponCode,
            warnings: cart.warnings,
            note: 'Delivery fee and any tax are calculated at checkout.',
          },
        };
      }
      case 'get_my_order_status': {
        if (!ctx.userId) {
          return { result: { signed_in: false, message: 'The shopper is not signed in. You cannot look up any orders; ask them to sign in or check their confirmation email.' } };
        }
        const number = typeof args.order_number === 'string' ? args.order_number.trim().toUpperCase() : '';
        const orders = await this.prisma.order.findMany({
          where: { userId: ctx.userId, ...(number ? { number } : {}) },
          include: { items: { select: { quantity: true } } },
          orderBy: { createdAt: 'desc' },
          take: 3,
        });
        return {
          result: {
            signed_in: true,
            found: orders.length,
            orders: orders.map((order) => ({
              number: order.number,
              status: order.status,
              status_label: ORDER_STATUS_LABEL[order.status] ?? order.status.toLowerCase(),
              payment_status: order.paymentStatus,
              total: formatMoney(order.totalMinor, order.currency),
              item_count: order.items.reduce((sum, item) => sum + item.quantity, 0),
              placed_at: order.createdAt.toISOString().slice(0, 10),
            })),
          },
        };
      }
      case 'handoff_to_support':
        return {
          handoff: true,
          result: {
            handed_off: true,
            message: 'The shopper should be routed to human support. Give a brief, warm handoff reply with the suggested actions.',
          },
          actions: [
            { label: 'Contact support', href: '/contact' },
            { label: 'Help & support', href: '/help' },
            { label: 'Shipping & returns', href: '/shipping-and-returns' },
          ],
        };
      default:
        return { result: { error: 'UNKNOWN_TOOL', message: `Unknown tool: ${name}` } };
    }
  }

  /* ------------------------------ conversation ---------------------------- */

  async respond(ctx: AiEngineContext): Promise<AiEngineResult> {
    if (!this.client) throw new Error('OpenAI engine is not configured');

    const messages: ChatCompletionMessageParam[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'system',
        content: `Shopper context: ${ctx.userId ? 'signed in' : 'guest (not signed in)'}. Current bag item count: ${ctx.cart.itemCount}.${ctx.contextProductSlug ? ` They are currently viewing product slug "${ctx.contextProductSlug}" — use get_product if they refer to "this".` : ''}`,
      },
      ...ctx.history.slice(-8).map((message): ChatCompletionMessageParam => ({ role: message.role, content: message.content })),
      { role: 'user', content: ctx.message },
    ];

    const tools = this.tools();
    const invocations: AiToolInvocation[] = [];
    const seenProducts = new Map<string, ProductCardDTO>();
    const actions: AISuggestedAction[] = [];
    let handoff = false;
    let reply = '';
    let tokensIn = 0;
    let tokensOut = 0;
    let flagged = false;

    for (let step = 0; step < 5; step += 1) {
      const completion = await this.client.chat.completions.create({
        model: this.config.env.AI_MODEL,
        messages,
        tools,
        tool_choice: 'auto',
        temperature: 0.3,
        max_tokens: this.config.env.AI_MAX_TOKENS,
      });
      tokensIn += completion.usage?.prompt_tokens ?? 0;
      tokensOut += completion.usage?.completion_tokens ?? 0;
      if (completion.choices[0]?.finish_reason === 'content_filter') flagged = true;

      const message = completion.choices[0]?.message;
      if (!message) break;

      const toolCalls = message.tool_calls ?? [];
      if (toolCalls.length === 0) {
        reply = (message.content ?? '').trim();
        break;
      }

      messages.push({
        role: 'assistant',
        content: message.content ?? null,
        tool_calls: toolCalls,
      });

      for (const call of toolCalls) {
        if (call.type !== 'function') continue;
        let args: Record<string, unknown> = {};
        try {
          const parsed = JSON.parse(call.function.arguments || '{}') as unknown;
          if (parsed && typeof parsed === 'object') args = parsed as Record<string, unknown>;
        } catch {
          args = {};
        }
        let outcome: Awaited<ReturnType<OpenAiEngine['runTool']>>;
        try {
          outcome = await this.runTool(ctx, call.function.name, args);
        } catch (error) {
          this.logger.warn(`Tool ${call.function.name} failed: ${(error as Error).message}`);
          outcome = { result: { error: 'TOOL_FAILED', message: 'That lookup failed. Do not invent an answer; apologise briefly or offer support.' } };
        }
        for (const product of outcome.products ?? []) {
          if (!seenProducts.has(product.slug)) seenProducts.set(product.slug, product);
        }
        for (const action of outcome.actions ?? []) {
          if (!actions.some((existing) => existing.href === action.href)) actions.push(action);
        }
        if (outcome.handoff) handoff = true;
        invocations.push({ name: call.function.name, arguments: args, resultSummary: outcome.result });
        messages.push({
          role: 'tool',
          tool_call_id: call.id,
          content: JSON.stringify(outcome.result).slice(0, 12_000),
        });
      }
    }

    if (!reply) {
      reply = 'I’m sorry — I couldn’t finish that lookup just now. Please try again in a moment, or contact our support team and we’ll help you directly.';
    }

    const products = Array.from(seenProducts.values()).slice(0, 6);
    if (products.length > 0 && !actions.some((action) => action.href.startsWith('/products/'))) {
      actions.unshift({ label: `View ${products[0]!.name}`, href: `/products/${products[0]!.slug}` });
    }
    if (handoff && !actions.some((action) => action.href === '/contact')) {
      actions.push({ label: 'Contact support', href: '/contact' });
    }
    if (actions.length === 0) {
      actions.push({ label: 'Browse everything', href: '/shop' }, { label: 'Help & support', href: '/help' });
    }

    return {
      reply,
      products,
      suggestedActions: actions.slice(0, 4),
      handoff,
      source: 'openai',
      model: this.config.env.AI_MODEL,
      toolCalls: invocations,
      tokensIn,
      tokensOut,
      flagged,
    };
  }
}
