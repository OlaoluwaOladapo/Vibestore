import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { ProductCardDTO } from '@vibestore/shared';
import { availabilityStyle, money } from '@/lib/format';
import { QuickAdd } from './quick-add';

const PLINTHS = ['bg-lime', 'bg-sky', 'bg-coral', 'bg-bubble'];

export function ProductCard({ product, priority = false, index = 0 }: { product: ProductCardDTO; priority?: boolean; index?: number }) {
  const availability = availabilityStyle(product.availability.state);
  const onSale = product.price.compareAtMinor && product.price.compareAtMinor > product.price.amountMinor;
  const plinth = PLINTHS[index % PLINTHS.length];

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[1.75rem] border-2 border-ink bg-white shadow-[5px_5px_0_0_var(--color-ink)] transition-all duration-300 hover:-translate-x-0.5 hover:-translate-y-1 hover:shadow-[8px_9px_0_0_var(--color-violet)]">
      <div className={`relative aspect-square border-b-2 border-ink p-3 ${plinth}`}>
        <div className="relative h-full w-full overflow-hidden rounded-[1.15rem] border-2 border-ink bg-white">
          <Link href={`/products/${product.slug}`} className="absolute inset-0 block" aria-label={`View ${product.name}`}>
            {product.image ? (
              // Product art is local SVG/optimised raster; plain img keeps SVG support simple.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={product.image.url}
                alt={product.image.alt}
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:rotate-1 group-hover:scale-[1.07]"
                loading={priority ? 'eager' : 'lazy'}
              />
            ) : (
              <span className="grid h-full place-items-center text-sm text-muted">No image</span>
            )}
          </Link>
          <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-col items-start gap-1.5">
            {product.badge && (
              <span className="badge -rotate-2 border-2 border-ink bg-ink px-2.5 py-1 text-canvas">{product.badge}</span>
            )}
            {onSale && (
              <span className="badge rotate-1 border-2 border-ink bg-coral px-2.5 py-1 text-ink">Sale</span>
            )}
            {!product.availability.purchasable && (
              <span className="badge rotate-1 border-2 border-ink bg-white px-2.5 py-1 text-ink">Sold out</span>
            )}
          </div>
        </div>
        <div className="absolute bottom-5 right-5 z-10">
          <QuickAdd slug={product.slug} name={product.name} />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4 pt-3.5">
        <p className="mono text-[10px] font-bold uppercase tracking-[0.1em] text-muted">{product.category.name}</p>
        <h3 className="mt-1.5 font-display text-[1.22rem] font-extrabold leading-[1.03] tracking-[-0.035em] text-ink">
          <Link href={`/products/${product.slug}`} className="transition-colors hover:text-violet">
            {product.name}
          </Link>
        </h3>
        {product.tagline && <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-snug text-ink-soft/80">{product.tagline}</p>}

        <div className="mt-auto flex flex-col items-start gap-2 pt-4 min-[480px]:flex-row min-[480px]:items-end min-[480px]:justify-between">
          <div className="min-w-0">
            <p className="font-display text-[1.2rem] font-extrabold leading-none tracking-[-0.03em] text-ink">
              {money(product.price.amountMinor, product.price.currency)}
            </p>
            {onSale && (
              <p className="mt-1 text-xs text-muted line-through">
                {money(product.price.compareAtMinor ?? 0, product.price.currency)}
              </p>
            )}
          </div>
          <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-ink/15 bg-warm px-2 py-1 text-[10.5px] font-semibold ${availability.text}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${availability.dot}`} aria-hidden />
            {availability.label}
          </span>
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products }: { products: ProductCardDTO[] }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4">
      {products.map((product, index) => (
        <ProductCard key={product.id} product={product} priority={index < 4} index={index} />
      ))}
    </div>
  );
}

export function SectionHeading({
  tag,
  title,
  description,
  href,
  linkLabel = 'View all',
}: {
  tag?: string;
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-5 sm:mb-10">
      <div className="max-w-2xl">
        {tag && (
          <p className="mono mb-4 inline-flex items-center gap-2 rounded-full border-2 border-ink bg-white px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.09em] text-ink shadow-[2px_2px_0_0_var(--color-ink)]">
            {tag}
          </p>
        )}
        <h2 className="display text-[2.5rem] text-ink sm:text-[3.4rem]">{title}</h2>
        {description && <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft/85 sm:text-[15px]">{description}</p>}
      </div>
      {href && (
        <Link
          href={href}
          className="group inline-flex shrink-0 items-center gap-2 rounded-full border-2 border-ink bg-white px-4 py-2.5 font-display text-[13px] font-bold text-ink shadow-[3px_3px_0_0_var(--color-ink)] transition-all hover:-translate-y-0.5 hover:bg-lime hover:shadow-[5px_5px_0_0_var(--color-ink)]"
        >
          {linkLabel}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
        </Link>
      )}
    </div>
  );
}
