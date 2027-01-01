import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  MessageCircle,
  PackageCheck,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import type { ProductCardDTO } from '@vibestore/shared';
import { serverApi } from '@/lib/api';
import { ProductCard, SectionHeading } from '@/components/product-card';
import { HeroSearch } from '@/components/hero-search';
import { VibeStage, type VibeTab } from '@/components/vibe-stage';
import { CollectionTile } from '@/components/collection-tile';

export const dynamic = 'force-dynamic';

const TICKER_ITEMS = [
  'Ask in plain English',
  'Real catalogue',
  'Real prices',
  'Live stock',
  'Human help on request',
  'Find your vibe',
];

const VIBE_DEFS: {
  id: string;
  label: string;
  slug: string;
  prompt: string;
  blurb: string;
  plinth: VibeTab['plinth'];
}[] = [
  {
    id: 'main-character',
    label: 'Main character',
    slug: 'main-character',
    prompt: 'Show me tees with a big, loud print for a night out',
    blurb: 'Loud graphics, oversized cuts, zero wallflower energy.',
    plinth: 'lime',
  },
  {
    id: 'slow-sunday',
    label: 'Slow Sunday',
    slug: 'slow-sunday',
    prompt: 'Which long-sleeve tee suits a slow weekend?',
    blurb: 'Soft colours and long sleeves for doing less.',
    plinth: 'coral',
  },
  {
    id: 'good-mood',
    label: 'Good mood',
    slug: 'pocket-sunshine',
    prompt: 'Do you have a tee with a sun on it?',
    blurb: 'Pocket-sized sunshine and other small joys.',
    plinth: 'sky',
  },
  {
    id: 'under-20k',
    label: 'Under ₦20k',
    slug: 'good-ideas-club',
    prompt: 'Tee designs under ₦20,000',
    blurb: 'Graphic tees that go easy on the wallet.',
    plinth: 'bubble',
  },
];

const AI_PROMPTS = [
  { text: 'Tee designs under ₦20,000', tone: 'bg-lime text-ink', tilt: '-rotate-2' },
  { text: 'Something loud for a night out', tone: 'bg-sky text-ink', tilt: 'rotate-1' },
  { text: 'Long-sleeve tees for slow weekends', tone: 'bg-coral text-ink', tilt: '-rotate-1' },
  { text: 'Which tee makes a good gift?', tone: 'bg-violet text-white', tilt: 'rotate-2' },
  { text: 'Compare Main Character vs Studio Arc', tone: 'bg-canvas text-ink', tilt: '-rotate-1' },
  { text: 'Got a tee with a sun on it?', tone: 'bg-bubble text-ink', tilt: 'rotate-1' },
];

const TRUST_ITEMS = [
  {
    icon: ShieldCheck,
    tone: 'bg-lime',
    title: 'Secure checkout',
    body: 'Protected sessions and provider-hosted payments.',
  },
  {
    icon: Sparkles,
    tone: 'bg-sky',
    title: 'Grounded AI assistant',
    body: 'Answers come from the live catalogue — never invented prices, stock or delivery dates.',
  },
  {
    icon: MessageCircle,
    tone: 'bg-violet-soft',
    title: 'Humans on request',
    body: 'Ask for a person whenever you would rather talk to the team.',
  },
  {
    icon: PackageCheck,
    tone: 'bg-coral-soft',
    title: 'Order tracking',
    body: 'Follow each order from confirmation through to delivery.',
  },
];

