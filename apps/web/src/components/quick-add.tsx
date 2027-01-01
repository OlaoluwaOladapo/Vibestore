'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Loader2, Plus } from 'lucide-react';
import { useCart } from './providers';
import { browserApi } from '@/lib/api';

type Tone = 'light' | 'ink' | 'lime';

const TONES: Record<Tone, string> = {
  light: 'bg-white text-ink hover:bg-violet hover:text-white',
  ink: 'bg-ink text-canvas hover:bg-violet hover:text-white',
  lime: 'bg-lime text-ink hover:bg-ink hover:text-canvas',
};

/**
 * One-tap add-to-bag from a product card or the hero stage.
 * Resolves the product's first purchasable variant from the live catalogue, then adds it to the bag.
 */
export function QuickAdd({
  slug,
  name,
  tone = 'light',
  className = '',
}: {
  slug: string;
  name: string;
  tone?: Tone;
  className?: string;
}) {
  const { addItem } = useCart();
  const [state, setState] = useState<'idle' | 'loading' | 'added' | 'error'>('idle');
  const [note, setNote] = useState('');
  const [addedSize, setAddedSize] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function scheduleReset() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), 2200);
  }

  async function add() {
    if (state === 'loading' || state === 'added') return;
    setState('loading');
    setNote('');
    try {
      const product = await browserApi.catalogue.product(slug);
      const variant = product.variants.find((item) => item.availability.purchasable);
      if (!variant) {
        setState('error');
        setNote('Sold out — try another design');
        scheduleReset();
        return;
      }
      await addItem(variant.id, 1);
      setState('added');
      setAddedSize(variant.name);
      setNote(`Added to bag · Size ${variant.name}`);
      scheduleReset();
    } catch {
      setState('error');
      setNote('Could not add — try again');
      scheduleReset();
    }
  }

  const label =
    state === 'added'
      ? `${name} added to bag in size ${addedSize}`
      : state === 'error'
        ? `${name}: ${note}`
        : state === 'loading'
          ? `Adding ${name} to bag`
          : `Add ${name} to bag — picks the first size in stock`;

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        onClick={add}
        disabled={state === 'loading'}
        aria-label={label}
        title={state === 'idle' ? 'Add to bag' : note || undefined}
        className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-ink shadow-[3px_3px_0_0_var(--color-ink)] transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-80 ${TONES[tone]} ${className}`}
      >
        {state === 'added' ? (
          <Check className="h-5 w-5" strokeWidth={2.75} aria-hidden />
        ) : state === 'loading' ? (
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
        ) : (
          <Plus className="h-5 w-5" strokeWidth={2.75} aria-hidden />
        )}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {state === 'added' || state === 'error' ? note : ''}
      </span>
      {(state === 'added' || state === 'error') && (
        <span
          aria-hidden
          className={`animate-pop-in pointer-events-none absolute right-0 top-full z-20 mt-2 whitespace-nowrap rounded-full border-2 border-ink px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] ${
            state === 'added' ? 'bg-lime text-ink' : 'bg-coral text-ink'
          }`}
        >
          {note}
        </span>
      )}
    </span>
  );
}
