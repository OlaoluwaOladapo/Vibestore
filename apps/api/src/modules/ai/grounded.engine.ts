import { Injectable, Logger } from '@nestjs/common';
import { formatMoney, type AISuggestedAction, type CartDTO, type ProductCardDTO } from '@vibestore/shared';
import { PrismaService } from '../../core/prisma.service';
import { CatalogueService } from '../catalogue/catalogue.service';
import type { AiEngineContext, AiEngineResult } from './ai.types';

/**
 * Deterministic, fully-grounded shopping assistant.
 *
 * This is the default engine (AI_PROVIDER=grounded) and the fallback when an
 * external model is unavailable. It never generates free-form facts: every
 * product name, price, availability label, delivery option and order status in
 * a reply is read from the live database for the signed-in shopper's own
 * account. It also provides a non-AI path that satisfies the "human-support
 * fallback" and "no invented catalogue facts" guardrails by construction.
 */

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

const STOP = new Set([
  'the', 'a', 'an', 'and', 'or', 'for', 'with', 'to', 'of', 'in', 'on', 'is', 'are', 'it', 'that', 'this',
  'i', 'im', 'you', 'your', 'my', 'me', 'we', 'need', 'want', 'looking', 'look', 'find', 'show', 'some',
  'something', 'good', 'best', 'please', 'can', 'could', 'would', 'like', 'about', 'under', 'below', 'over',
  'less', 'than', 'between', 'around', 'budget', 'price', 'cheap', 'buy', 'get', 'have', 'has', 'any',
  'what', 'which', 'where', 'when', 'how', 'do', 'does', 'there', 'here', 'recommend', 'suggest', 'gift',
  'idea', 'ideas', 'help', 'store', 'sell', 'sells', 'available', 'stock', 'carry', 'offer', 'offers',
]);

/** Shopper words for the product type itself — useful as intent, not as a search filter. */
const TEE_GENERIC = new Set([
  'tee', 'tees', 'tshirt', 'tshirts', 't-shirt', 't-shirts', 'shirt', 'shirts', 'design', 'designs',
]);

function normalize(text: string): string {
  return text.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
}

function toMinor(amount: string, suffix?: string): number | undefined {
  const value = Number.parseFloat(amount);
  if (!Number.isFinite(value)) return undefined;
  let major = value;
  if (suffix === 'k' || suffix === 'thousand') major = value * 1000;
  if (suffix === 'm' || suffix === 'million') major = value * 1_000_000;
  return Math.round(major * 100);
}

export function parseBudget(text: string): { minMinor?: number; maxMinor?: number } {
  const t = normalize(text).replace(/(\d),(?=\d{3}\b)/g, '$1');
  const num = '(?:₦|ngn\\s*)?(\\d+(?:\\.\\d+)?)\\s*(k|m|thousand|million)?';

  const range = new RegExp(`(?:between\\s+)?${num}\\s*(?:-|–|—|to|and)\\s*${num}`).exec(t);
  if (range) {
    const a = toMinor(range[1]!, range[2]);
    const b = toMinor(range[3]!, range[4]);
    if (a !== undefined && b !== undefined && a !== b) {
      return { minMinor: Math.min(a, b), maxMinor: Math.max(a, b) };
    }
  }
  const maxMatch = new RegExp(`(?:under|below|less than|max(?:imum)?(?: of)?|up to|within|budget(?: of| is)?|around|about|no more than|≤|<)\\s*${num}`).exec(t);
  if (maxMatch) {
    const max = toMinor(maxMatch[1]!, maxMatch[2]);
    if (max !== undefined) return { maxMinor: max };
  }
  const suffixBudget = new RegExp(`${num}\\s*(?:budget|max)`).exec(t);
  if (suffixBudget) {
    const max = toMinor(suffixBudget[1]!, suffixBudget[2]);
    if (max !== undefined) return { maxMinor: max };
  }
  const minMatch = new RegExp(`(?:over|above|more than|at least|from)\\s*${num}`).exec(t);
  if (minMatch) {
    const min = toMinor(minMatch[1]!, minMatch[2]);
    if (min !== undefined) return { minMinor: min };
  }
  return {};
}

