import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { serverApi } from '@/lib/api';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Categories' };

const DOT_TONES = ['bg-violet', 'bg-coral', 'bg-lime', 'bg-bubble', 'bg-sky'];

export default async function CategoriesPage() {
  const categories = await serverApi.catalogue.categories().catch(() => []);

  return (
    <div className="container-page py-10 sm:py-14">
      <header className="mb-10 max-w-3xl">
        <p className="sticker -rotate-1 bg-sky text-ink">Find your fit</p>
        <h1 className="display mt-6 text-[clamp(3rem,9vw,5.5rem)] text-ink">
          Shop by category<span className="text-violet">.</span>
        </h1>
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-soft/85 sm:text-base">
          Five short racks: graphic, statement, long-sleeve, cropped and everyday tees. Pick a corner and skip the endless
          scrolling.
        </p>
      </header>

      {categories.length > 0 ? (
        <ul className="flex flex-col gap-3.5">
          {categories.map((category, index) => (
            <li key={category.id}>
              <Link
                href={`/categories/${category.slug}`}
                className="group flex items-center justify-between gap-4 rounded-[1.5rem] border-2 border-ink bg-white px-5 py-5 shadow-[5px_5px_0_0_var(--color-ink)] transition-all duration-200 hover:-translate-y-1 hover:bg-lime hover:shadow-[8px_9px_0_0_var(--color-ink)] sm:px-7 sm:py-6"
              >
                <span className="flex min-w-0 items-center gap-4 sm:gap-6">
                  <span className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 border-ink ${DOT_TONES[index % DOT_TONES.length]}`} aria-hidden />
                  <span className="min-w-0">
                    <span className="flex items-baseline gap-3">
                      <span className="mono text-[11px] font-bold text-muted group-hover:text-ink">0{index + 1}</span>
                      <span className="font-display text-[1.7rem] font-extrabold leading-none tracking-[-0.045em] text-ink sm:text-[2.25rem]">
                        {category.name}
                      </span>
                    </span>
                    {category.description && (
                      <span className="mt-2 block max-w-2xl text-[13.5px] leading-snug text-ink-soft/80 sm:text-sm">{category.description}</span>
                    )}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-4">
                  <span className="mono hidden text-right text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted group-hover:text-ink md:block">
                    {category.productCount} {category.productCount === 1 ? 'product' : 'products'}
                  </span>
                  <span className="grid h-11 w-11 place-items-center rounded-full border-2 border-ink bg-canvas text-ink transition-all duration-200 group-hover:rotate-45 group-hover:bg-ink group-hover:text-canvas">
                    <ArrowUpRight className="h-5 w-5" aria-hidden />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="panel p-12 text-center text-sm text-muted">Categories are temporarily unavailable.</div>
      )}

      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-[1.75rem] border-2 border-ink bg-violet p-6 text-white shadow-[6px_6px_0_0_var(--color-ink)] sm:p-8">
        <div>
          <p className="mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-lime">Not sure where to start?</p>
          <p className="mt-2 font-display text-[1.8rem] font-extrabold leading-none tracking-[-0.04em] sm:text-[2.2rem]">
            Let the assistant pick for you.
          </p>
        </div>
        <Link href="/ai-shopping" className="btn btn-lime">
          Ask the assistant
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
