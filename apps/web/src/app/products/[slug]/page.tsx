import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ChevronRight } from 'lucide-react';
import { serverApi } from '@/lib/api';
import { ProductCard } from '@/components/product-card';
import { ProductPurchase } from '@/components/product-purchase';
import { money } from '@/lib/format';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await serverApi.catalogue.product(slug).catch(() => null);
  if (!product) return { title: 'Product not found' };
  return {
    title: product.name,
    description: product.tagline ?? product.description.slice(0, 160),
    openGraph: { title: product.name, description: product.tagline ?? undefined, images: product.image ? [product.image.url] : [] },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [product, related] = await Promise.all([
    serverApi.catalogue.product(slug).catch(() => null),
    serverApi.catalogue.related(slug, 4).catch(() => []),
  ]);

  if (!product) notFound();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: product.media.map((media) => media.url),
    sku: product.variants[0]?.sku,
    brand: { '@type': 'Brand', name: 'VibeStore' },
    offers: {
      '@type': 'Offer',
      priceCurrency: product.price.currency,
      price: (product.price.amountMinor / 100).toFixed(2),
      availability: product.availability.purchasable ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <div className="container-page py-8 sm:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <nav className="mb-6 flex flex-wrap items-center gap-1 text-xs text-muted" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-ink">
          Home
        </Link>
        <ChevronRight className="h-3 w-3" aria-hidden />
        <Link href="/shop" className="hover:text-ink">
          Shop
        </Link>
        <ChevronRight className="h-3 w-3" aria-hidden />
        <Link href={`/categories/${product.category.slug}`} className="hover:text-ink">
          {product.category.name}
        </Link>
        <ChevronRight className="h-3 w-3" aria-hidden />
        <span className="text-ink">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
        <div>
          <div className="rounded-[2.25rem] border-2 border-ink bg-lime p-3 shadow-[8px_8px_0_0_var(--color-ink)]">
            <div className="overflow-hidden rounded-[1.6rem] border-2 border-ink bg-white">
              {product.media[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={product.media[0].url} alt={product.media[0].alt} className="aspect-[4/5] w-full object-contain p-8 sm:p-12" />
              ) : (
                <div className="grid aspect-[4/5] place-items-center text-sm text-muted">No image</div>
              )}
            </div>
          </div>
          {product.media.length > 1 && (
            <div className="mt-4 grid grid-cols-4 gap-3">
              {product.media.slice(1, 5).map((media) => (
                <div key={media.url} className="overflow-hidden rounded-2xl border-2 border-ink bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={media.url} alt={media.alt} className="aspect-square w-full object-contain p-3" />
                </div>
              ))}
            </div>
          )}

          <div className="mt-6 hidden rounded-2xl border-2 border-ink bg-white p-5 shadow-[4px_4px_0_0_var(--color-ink)] lg:block">
            <h2 className="text-sm font-semibold text-ink">Details</h2>
            <dl className="mt-3 divide-y divide-line text-sm">
              {Object.entries(product.attributes).map(([key, value]) => (
                <div key={key} className="flex justify-between gap-4 py-2">
                  <dt className="text-muted">{key}</dt>
                  <dd className="text-right font-medium text-ink-soft">{value}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-muted">SKU</dt>
                <dd className="text-right font-medium text-ink-soft">{product.variants[0]?.sku}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div>
          <ProductPurchase product={product} />

          <div className="mt-10 border-t border-line pt-8">
            <h2 className="text-sm font-semibold text-ink">About this tee</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-soft">{product.description}</p>
            {product.highlights.length > 0 && (
              <ul className="mt-4 space-y-1.5 text-sm text-ink-soft">
                {product.highlights.map((highlight) => (
                  <li key={highlight} className="flex gap-2">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-violet" aria-hidden />
                    {highlight}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 text-xs text-muted">
              Listed at {money(product.price.amountMinor, product.price.currency)}. Prices, sizes, stock and delivery
              options are confirmed at checkout. This is provisional demo artwork — final print, fit and fabric details
              are still being confirmed.
            </p>
            <Link href={`/compare?slugs=${encodeURIComponent(product.slug)}`} className="mt-4 inline-block text-xs font-medium text-violet underline underline-offset-2">
              Compare with another product
            </Link>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16 border-t border-line pt-10 sm:mt-20">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow mb-2">You may also vibe with</p>
              <h2 className="display text-3xl text-ink">More tees, same energy</h2>
            </div>
            <Link href="/shop" className="btn btn-outline btn-sm">
              Shop all
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
