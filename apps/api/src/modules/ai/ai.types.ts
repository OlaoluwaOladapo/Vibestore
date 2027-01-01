import type { AISuggestedAction, CartDTO, ProductCardDTO } from '@vibestore/shared';
import type { PriceContext } from '../pricing/pricing.service';

export interface AiHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiEngineContext {
  message: string;
  history: AiHistoryMessage[];
  priceContext: PriceContext;
  userId: string | null;
  cart: CartDTO;
  contextProductSlug?: string;
  /** Names the shopper used in this conversation (kept out of logs). */
  customerFirstName?: string | null;
}

export interface AiToolInvocation {
  name: string;
  arguments: Record<string, unknown>;
  resultSummary?: unknown;
}

export interface AiEngineResult {
  reply: string;
  products: ProductCardDTO[];
  suggestedActions: AISuggestedAction[];
  handoff: boolean;
  source: 'openai' | 'grounded';
  model?: string;
  toolCalls?: AiToolInvocation[];
  tokensIn?: number;
  tokensOut?: number;
  flagged?: boolean;
}
