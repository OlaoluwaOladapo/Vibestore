'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, Sparkles, Star } from 'lucide-react';
import type { ProductCardDTO } from '@vibestore/shared';
import { HeroSearch } from './hero-search';
import { QuickAdd } from './quick-add';
import { availabilityStyle, money } from '@/lib/format';

export interface VibeTab {
  id: string;
  label: string;
  prompt: string;
  blurb: string;
  plinth: 'lime' | 'coral' | 'sky' | 'bubble';
  product: ProductCardDTO;
}

const PLINTH_BG: Record<VibeTab['plinth'], string> = {
  lime: 'bg-lime',
  coral: 'bg-coral',
  sky: 'bg-sky',
  bubble: 'bg-bubble',
};

export function VibeStage({ tabs }: { tabs: VibeTab[] }) {
  const [activeId, setActiveId] = useState(tabs[0]?.id ?? '');
  const activeIndex = Math.max(
    0,
    tabs.findIndex((tab) => tab.id === activeId),
  );
  const active = tabs[activeIndex] ?? tabs[0];

  return (
    <section className="relative overflow-hidden border-b-2 border-ink bg-canvas">
      {/* decorative shapes */}
      <Star
        aria-hidden
        className="animate-spin-slow pointer-events-none absolute -left-8 top-16 hidden h-20 w-20 fill-violet text-violet opacity-90 xl:block"
      />
      <Star
        aria-hidden
        className="animate-floaty pointer-events-none absolute bottom-10 left-[44%] hidden h-10 w-10 fill-coral text-coral lg:block"
      />
      <div aria-hidden className="bg-dots pointer-events-none absolute inset-x-0 bottom-0 h-40 opacity-60 [mask-image:linear-gradient(to_top,black,transparent)]" />

      <div className="container-page relative grid gap-12 py-10 sm:py-14 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:gap-12 lg:py-16">
        {/* ------------------------------- headline ------------------------------ */}
        <div>
          <p className="sticker -rotate-1 bg-lime text-ink">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            Original tees · AI shopping sidekick
          </p>

          <h1 className="display mt-6 text-[clamp(3.5rem,8vw,6.4rem)] text-ink">
            <span className="block">What&apos;s your</span>
            <span className="relative mt-1 inline-block whitespace-nowrap pb-2 pr-2">
              <span className="accent pr-1 text-violet">vibe</span>
              <span className="text-violet">?</span>
              <svg
                className="absolute bottom-0 left-0 h-3 w-[88%] text-violet sm:h-4"
                viewBox="0 0 200 14"
                preserveAspectRatio="none"
                aria-hidden
              >
                <path d="M3 9 C 35 1, 65 13, 98 7 S 160 2, 197 8" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
              </svg>
            </span>
          </h1>

          <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-ink-soft sm:text-[17px]">
            Pick a mood — or just type what you actually need. The assistant checks the live tee catalogue and serves up
            real matches: real designs, real prices, real stock, <span className="font-semibold text-ink">no made-up answers.</span>
          </p>

          <div className="mt-7 max-w-xl">
            <HeroSearch />
          </div>
          <p className="mono mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 pl-1 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
            <span>✦ Real prices</span>
            <span>✦ Live stock</span>
            <span>✦ Human help on request</span>
          </p>

          {/* vibe selector */}
          <div className="mt-9">
            <p className="mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted">Or pick a mood — the stage swaps</p>
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Pick a vibe">
              {tabs.map((tab) => {
                const selected = tab.id === active.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveId(tab.id)}
                    aria-pressed={selected}
                    className={`inline-flex items-center gap-2 rounded-full border-2 border-ink px-3.5 py-2 font-display text-[13.5px] font-bold tracking-[-0.01em] transition-all duration-200 ${
                      selected
                        ? '-translate-y-0.5 bg-ink text-canvas shadow-[3px_3px_0_0_var(--color-violet)]'
                        : 'bg-white text-ink hover:-translate-y-0.5 hover:bg-lime'
                    }`}
                  >
                    {selected && <span className="h-2 w-2 rounded-full bg-lime" aria-hidden />}
                    {tab.label}
                  </button>
                );
              })}
            </div>
            {active && (
              <p key={active.id} className="animate-pop-in mt-3 pl-1 text-sm text-ink-soft/85" aria-live="polite">
                {active.blurb}
              </p>
            )}
          </div>
        </div>

        {/* -------------------------------- stage -------------------------------- */}
        {active && (
          <div className="relative mx-auto w-full max-w-[33rem]">
            <div aria-hidden className="absolute -right-4 -top-5 hidden h-24 w-24 rounded-full border-2 border-ink bg-coral sm:block" />
            <div aria-hidden className="absolute -bottom-6 -left-5 hidden h-20 w-20 rotate-12 rounded-2xl border-2 border-ink bg-sky sm:block" />

            <div
              key={active.id}
              id="vibe-stage"
              role="region"
              aria-label={`${active.label} pick`}
              className={`animate-pop-in relative overflow-hidden rounded-[2.5rem] border-2 border-ink p-4 text-ink shadow-[10px_10px_0_0_var(--color-ink)] sm:p-5 ${PLINTH_BG[active.plinth]}`}
            >
              <div className="mb-4 flex items-center justify-between gap-3">
                <span className="sticker -rotate-2 bg-white text-ink">Vibe: {active.label}</span>
                <span className="mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-ink/70">
                  {String(activeIndex + 1).padStart(2, '0')} / {String(tabs.length).padStart(2, '0')}
                </span>
              </div>

              <div className="relative overflow-hidden rounded-[1.75rem] border-2 border-ink bg-white">
                <Link href={`/products/${active.product.slug}`} className="block" aria-label={`View ${active.product.name}`}>
                  {active.product.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={active.product.image.url}
                      alt={active.product.image.alt}
                      className="aspect-[5/4] w-full object-cover transition-transform duration-700 ease-out hover:scale-[1.06]"
                      loading="eager"
                      fetchPriority="high"
                    />
                  ) : (
                    <div className="grid aspect-[5/4] place-items-center text-sm text-muted">No image</div>
                  )}
                </Link>

                {active.product.badge && (
                  <span className="badge pointer-events-none absolute left-4 top-4 -rotate-2 border-2 border-ink bg-ink px-3 py-1.5 text-[11px] text-canvas">
                    {active.product.badge}
                  </span>
                )}

                <div className="pointer-events-none absolute bottom-4 left-4 -rotate-2 rounded-2xl border-2 border-ink bg-lime px-4 py-2 text-ink shadow-[4px_4px_0_0_var(--color-ink)]">
                  <span className="mono block text-[9px] font-bold uppercase tracking-[0.12em] text-ink/70">Price</span>
                  <span className="font-display text-[1.55rem] font-extrabold leading-none tracking-[-0.04em]">
                    {money(active.product.price.amountMinor, active.product.price.currency)}
                  </span>
                </div>

                <div className="absolute bottom-4 right-4">
                  <QuickAdd slug={active.product.slug} name={active.product.name} tone="ink" />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-1">
                <div className="min-w-0">
                  <p className="mono text-[10px] font-bold uppercase tracking-[0.1em] text-ink/65">{active.product.category.name}</p>
                  <Link
                    href={`/products/${active.product.slug}`}
                    className="font-display text-[1.7rem] font-extrabold leading-[1.02] tracking-[-0.04em] text-ink underline-offset-4 hover:underline"
                  >
                    {active.product.name}
                  </Link>
                </div>
                <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-white px-3 py-1.5 text-xs font-semibold text-ink">
                  <span
                    className={`h-2 w-2 rounded-full ${availabilityStyle(active.product.availability.state).dot}`}
                    aria-hidden
                  />
                  {availabilityStyle(active.product.availability.state).label}
                </span>
              </div>

              <Link
                href={`/ai-shopping?q=${encodeURIComponent(active.prompt)}`}
                className="mt-4 flex items-center justify-between gap-3 rounded-2xl border-2 border-dashed border-ink bg-white/85 px-4 py-3 text-ink transition-all hover:-translate-y-0.5 hover:bg-white"
              >
                <span className="min-w-0 text-[13px] font-medium leading-snug">
                  <span className="mono mr-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-violet">Ask AI</span>
                  “{active.prompt}”
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden />
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
