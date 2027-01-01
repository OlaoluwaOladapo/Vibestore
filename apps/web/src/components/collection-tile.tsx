import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { CollectionDTO } from '@vibestore/shared';

const TONES = [
  {
    bg: 'bg-violet',
    text: 'text-white',
    sub: 'text-white/80',
    count: 'bg-lime text-ink',
    arrow: 'border-white text-white group-hover:border-ink group-hover:bg-lime group-hover:text-ink',
  },
  {
    bg: 'bg-lime',
    text: 'text-ink',
    sub: 'text-ink/70',
    count: 'bg-ink text-canvas',
    arrow: 'border-ink text-ink group-hover:bg-ink group-hover:text-canvas',
  },
  {
    bg: 'bg-coral',
    text: 'text-ink',
    sub: 'text-ink/75',
    count: 'bg-white text-ink',
    arrow: 'border-ink text-ink group-hover:bg-ink group-hover:text-canvas',
  },
  {
    bg: 'bg-sky',
    text: 'text-ink',
    sub: 'text-ink/75',
    count: 'bg-white text-ink',
    arrow: 'border-ink text-ink group-hover:bg-ink group-hover:text-canvas',
  },
];

export function CollectionTile({ collection, index }: { collection: CollectionDTO; index: number }) {
  const tone = TONES[index % TONES.length];

  return (
    <Link
      href={`/collections/${collection.slug}`}
      className={`group relative flex min-h-[17rem] flex-col justify-between gap-5 overflow-hidden rounded-[2.25rem] border-2 border-ink p-6 shadow-[6px_6px_0_0_var(--color-ink)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[9px_10px_0_0_var(--color-ink)] sm:min-h-[19rem] sm:p-7 ${tone.bg} ${tone.text}`}
    >
      <span aria-hidden className="bg-dots pointer-events-none absolute inset-0 opacity-20" />

      <div className="relative flex items-start justify-between gap-4">
        <span
          className={`mono inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-1 text-[10px] font-bold uppercase tracking-[0.1em] ${tone.count}`}
        >
          {collection.productCount} {collection.productCount === 1 ? 'tee' : 'tees'}
        </span>
        <span
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 transition-all duration-300 group-hover:rotate-45 ${tone.arrow}`}
        >
          <ArrowUpRight className="h-5 w-5" aria-hidden />
        </span>
      </div>

      <div className="relative flex items-end justify-between gap-3 sm:gap-5">
        <div className="min-w-0 flex-1">
          <h3 className={`break-words font-display text-[1.65rem] font-extrabold leading-[0.94] tracking-[-0.045em] sm:text-[2.1rem] lg:text-[2.6rem] ${tone.text}`}>
            {collection.title}
          </h3>
          {collection.description && (
            <p className={`mt-2.5 line-clamp-2 max-w-[17rem] text-[12.5px] leading-snug sm:text-[13px] ${tone.sub}`}>{collection.description}</p>
          )}
        </div>
        {collection.heroImageUrl && (
          <div className="relative h-24 w-24 shrink-0 -rotate-3 overflow-hidden rounded-2xl border-2 border-ink bg-white shadow-[4px_4px_0_0_var(--color-ink)] transition-transform duration-500 group-hover:rotate-3 group-hover:scale-105 sm:h-28 sm:w-28 lg:h-36 lg:w-36">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={collection.heroImageUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
          </div>
        )}
      </div>
    </Link>
  );
}