export default async function HomePage() {
  const [productsResponse, categories, collections] = await Promise.all([
    serverApi.catalogue.products({ pageSize: 12 }).catch(() => null),
    serverApi.catalogue.categories().catch(() => []),
    serverApi.catalogue.collections().catch(() => []),
  ]);

  const products = productsResponse?.items ?? [];
  const bySlug = new Map<string, ProductCardDTO>(products.map((product) => [product.slug, product]));

  const vibeTabs: VibeTab[] = VIBE_DEFS.flatMap(({ slug, ...tab }, index) => {
    const product = bySlug.get(slug) ?? products[index];
    return product ? [{ ...tab, product }] : [];
  });

  return (
    <>
      {/* ------------------------------ hero + stage ----------------------------- */}
      {vibeTabs.length > 0 ? (
        <VibeStage tabs={vibeTabs} />
      ) : (
        <section className="border-b-2 border-ink bg-canvas">
          <div className="container-page py-16 text-center sm:py-24">
            <p className="sticker inline-flex -rotate-1 bg-lime text-ink">
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              Your AI shopping sidekick
            </p>
            <h1 className="display mx-auto mt-6 max-w-4xl text-[clamp(3.2rem,9vw,6.5rem)]">
              What&apos;s your <span className="accent text-violet">vibe</span>?
            </h1>
            <p className="mx-auto mt-5 max-w-lg text-[15px] leading-relaxed text-ink-soft sm:text-[17px]">
              Tell the assistant what you need. It searches the live catalogue and answers with real products, prices and
              stock — never invented details.
            </p>
            <div className="mx-auto mt-8 max-w-xl text-left">
              <HeroSearch />
            </div>
          </div>
        </section>
      )}

      {/* ---------------------------------- ticker -------------------------------- */}
      <section aria-label="Why VibeStore" className="overflow-hidden border-b-2 border-ink bg-violet py-4 sm:py-5">
        <div className="relative -mx-4 rotate-[-1.1deg] border-y-2 border-ink bg-lime py-3 text-ink">
          <div className="marquee">
            <div className="marquee-track">
              {[0, 1].map((group) => (
                <div key={group} className="flex shrink-0 items-center" aria-hidden={group === 1}>
                  {TICKER_ITEMS.map((item) => (
                    <span
                      key={item}
                      className="flex items-center whitespace-nowrap px-5 font-display text-[15px] font-extrabold uppercase leading-none tracking-[-0.015em] sm:px-7 sm:text-[1.2rem]"
                    >
                      {item}
                      <Star className="ml-5 h-3.5 w-3.5 fill-ink sm:ml-7 sm:h-4 sm:w-4" aria-hidden />
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------- the shelf ------------------------------ */}
      <section className="container-page py-16 sm:py-20">
        <SectionHeading
          tag="01 — The rail"
          title="Tees worth talking about."
          description="Original VibeStore T-shirt designs — loud, soft, long-sleeved or cropped. Tap the + on any tee to drop it straight in your bag (it picks the first size in stock)."
          href="/shop"
          linkLabel={`Shop all ${productsResponse?.total ?? products.length} tees`}
        />
        {products.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {products.slice(0, 8).map((product, index) => (
              <ProductCard key={product.id} product={product} index={index} priority={index < 4} />
            ))}
          </div>
        ) : (
          <div className="panel p-10 text-center text-sm text-muted">
            The catalogue is temporarily unavailable. Please try again in a moment.
          </div>
        )}
      </section>

      {/* ---------------------------------- AI band -------------------------------- */}
      <section className="relative overflow-hidden border-y-2 border-ink bg-ink text-canvas">
        <div aria-hidden className="bg-dots-dark pointer-events-none absolute inset-0 opacity-70" />
        <Star aria-hidden className="animate-spin-slow pointer-events-none absolute -left-12 top-8 h-40 w-40 fill-violet text-violet opacity-90 sm:h-52 sm:w-52" />
        <Star aria-hidden className="animate-floaty pointer-events-none absolute right-[6%] top-14 hidden h-16 w-16 fill-lime text-lime md:block" />
        <Star aria-hidden className="animate-wiggle pointer-events-none absolute bottom-12 left-[10%] hidden h-10 w-10 fill-coral text-coral md:block" />

        <div className="container-page relative py-16 text-center sm:py-24">
          <p className="sticker inline-flex rotate-[-2deg] bg-lime text-ink">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            02 — The assistant
          </p>
          <h2 className="display mx-auto mt-7 max-w-4xl text-[clamp(2.9rem,7.6vw,5.9rem)] text-canvas">
            Can&apos;t decide? <span className="accent text-lime">Just ask.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-[15px] leading-relaxed text-canvas/75 sm:text-base">
            Give it a mood, a fit, a budget or a person. It searches the live tee catalogue and answers with real matches
            — it won&apos;t invent prices, stock, delivery dates or promises.
          </p>

          <div className="mx-auto mt-8 max-w-2xl text-left">
            <HeroSearch id="band-ai-search" variant="band" />
          </div>

          <div className="mx-auto mt-9 flex max-w-3xl flex-wrap items-center justify-center gap-x-3 gap-y-3">
            {AI_PROMPTS.map((prompt) => (
              <Link
                key={prompt.text}
                href={`/ai-shopping?q=${encodeURIComponent(prompt.text)}`}
                className={`sticker normal-case transition-transform duration-200 hover:rotate-0 hover:-translate-y-1 ${prompt.tone} ${prompt.tilt}`}
              >
                <span className="font-display text-[13.5px] font-bold normal-case tracking-[-0.01em]">{prompt.text}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            ))}
          </div>

          <p className="mono mt-10 text-[10.5px] font-bold uppercase tracking-[0.12em] text-canvas/55">
            Grounded in live stock · Human handoff on request ·{' '}
            <Link href="/ai-shopping" className="text-lime underline decoration-lime/50 underline-offset-4 hover:decoration-lime">
              How it works
            </Link>
          </p>
        </div>
      </section>

      {/* --------------------------------- collections ----------------------------- */}
      {collections.length > 0 && (
        <section className="container-page py-16 sm:py-20">
          <SectionHeading
            tag="03 — Collections"
            title="Steal the whole look."
            description="Four edits built around a mood — loud, slow, fresh off the press or pocket-sized."
            href="/collections"
            linkLabel="All collections"
          />
          <div className="grid gap-5 md:grid-cols-2">
            {collections.slice(0, 4).map((collection, index) => (
              <CollectionTile key={collection.id} collection={collection} index={index} />
            ))}
          </div>
        </section>
      )}

      {/* ---------------------------------- categories ----------------------------- */}
      {categories.length > 0 && (
        <section className="border-y-2 border-ink bg-warm">
          <div className="container-page grid gap-10 py-16 sm:py-20 lg:grid-cols-[0.82fr_1.18fr] lg:gap-16">
            <div>
              <p className="mono mb-5 inline-flex items-center gap-2 rounded-full border-2 border-ink bg-white px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.09em] text-ink shadow-[2px_2px_0_0_var(--color-ink)]">
                04 — Categories
              </p>
              <h2 className="display text-[2.6rem] text-ink sm:text-[3.5rem]">Pick a corner of the rail.</h2>
              <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-ink-soft/85">
                From graphic tees to long sleeves and cropped cuts — each rack is small on purpose, so the right tee is
                easy to find.
              </p>
              <Link href="/categories" className="btn btn-dark mt-7">
                All categories
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>

            <ul className="flex flex-col gap-3">
              {categories.slice(0, 5).map((category, index) => (
                <li key={category.id}>
                  <Link
                    href={`/categories/${category.slug}`}
                    className="group flex items-center justify-between gap-4 rounded-2xl border-2 border-ink bg-white px-4 py-4 shadow-[4px_4px_0_0_var(--color-ink)] transition-all duration-200 hover:-translate-y-1 hover:bg-lime hover:shadow-[7px_8px_0_0_var(--color-ink)] sm:px-5"
                  >
                    <span className="flex min-w-0 items-baseline gap-3 sm:gap-4">
                      <span className="mono text-[11px] font-bold text-muted group-hover:text-ink">0{index + 1}</span>
                      <span className="truncate font-display text-[1.5rem] font-extrabold leading-none tracking-[-0.04em] text-ink sm:text-[2rem]">
                        {category.name}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3">
                      <span className="mono hidden text-[10px] font-bold uppercase tracking-[0.08em] text-muted group-hover:text-ink sm:inline">
                        {category.productCount} {category.productCount === 1 ? 'product' : 'products'}
                      </span>
                      <span className="grid h-9 w-9 place-items-center rounded-full border-2 border-ink bg-canvas text-ink transition-all duration-200 group-hover:rotate-45 group-hover:bg-ink group-hover:text-canvas">
                        <ArrowUpRight className="h-4 w-4" aria-hidden />
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ----------------------------------- business ------------------------------ */}
      <section className="container-page py-16 sm:py-20">
        <div className="relative overflow-hidden rounded-[2.5rem] border-2 border-ink bg-coral p-7 text-ink shadow-[10px_10px_0_0_var(--color-ink)] sm:p-12">
          <Star aria-hidden className="animate-spin-slow pointer-events-none absolute -right-12 -top-12 h-36 w-36 fill-lime text-ink opacity-95 sm:h-48 sm:w-48 lg:h-56 lg:w-56" />
          <div className="relative grid gap-8 lg:grid-cols-[1.3fr_0.7fr] lg:items-end">
            <div>
              <p className="sticker rotate-[-1.5deg] bg-white text-ink">05 — For teams &amp; spaces</p>
              <h2 className="display mt-6 max-w-2xl pr-20 text-[2.6rem] sm:text-[3.8rem] lg:pr-0">
                Buying tees for the studio? <span className="accent">Make it a vibe.</span>
              </h2>
              <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-ink/80">
                Apply for a business account to unlock business pricing on bulk tee orders, consolidated invoicing and a
                dedicated purchasing profile. Every application is reviewed by our team.
              </p>
            </div>
            <div className="relative flex flex-col gap-3 sm:flex-row sm:flex-wrap lg:flex-col lg:items-start">
              <Link href="/business" className="btn btn-dark">
                Explore business purchasing
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link href="/business/apply" className="btn btn-light">
                Apply for an account
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------ trust -------------------------------- */}
      <section className="container-page pb-16 sm:pb-20">
        <div className="mb-5 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="mono text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted">The fine print, minus the fine print</p>
          <p className="text-xs text-muted">
            Demo build: every tee graphic is provisional studio artwork for VibeStore — final prints, fits and fabric
            details are still being confirmed.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {TRUST_ITEMS.map((item) => (
            <div
              key={item.title}
              className="flex items-start gap-3.5 rounded-2xl border-2 border-ink bg-white p-5 shadow-[4px_4px_0_0_var(--color-ink)] transition-transform duration-200 hover:-translate-y-1"
            >
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-ink ${item.tone}`}>
                <item.icon className="h-[18px] w-[18px] text-ink" aria-hidden />
              </span>
              <div>
                <p className="font-display text-[15px] font-extrabold leading-tight tracking-[-0.02em] text-ink">{item.title}</p>
                <p className="mt-1.5 text-[13px] leading-snug text-ink-soft/80">{item.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
