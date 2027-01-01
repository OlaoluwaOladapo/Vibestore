import Link from 'next/link';
import type { Metadata } from 'next';
import { Compass, HeartHandshake, Sparkles, Store } from 'lucide-react';

export const metadata: Metadata = {
  title: 'About VibeStore',
  description: 'Why VibeStore exists and how we think about curation, technology and trust.',
};

const PRINCIPLES = [
  {
    icon: Compass,
    title: 'Curation over clutter',
    body: 'We would rather offer a smaller selection we can stand behind than an endless aisle. Every product earns its place.',
  },
  {
    icon: Sparkles,
    title: 'Technology that helps',
    body: 'Our AI shopping assistant is designed to narrow things down, answer plainly and hand over to a person whenever it should.',
  },
  {
    icon: HeartHandshake,
    title: 'Honest by default',
    body: 'We only show prices, stock and delivery details we can verify. When something is uncertain, we say so.',
  },
  {
    icon: Store,
    title: 'Built with care',
    body: 'From how a product card feels to how quickly checkout loads, the details are the product.',
  },
];

export default function AboutPage() {
  return (
    <div>
      <section className="border-b border-line bg-warm">
        <div className="container-page py-16 sm:py-24">
          <div className="max-w-3xl">
            <p className="eyebrow mb-4">About VibeStore</p>
            <h1 className="display text-5xl leading-[1.02] text-ink sm:text-6xl">
              A calmer way to find <span className="italic text-violet">the right thing.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-ink-soft sm:text-lg">
              VibeStore is a considered online shop for useful, well-made products — paired with an assistant that helps you
              choose instead of overwhelming you. We are building it in the open, one thoughtful detail at a time.
            </p>
          </div>
        </div>
      </section>

      <section className="container-page py-16 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
          <div>
            <p className="eyebrow mb-3">Our point of view</p>
            <h2 className="display text-3xl text-ink sm:text-4xl">Shopping should feel lighter, not louder.</h2>
          </div>
          <div className="prose-vibe">
            <p>
              Most online shops compete for attention with endless options, countdown timers and claims that are hard to verify.
              We think there is a better way: a focused catalogue, clear information and a little intelligent help when you need
              it.
            </p>
            <p>
              VibeStore is built around three ideas — a deliberately curated selection, a transparent shopping experience, and an
              AI assistant that works from real catalogue, stock and order data rather than guesses.
            </p>
            <p>
              This site is currently a pre-launch build. Our final specialist category, catalogue, fulfilment model, legal entity
              and delivery regions are still being confirmed. Nothing here should be read as a binding commercial offer yet.
            </p>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-warm py-16 sm:py-20">
        <div className="container-page">
          <div className="mb-10 max-w-2xl">
            <p className="eyebrow mb-3">What guides us</p>
            <h2 className="display text-3xl text-ink sm:text-4xl">Four principles, applied daily.</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PRINCIPLES.map((item) => (
              <div key={item.title} className="rounded-2xl border border-line bg-canvas p-6">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-violet-soft text-violet">
                  <item.icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-base font-semibold text-ink">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container-page py-16 sm:py-20">
        <div className="panel flex flex-col items-start justify-between gap-6 p-8 sm:p-10 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <h2 className="display text-3xl text-ink">Curious how the assistant works?</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              It answers from the live catalogue, tells you when it does not know, and can hand you to a human at any time.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/ai-shopping" className="btn btn-primary">
              Try the assistant
            </Link>
            <Link href="/contact" className="btn btn-outline">
              Talk to us
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
