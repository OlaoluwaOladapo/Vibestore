'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Sparkles } from 'lucide-react';

const PLACEHOLDERS = [
  'tee designs under ₦20,000…',
  'something loud for a night out…',
  'long-sleeve tees for a slow weekend…',
  'which tee makes a good gift?…',
  'compare Main Character and Studio Arc…',
];

export function HeroSearch({ id = 'hero-ai-search', variant = 'hero' }: { id?: string; variant?: 'hero' | 'band' }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [placeholderIndex, setPlaceholderIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setPlaceholderIndex((index) => (index + 1) % PLACEHOLDERS.length), 3200);
    return () => clearInterval(timer);
  }, []);

  function ask(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/ai-shopping?q=${encodeURIComponent(trimmed)}` : '/ai-shopping');
  }

  const band = variant === 'band';

  return (
    <form
      onSubmit={ask}
      role="search"
      className={`flex w-full items-center gap-2 rounded-[1.4rem] border-2 border-ink bg-white p-2 pl-4 transition-all duration-200 focus-within:-translate-y-0.5 ${
        band
          ? 'shadow-[6px_6px_0_0_var(--color-lime)] focus-within:shadow-[9px_9px_0_0_var(--color-lime)]'
          : 'shadow-[6px_6px_0_0_var(--color-ink)] focus-within:shadow-[9px_9px_0_0_var(--color-violet)]'
      }`}
    >
      <Sparkles className="h-5 w-5 shrink-0 text-violet" aria-hidden />
      <label htmlFor={id} className="sr-only">
        Ask the VibeStore assistant
      </label>
      <input
        id={id}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="h-11 min-w-0 flex-1 bg-transparent px-1.5 text-[14px] font-medium text-ink outline-none placeholder:font-normal placeholder:text-muted/85 sm:text-[15px]"
        placeholder={`Try: ${PLACEHOLDERS[placeholderIndex]}`}
        autoComplete="off"
      />
      <button
        type="submit"
        className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-[1rem] border-2 border-ink px-4 font-display text-[14px] font-extrabold tracking-[-0.01em] transition-all duration-150 hover:-translate-y-0.5 sm:px-5 ${
          band ? 'bg-lime text-ink hover:bg-ink hover:text-canvas' : 'bg-violet text-white hover:bg-ink'
        }`}
      >
        <span className="hidden sm:inline">Ask the assistant</span>
        <span className="sm:hidden">Ask</span>
        <ArrowUpRight className="h-4 w-4" aria-hidden />
      </button>
    </form>
  );
}
