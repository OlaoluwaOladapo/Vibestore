import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import { NewsletterForm } from './newsletter-form';

const COLUMNS = [
  {
    title: 'Shop',
    links: [
      { href: '/shop', label: 'All products' },
      { href: '/collections', label: 'Collections' },
      { href: '/categories', label: 'Categories' },
      { href: '/search', label: 'Search' },
      { href: '/compare', label: 'Compare' },
    ],
  },
  {
    title: 'Support',
    links: [
      { href: '/help', label: 'Help centre' },
      { href: '/contact', label: 'Contact us' },
      { href: '/shipping-and-returns', label: 'Shipping & returns' },
      { href: '/account', label: 'Track an order' },
      { href: '/ai-shopping', label: 'AI shopping assistant' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/about', label: 'About VibeStore' },
      { href: '/business', label: 'Business purchasing' },
      { href: '/terms', label: 'Terms of service' },
      { href: '/privacy', label: 'Privacy & cookies' },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden border-t-2 border-ink bg-ink text-canvas">
      <div className="container-page pt-14 sm:pt-20">
        <div className="grid gap-12 lg:grid-cols-[1.05fr_1.25fr]">
          <div>
            <Link href="/" className="inline-flex items-center gap-2.5" aria-label="VibeStore home">
              <span className="grid h-10 w-10 place-items-center rounded-full border-2 border-ink bg-lime">
                <Sparkles className="h-5 w-5 text-ink" strokeWidth={2.6} aria-hidden />
              </span>
              <span className="font-display text-4xl font-extrabold leading-none tracking-[-0.055em] text-canvas">
                Vibe<span className="text-lime">Store</span>
              </span>
            </Link>
            <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-canvas/75">
              Original T-shirt designs with a point of view — and an assistant that helps you find the right one without
              the guesswork.
            </p>

            <div className="mt-8 max-w-md rounded-[1.75rem] border-2 border-ink bg-canvas p-5 text-ink shadow-[6px_6px_0_0_var(--color-violet)] sm:p-6">
              <p className="mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-violet">Good mail only</p>
              <p className="mt-2 font-display text-[1.65rem] font-extrabold leading-[1.02] tracking-[-0.04em] text-ink">
                New tees, straight to your inbox.
              </p>
              <div className="mt-4">
                <NewsletterForm compact />
              </div>
              <p className="mt-3 text-xs text-muted">New designs and studio notes. Unsubscribe anytime.</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {COLUMNS.map((column) => (
              <div key={column.title}>
                <h2 className="mono mb-4 text-[10.5px] font-bold uppercase tracking-[0.12em] text-lime">{column.title}</h2>
                <ul className="space-y-3">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-sm text-canvas/80 underline-offset-4 transition-colors hover:text-lime hover:underline"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-white/15 pb-8 pt-6 text-[11px] text-canvas/55 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} VibeStore. All rights reserved.</p>
          <p className="max-w-2xl sm:text-right">
            Demo build: tee artwork, pricing, fits, delivery options and policy copy are provisional pending final designs
            and business approval.
          </p>
        </div>
      </div>

      {/* oversized outlined wordmark */}
      <div aria-hidden className="pointer-events-none select-none overflow-hidden">
        <p className="display -mb-[0.22em] whitespace-nowrap text-center text-[20vw] leading-[0.78] text-transparent [-webkit-text-stroke:2px_rgba(255,248,238,0.22)]">
          VibeStore*
        </p>
      </div>
    </footer>
  );
}
