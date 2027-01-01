import { Injectable, Logger } from '@nestjs/common';
import type { AIChatResponseDTO } from '@vibestore/shared';
import { AppConfigService } from '../../core/app-config.service';
import { PrismaService } from '../../core/prisma.service';
import { CartService, type CartIdentity } from '../cart/cart.service';
import { PricingService } from '../pricing/pricing.service';
import { GroundedEngine } from './grounded.engine';
import { OpenAiEngine } from './openai.engine';
import type { AiEngineContext, AiEngineResult, AiHistoryMessage } from './ai.types';

const DISCLAIMER = 'Answers are generated from live VibeStore catalogue and account data. Prices and availability are confirmed at checkout.';

const HANDOFF_ACTIONS = [
  { label: 'Contact support', href: '/contact' },
  { label: 'Help & support', href: '/help' },
];

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
    private readonly pricing: PricingService,
    private readonly cart: CartService,
    private readonly grounded: GroundedEngine,
    private readonly openai: OpenAiEngine,
  ) {}

  private async resolveConversation(
    identity: { userId?: string | null; anonymousId?: string | null },
    conversationId: string | undefined,
    contextProductSlug: string | undefined,
    message: string,
  ): Promise<{ id: string; history: AiHistoryMessage[] }> {
    if (conversationId) {
      const existing = await this.prisma.aIConversation.findUnique({
        where: { id: conversationId },
        include: { messages: { orderBy: { createdAt: 'asc' }, take: 20 } },
      });
      // Ownership check: a conversation is only visible to the identity that created it.
      const owned =
        existing &&
        ((identity.userId && existing.userId === identity.userId) ||
          (!identity.userId && identity.anonymousId && existing.anonymousId === identity.anonymousId));
      if (existing && owned) {
        return {
          id: existing.id,
          history: existing.messages.map((m) => ({ role: m.role === 'USER' ? 'user' : 'assistant', content: m.content })),
        };
      }
    }

    const created = await this.prisma.aIConversation.create({
      data: {
        userId: identity.userId ?? null,
        anonymousId: identity.userId ? null : (identity.anonymousId ?? null),
        contextProductSlug: contextProductSlug ?? null,
        title: message.slice(0, 80),
      },
    });
    return { id: created.id, history: [] };
  }

  async chat(
    identity: CartIdentity,
    input: { conversationId?: string; message: string; contextProductSlug?: string },
  ): Promise<AIChatResponseDTO> {
    const started = Date.now();
    const conversation = await this.resolveConversation(identity, input.conversationId, input.contextProductSlug, input.message);

    const [priceContext, cartSummary] = await Promise.all([this.pricing.contextForUser(identity.userId), this.cart.summarize(identity)]);

    let customerFirstName: string | null = null;
    if (identity.userId) {
      const user = await this.prisma.user.findUnique({ where: { id: identity.userId }, select: { firstName: true } });
      customerFirstName = user?.firstName ?? null;
    }

    const engineContext: AiEngineContext = {
      message: input.message,
      history: conversation.history,
      priceContext,
      userId: identity.userId ?? null,
      cart: cartSummary.view,
      contextProductSlug: input.contextProductSlug,
      customerFirstName,
    };

    let result: AiEngineResult | null = null;
    if (this.openai.enabled) {
      try {
        result = await this.openai.respond(engineContext);
      } catch (error) {
        this.logger.warn(`OpenAI engine failed, falling back to grounded mode: ${(error as Error).message}`);
      }
    }
    if (!result) {
      result = await this.grounded.respond(engineContext);
    }

    // Guardrail: a filtered response is never shown verbatim; route to a human.
    if (result.flagged) {
      result = {
        ...result,
        reply:
          'I can’t help with that request here. Our support team can assist you directly — send them a message and they’ll pick it up.',
        suggestedActions: HANDOFF_ACTIONS,
        handoff: true,
      };
    }

    const latencyMs = Date.now() - started;
    const toolCalls = result.toolCalls ?? [];

    // Only the message text is persisted for guests; tool payloads contain no
    // third-party personal data and are kept for staff quality review.
    await this.prisma.aIMessage.createMany({
      data: [
        { conversationId: conversation.id, role: 'USER', content: input.message.slice(0, 2000) },
        {
          conversationId: conversation.id,
          role: 'ASSISTANT',
          content: result.reply.slice(0, 8000),
          toolCalls: toolCalls.length > 0 ? (toolCalls.map((call) => ({ name: call.name, arguments: call.arguments })) as never) : undefined,
          model: result.model ?? result.source,
          tokensIn: result.tokensIn ?? null,
          tokensOut: result.tokensOut ?? null,
          latencyMs,
          flagged: Boolean(result.flagged),
        },
      ],
    });
    await this.prisma.aIConversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } });

    return {
      conversationId: conversation.id,
      reply: result.reply,
      products: result.products,
      suggestedActions: result.suggestedActions,
      handoff: result.handoff,
      source: result.source,
      disclaimer: DISCLAIMER,
    };
  }

  /** Recent conversations for the signed-in shopper. */
  async conversations(userId: string) {
    const rows = await this.prisma.aIConversation.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: 20,
      include: { messages: { orderBy: { createdAt: 'asc' }, take: 50, select: { role: true, content: true, createdAt: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      updatedAt: row.updatedAt.toISOString(),
      messages: row.messages.map((m) => ({ role: m.role, content: m.content, createdAt: m.createdAt.toISOString() })),
    }));
  }

  engineInfo() {
    return {
      provider: this.config.env.AI_PROVIDER,
      active: this.openai.enabled ? 'openai' : 'grounded',
      model: this.openai.enabled ? this.config.env.AI_MODEL : null,
    };
  }
}