function stripBudgetPhrases(text: string): string {
  return text
    .replace(/(?:between\s+)?(?:₦|ngn\s*)?\d+(?:[.,]\d+)?\s*(?:k|m|thousand|million)?\s*(?:-|–|—|to|and)\s*(?:₦|ngn\s*)?\d+(?:[.,]\d+)?\s*(?:k|m|thousand|million)?/gi, ' ')
    .replace(/(?:under|below|less than|max(?:imum)?(?: of)?|up to|within|budget(?: of| is)?|around|about|over|above|more than|at least|from)\s*(?:₦|ngn\s*)?\d+(?:[.,]\d+)?\s*(?:k|m|thousand|million)?/gi, ' ')
    .replace(/[₦]\s*\d[\d,.]*\s*(?:k|m)?/gi, ' ')
    .replace(/\b\d[\d,.]*\s*(?:k|m)?\s*(?:budget|max|or less|or under)\b/gi, ' ')
    .replace(/[?!.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function keywords(text: string): string[] {
  return normalize(text)
    .split(' ')
    .map((token) => token.replace(/[^a-z0-9-]/g, ''))
    .filter((token) => token.length > 2 && !STOP.has(token) && !TEE_GENERIC.has(token));
}

@Injectable()
export class GroundedEngine {
  private readonly logger = new Logger(GroundedEngine.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogue: CatalogueService,
  ) {}

  async respond(ctx: AiEngineContext): Promise<AiEngineResult> {
    const raw = ctx.message.trim();
    const text = normalize(raw);
    const greeting = /^(hi|hello|hey|good (morning|afternoon|evening)|howdy)\b/.test(text);
    const capabilities = /(what can you do|how do you work|who are you|help me|^help$)/.test(text);
    const human = /(human|agent|real person|speak to someone|talk to someone|complain|complaint|refund|return|damaged|wrong item|missing)/.test(text);
    const order = /(order|track|tracking|parcel|shipment|delivery status|where is my|my package|\bvs-\d)/.test(text);
    const cart = /(my (cart|bag|basket)|in my (cart|bag)|what.{0,12}(cart|bag)|basket total|cart total)/.test(text);
    const compare = /(compare|comparison| versus | vs\.? |difference between|which is better|or the )/.test(` ${text} `);
    const deliveryInfo = /(delivery|shipping|how long|when will|how much.*(deliver|ship)|do you deliver|deliver to)/.test(text) && !order;

    if (human) return this.humanHandoff(ctx);
    if (order && /(order|vs-|track|parcel|shipment|package|status)/.test(text) && !/how long|deliver/.test(text)) return this.orderStatus(ctx);
    if (cart) return this.cartSummary(ctx);
    if (capabilities) return this.capabilities(ctx);
    if (compare) {
      const compared = await this.compareIntent(ctx);
      if (compared) return compared;
    }
    if (greeting) {
      const rest = text.replace(/^(hi|hello|hey|good (morning|afternoon|evening)|howdy)[!,. ]*/, '').trim();
      if (rest.length === 0 || /^(there|vibe|vibestore)[!,. ]*$/.test(rest)) return this.greeting(ctx);
    }
    if (deliveryInfo) return this.deliveryInformation(ctx);

    return this.productSearch(ctx);
  }

  /* ----------------------------- intents ---------------------------------- */

  private greeting(ctx: AiEngineContext): AiEngineResult {
    const name = ctx.customerFirstName ? `, ${ctx.customerFirstName}` : '';
    return {
      reply: `Hello${name}. I’m the VibeStore assistant for our original T-shirt designs. Tell me what you’re after — a mood, a fit, a budget — and I’ll pull matching tees from the live catalogue.`,
      products: [],
      suggestedActions: [
        { label: 'Loud and clear', href: '/collections/loud-and-clear' },
        { label: 'Tees under ₦20,000', href: '/ai-shopping?q=Tee%20designs%20under%20%E2%82%A620%2C000' },
        { label: 'Browse everything', href: '/shop' },
      ],
      handoff: false,
      source: 'grounded',
    };
  }

  private capabilities(ctx: AiEngineContext): AiEngineResult {
    void ctx;
    return {
      reply:
        'I can search the live VibeStore catalogue in plain language, compare T-shirt designs, suggest tees within a budget, summarise your bag and check your order status. For anything involving refunds, complaints or account changes, I’ll hand you to the support team.',
      products: [],
      suggestedActions: [
        { label: 'Tell me what you need', href: '/ai-shopping' },
        { label: 'Help & support', href: '/help' },
      ],
      handoff: false,
      source: 'grounded',
    };
  }

  private humanHandoff(ctx: AiEngineContext): AiEngineResult {
    void ctx;
    return {
      reply:
        'For refunds, complaints or anything account-specific, our support team can help properly. Send them a message with your order number and they’ll pick it up. You can also browse the Help page in the meantime.',
      products: [],
      suggestedActions: [
        { label: 'Contact support', href: '/contact' },
        { label: 'Help & support', href: '/help' },
        { label: 'Shipping & returns', href: '/shipping-and-returns' },
      ],
      handoff: true,
      source: 'grounded',
    };
  }

  private async orderStatus(ctx: AiEngineContext): Promise<AiEngineResult> {
    if (!ctx.userId) {
      return {
        reply: 'I can check an order’s status once you’re signed in, so I only ever show your own orders. Sign in and ask me again — or open your account to see order history.',
        products: [],
        suggestedActions: [
          { label: 'Sign in', href: '/sign-in?next=/ai-shopping' },
          { label: 'Help & support', href: '/help' },
        ],
        handoff: false,
        source: 'grounded',
      };
    }

    const numberMatch = /\bvs-\d{6}-[a-z0-9]{6}\b/i.exec(ctx.message);
    const orders = await this.prisma.order.findMany({
      where: { userId: ctx.userId, ...(numberMatch ? { number: numberMatch[0].toUpperCase() } : {}) },
      include: { items: { select: { quantity: true } } },
      orderBy: { createdAt: 'desc' },
      take: 3,
    });

    if (orders.length === 0) {
      return {
        reply: numberMatch
          ? `I couldn’t find an order with that number on your account. Check the number in your confirmation email, or contact support and we’ll take a look.`
          : 'You don’t have any orders on this account yet. When you place one, I can tell you its live status here.',
        products: [],
        suggestedActions: [
          { label: 'View your orders', href: '/account/orders' },
          { label: 'Explore the collection', href: '/shop' },
        ],
        handoff: false,
        source: 'grounded',
      };
    }

    const lines = orders.map((o) => {
      const label = ORDER_STATUS_LABEL[o.status] ?? o.status.toLowerCase();
      return `• ${o.number} — ${label} · ${formatMoney(o.totalMinor, o.currency)} · placed ${o.createdAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    });
    return {
      reply: orders.length === 1 ? `Here’s your order:\n${lines[0]}` : `Here are your most recent orders:\n${lines.join('\n')}`,
      products: [],
      suggestedActions: [
        { label: 'View order details', href: `/account/orders/${orders[0]!.number}` },
        { label: 'Contact support', href: '/contact' },
      ],
      handoff: false,
      source: 'grounded',
    };
  }

  private cartSummary(ctx: AiEngineContext): AiEngineResult {
    const cart: CartDTO = ctx.cart;
    if (cart.items.length === 0) {
      return {
        reply: 'Your bag is empty right now. Tell me what you’re looking for and I’ll find a few options from the catalogue.',
        products: [],
        suggestedActions: [{ label: 'Explore the collection', href: '/shop' }],
        handoff: false,
        source: 'grounded',
      };
    }
    const lines = cart.items.map((item) => `• ${item.productName} (${item.variantName}) × ${item.quantity} — ${formatMoney(item.lineTotalMinor, item.currency)}`);
    const discount = cart.totals.discountMinor > 0 ? `\nDiscount: −${formatMoney(cart.totals.discountMinor, cart.currency)}` : '';
    return {
      reply: `Your bag has ${cart.itemCount} item${cart.itemCount === 1 ? '' : 's'}:\n${lines.join('\n')}\nSubtotal: ${formatMoney(cart.totals.subtotalMinor, cart.currency)}${discount}\nTotal shown before delivery, which is calculated at checkout.`,
      products: [],
      suggestedActions: [
        { label: 'View bag', href: '/cart' },
        { label: 'Go to checkout', href: '/checkout' },
      ],
      handoff: false,
      source: 'grounded',
    };
  }

  private async deliveryInformation(ctx: AiEngineContext): Promise<AiEngineResult> {
    const options = await this.prisma.deliveryOption.findMany({ where: { isActive: true }, orderBy: { position: 'asc' } });
    if (options.length === 0) {
      return {
        reply: 'Delivery options haven’t been configured yet. Please check back shortly or contact support.',
        products: [],
        suggestedActions: [{ label: 'Shipping & returns', href: '/shipping-and-returns' }],
        handoff: false,
        source: 'grounded',
      };
    }
    const lines = options.map((option) => {
      const fee = option.feeMinor === 0 ? 'no delivery fee' : formatMoney(option.feeMinor, ctx.priceContext.currency);
      const eta = option.etaMinDays !== null && option.etaMaxDays !== null ? ` · estimate ${option.etaMinDays}–${option.etaMaxDays} working days` : '';
      return `• ${option.name} — ${fee}${eta}`;
    });
    return {
      reply: `These are the delivery options currently configured for VibeStore:\n${lines.join('\n')}\nThe exact fee and estimate are confirmed at checkout once your address is entered.`,
      products: [],
      suggestedActions: [
        { label: 'Shipping & returns', href: '/shipping-and-returns' },
        { label: 'View bag', href: '/cart' },
      ],
      handoff: false,
      source: 'grounded',
    };
  }

  private async compareIntent(ctx: AiEngineContext): Promise<AiEngineResult | null> {
    const text = normalize(ctx.message);
    const cards = await this.catalogue.allActiveCards(ctx.priceContext, 200);
    const matched = cards.filter((card) => {
      const name = card.name.toLowerCase();
      const slugWords = card.slug.replace(/-/g, ' ');
      const first = name.split(' ')[0]!;
      return text.includes(name) || text.includes(slugWords) || (first.length >= 4 && new RegExp(`\\b${first}\\b`).test(text));
    });
    if (matched.length < 2) return null;

    const picked = matched.slice(0, 3);
    const details = await Promise.all(picked.map((card) => this.catalogue.getProductBySlug(card.slug, ctx.priceContext)));
    const lines = details.map((product) => {
      const attributes = Object.entries(product.attributes).slice(0, 2).map(([key, value]) => `${key}: ${value}`).join(', ');
      return `• ${product.name} — ${formatMoney(product.price.amountMinor, product.price.currency)} · ${product.availability.label}${attributes ? ` · ${attributes}` : ''}`;
    });
    const cheapestPriceMinor = Math.min(...details.map((product) => product.price.amountMinor));
    const cheapest = details.find((product) => product.price.amountMinor === cheapestPriceMinor)!;
    const lowest = details.filter((product) => product.price.amountMinor === cheapestPriceMinor);
    const priceLine =
      lowest.length === details.length
        ? `All ${details.length} options are priced at ${formatMoney(cheapest.price.amountMinor, cheapest.price.currency)}.`
        : lowest.length === 1
          ? `${cheapest.name} is the lower-priced option at ${formatMoney(cheapest.price.amountMinor, cheapest.price.currency)}.`
          : `${lowest.map((product) => product.name).join(' and ')} share the lowest price at ${formatMoney(cheapest.price.amountMinor, cheapest.price.currency)}.`;
    return {
      reply: `Here’s a side-by-side summary from the live catalogue:\n${lines.join('\n')}\n${priceLine} Open any product for the full specification.`,
      products: picked,
      suggestedActions: [
        { label: 'Compare side by side', href: `/compare?slugs=${details.map((d) => d.slug).join(',')}` },
        { label: 'Ask about availability', href: '/ai-shopping' },
      ],
      handoff: false,
      source: 'grounded',
    };
  }

  private async productSearch(ctx: AiEngineContext): Promise<AiEngineResult> {
    const budget = parseBudget(ctx.message);
    const cleaned = stripBudgetPhrases(ctx.message);
    const tokens = keywords(cleaned);

    const categories = await this.catalogue.listCategories();
    // Split hyphenated shopper words ("long-sleeve" → "long", "sleeve") so they
    // still match slug/category words.
    const probe = new Set(tokens.flatMap((token) => [token, ...token.split('-')]));
    let categorySlug: string | undefined;
    for (const category of categories) {
      const nameWords = category.name.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2);
      const slugWords = category.slug.split('-').filter((w) => w.length > 2);
      if (
        [...nameWords, ...slugWords].some(
          (word) => probe.has(word) || probe.has(`${word}s`) || probe.has(word.replace(/s$/, '')),
        )
      ) {
        categorySlug = category.slug;
        break;
      }
    }

    const categoryWords = new Set(categorySlug ? categorySlug.split('-') : []);
    const searchTerm = tokens
      .filter(
        (t) =>
          !(
            categorySlug &&
            (categoryWords.has(t) || t.split('-').every((part) => categoryWords.has(part)))
          ),
      )
      .join(' ');

    let cards: ProductCardDTO[] = [];
    if (categorySlug) {
      // A recognised category always yields real products from that category;
      // extra words narrow within it, then fall back to the full category.
      const listed = await this.catalogue.listProducts(
        { category: categorySlug, sort: 'featured', page: 1, pageSize: 24, inStock: false },
        ctx.priceContext,
      );
      if (searchTerm) {
        const ranked = await this.catalogue.assistantSearch(searchTerm, ctx.priceContext, 24);
        const allowed = new Set(listed.items.map((card) => card.slug));
        const narrowed = ranked.filter((card) => allowed.has(card.slug));
        cards = narrowed.length > 0 ? narrowed : listed.items;
      } else {
        cards = listed.items;
      }
    } else if (searchTerm) {
      cards = await this.catalogue.assistantSearch(searchTerm, ctx.priceContext, 24);
    }

    const wantsRecommendation = /(recommend|suggest|gift|idea|similar|like this|goes with|pair|present)/.test(normalize(ctx.message));
    if (cards.length === 0 && (wantsRecommendation || tokens.length === 0) && ctx.contextProductSlug) {
      cards = await this.catalogue.getRelated(ctx.contextProductSlug, ctx.priceContext, 12);
    }
    if (cards.length === 0 && (wantsRecommendation || tokens.length === 0)) {
      cards = await this.catalogue.allActiveCards(ctx.priceContext, 24);
    }

    // Apply budget before availability so "under ₦50,000" isn't emptied by an
    // out-of-stock filter.
    if (budget.minMinor !== undefined) cards = cards.filter((card) => card.price.amountMinor >= budget.minMinor!);
    if (budget.maxMinor !== undefined) cards = cards.filter((card) => card.price.amountMinor <= budget.maxMinor!);
    if (/(in stock|available|ready|today)/.test(normalize(ctx.message))) cards = cards.filter((card) => card.availability.purchasable);
    if (/(cheapest|lowest price|least expensive|budget-friendly)/.test(normalize(ctx.message))) cards = [...cards].sort((a, b) => a.price.amountMinor - b.price.amountMinor);
    if (/(premium|most expensive|best quality|high.end)/.test(normalize(ctx.message))) cards = [...cards].sort((a, b) => b.price.amountMinor - a.price.amountMinor);

    const top = cards.slice(0, 4);

    if (top.length === 0) {
      const budgetNote = budget.maxMinor !== undefined ? ` under ${formatMoney(budget.maxMinor, ctx.priceContext.currency)}` : '';
      return {
        reply: `I couldn’t find anything in the current catalogue${budgetNote} that matches that. Try a broader phrase, raise the budget a little, or browse a category below.`,
        products: [],
        suggestedActions: [
          ...categories.slice(0, 3).map((category) => ({ label: `Browse ${category.name}`, href: `/categories/${category.slug}` })),
          { label: 'Browse everything', href: '/shop' },
        ],
        handoff: false,
        source: 'grounded',
      };
    }

    const budgetLabel =
      budget.maxMinor !== undefined
        ? ` under ${formatMoney(budget.maxMinor, ctx.priceContext.currency)}`
        : budget.minMinor !== undefined
          ? ` over ${formatMoney(budget.minMinor, ctx.priceContext.currency)}`
          : '';
    const categoryName = categories.find((c) => c.slug === categorySlug)?.name;
    const lines = top.map((card) => `• ${card.name} — ${formatMoney(card.price.amountMinor, card.price.currency)} · ${card.availability.label}`);

    const intro = `Here’s what I found${categoryName ? ` in ${categoryName}` : ''}${budgetLabel}:`;
    const closing =
      top.length === 1
        ? 'Want me to check availability or suggest something similar?'
        : 'Tell me if you’d like to narrow it down — for example, “in stock only” or a lower budget.';
    const outOfStock = top.filter((card) => !card.availability.purchasable);
    const stockNote = outOfStock.length > 0 ? `\nNote: ${outOfStock.map((c) => c.name).join(', ')} ${outOfStock.length === 1 ? 'is' : 'are'} currently out of stock.` : '';

    const actions: AISuggestedAction[] = [
      { label: `View ${top[0]!.name}`, href: `/products/${top[0]!.slug}` },
      ...(categorySlug ? [{ label: `Browse ${categoryName}`, href: `/categories/${categorySlug}` }] : [{ label: 'Browse all products', href: '/shop' }]),
    ];
    if (top.length >= 2) actions.push({ label: 'Compare top picks', href: `/compare?slugs=${top.slice(0, 3).map((c) => c.slug).join(',')}` });

    return {
      reply: `${intro}\n${lines.join('\n')}${stockNote}\n${closing}`,
      products: top,
      suggestedActions: actions,
      handoff: false,
      source: 'grounded',
    };
  }
}
