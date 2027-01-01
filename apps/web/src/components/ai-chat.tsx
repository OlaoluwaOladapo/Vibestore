'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bot, Send, Sparkles, UserRound } from 'lucide-react';
import type { AIChatResponseDTO, AISuggestedAction, ProductCardDTO } from '@vibestore/shared';
import { browserApi } from '@/lib/api';
import { availabilityStyle, money } from '@/lib/format';
import { useCart } from './providers';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  products?: ProductCardDTO[];
  actions?: AISuggestedAction[];
  handoff?: boolean;
  source?: 'openai' | 'grounded';
}

const STARTERS = [
  'Tee designs under ₦20,000',
  'Something loud for a night out',
  'Long-sleeve tees for slow weekends',
  'Which tee makes a good gift?',
  'Where is my order?',
];

export function AiChat() {
  const params = useSearchParams();
  const { refresh: refreshCart } = useCart();
  const contextProductSlug = params.get('product') ?? undefined;
  const initialQuery = params.get('q') ?? '';
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [disclaimer, setDisclaimer] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  function push(message: ChatMessage) {
    setMessages((current) => [...current, message]);
  }

  async function send(text: string, overrideContext?: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setError(null);
    setInput('');
    push({ id: `u-${Date.now()}`, role: 'user', content: trimmed });
    setBusy(true);

    try {
      const response: AIChatResponseDTO = await browserApi.ai.chat({
        conversationId,
        message: trimmed,
        contextProductSlug: overrideContext ?? contextProductSlug,
      });
      setConversationId(response.conversationId);
      if (response.disclaimer) setDisclaimer(response.disclaimer);
      push({
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: response.reply,
        products: response.products,
        actions: response.suggestedActions,
        handoff: response.handoff,
        source: response.source,
      });
      // The assistant may have added items to the bag via a suggested action.
      void refreshCart();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The assistant is unavailable right now.';
      setError(message);
      push({
        id: `e-${Date.now()}`,
        role: 'assistant',
        content:
          'I could not reach the assistant just now. You can still browse the catalogue, or contact our support team and a person will help.',
        actions: [
          { label: 'Contact support', href: '/contact' },
          { label: 'Browse products', href: '/shop' },
        ],
        handoff: true,
      });
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (started.current || !initialQuery) return;
    started.current = true;
    void send(initialQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, busy]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    void send(input);
  }

  function reset() {
    setMessages([]);
    setConversationId(undefined);
    setError(null);
    setDisclaimer(null);
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-violet text-white shadow-[0_16px_30px_-16px_rgba(87,55,232,0.8)]">
          <Sparkles className="h-6 w-6" aria-hidden />
        </span>
        <h1 className="display mt-4 text-4xl text-ink sm:text-5xl">VibeStore Assistant</h1>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-muted">
          Tell us what you&apos;re after — a mood, a fit, a budget. Answers come from the live tee catalogue, and you can
          always ask for a human.
        </p>
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-violet-soft px-3 py-1 text-xs font-medium text-violet-ink">
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          {contextProductSlug ? `Asking about: ${contextProductSlug.replace(/-/g, ' ')}` : 'Grounded in live catalogue and stock data'}
        </p>
      </div>

      <div className="card flex min-h-[30rem] flex-col overflow-hidden">
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6" aria-live="polite">
          {messages.length === 0 && !busy && (
            <div className="flex h-full flex-col items-center justify-center py-8 text-center">
              <Bot className="h-8 w-8 text-violet" aria-hidden />
              <p className="mt-3 text-sm font-medium text-ink">How can I help you discover something today?</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {STARTERS.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() => {
                      if (starter === 'Where is my order?') {
                        void send('Where is my order?');
                        return;
                      }
                      void send(starter);
                    }}
                    className="chip text-xs"
                  >
                    {starter}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((message) => (
            <div key={message.id} className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {message.role === 'assistant' && (
                <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-soft text-violet">
                  <Sparkles className="h-4 w-4" aria-hidden />
                </span>
              )}
              <div className={`max-w-[85%] ${message.role === 'user' ? 'order-first' : ''}`}>
                <div
                  className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    message.role === 'user'
                      ? 'rounded-br-md bg-ink text-white'
                      : message.handoff
                        ? 'rounded-bl-md border border-warning/30 bg-warning-soft text-ink-soft'
                        : 'rounded-bl-md bg-warm text-ink-soft'
                  }`}
                >
                  <p className="whitespace-pre-line">{message.content}</p>
                </div>

                {message.products && message.products.length > 0 && (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {message.products.map((product) => {
                      const availability = availabilityStyle(product.availability.state);
                      return (
                        <Link
                          key={product.id}
                          href={`/products/${product.slug}`}
                          className="group flex gap-3 rounded-xl border border-line bg-canvas p-3 transition-colors hover:border-line-strong"
                        >
                          <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-warm">
                            {product.image && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={product.image.url} alt={product.image.alt} className="h-full w-full object-contain p-2" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-ink group-hover:text-violet-ink">{product.name}</p>
                            <p className="mt-0.5 text-sm font-medium text-ink">{money(product.price.amountMinor, product.price.currency)}</p>
                            <p className={`mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium ${availability.text}`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${availability.dot}`} aria-hidden />
                              {availability.label}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}

                {message.actions && message.actions.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {message.actions.map((action) => (
                      <Link key={`${action.href}-${action.label}`} href={action.href} className="btn btn-outline btn-sm">
                        {action.label}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
              {message.role === 'user' && (
                <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-warm text-ink-soft">
                  <UserRound className="h-4 w-4" aria-hidden />
                </span>
              )}
            </div>
          ))}

          {busy && (
            <div className="flex gap-3">
              <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-soft text-violet">
                <Sparkles className="h-4 w-4" aria-hidden />
              </span>
              <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md bg-warm px-4 py-3.5">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.2s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.1s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" />
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        <div className="border-t border-line bg-canvas p-3 sm:p-4">
          {error && <p className="mb-2 px-1 text-xs text-danger">{error}</p>}
          <form onSubmit={submit} className="flex items-end gap-2">
            <label htmlFor="ai-input" className="sr-only">
              Message the assistant
            </label>
            <textarea
              id="ai-input"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  void send(input);
                }
              }}
              rows={1}
              maxLength={1000}
              className="input max-h-32 min-h-[2.75rem] flex-1 resize-none py-3"
              placeholder="Ask about tees, sizes, budgets, delivery or your order…"
            />
            <button type="submit" className="btn btn-primary h-11 w-11 shrink-0 p-0" disabled={busy || !input.trim()} aria-label="Send message">
              <Send className="h-4 w-4" aria-hidden />
            </button>
          </form>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1">
            <p className="text-[11px] leading-relaxed text-muted">
              {disclaimer ?? 'Answers are generated from live VibeStore catalogue and account data. Prices and availability are confirmed at checkout.'}
            </p>
            {messages.length > 0 && (
              <button type="button" onClick={reset} className="shrink-0 text-[11px] font-medium text-violet underline underline-offset-2">
                New conversation
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="mt-4 text-center text-xs text-muted">
        Prefer a person?{' '}
        <Link href="/contact" className="font-medium text-violet underline underline-offset-2">
          Contact support
        </Link>{' '}
        or visit the{' '}
        <Link href="/help" className="font-medium text-violet underline underline-offset-2">
          help centre
        </Link>
        .
      </p>
    </div>
  );
}
