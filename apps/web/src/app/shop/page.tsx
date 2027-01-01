import Link from 'next/link';
import type { Metadata } from 'next';
import { serverApi } from '@/lib/api';
import { ProductGrid } from '@/components/product-card';
import { ShopFilters } from '@/components/shop-filters';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Shop all tees',
  description: 'Browse the full VibeStore line-up of original T-shirt designs with live availability.',
};

interface SearchParams {
  category?: string;
  sort?: string;
  page?: string;
  inStock?: string;
  q?: string;
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1);
  const sort = (['featured', 'newest', 'price_asc', 'price_desc', 'name_asc'] as const).includes(
    (params.sort ?? 'featured') as never,
  )
    ? (params.sort as 'featured' | 'newest' | 'price_asc' | 'price_desc' | 'name_asc')
    : 'featured';

  const [response, categories] = await Promise.all([
    serverApi.catalogue
      .products({
        category: params.category,
        sort,
        page,
        pageSize: 12,
        inStock: params.inStock === 'true',
        q: params.q,
      })
      .catch(() => null),
    serverApi.catalogue.categories().catch(() => []),
  ]);

  const items = response?.items ?? [];
  const totalPages = response?.totalPages ?? 1;

  function pageHref(target: number) {
    const next = new URLSearchParams();
    if (params.category) next.set('category', params.category);
    if (params.sort) next.set('sort', params.sort);
    if (params.inStock) next.set('inStock', params.inStock);
    if (params.q) next.set('q', params.q);
    if (target > 1) next.set('page', String(target));
    const query = next.toString();
    return query ? `/shop?${query}` : '/shop';
  }

  const activeCategory = categories.find((category) => category.slug === params.category);

  return (
    <div className="container-page py-10 sm:py-14">
      <header className="mb-8 max-w-2xl">
        <p className="eyebrow mb-3">The full line-up</p>
        <h1 className="display text-4xl text-ink sm:text-5xl">{activeCategory ? activeCategory.name : 'Shop all tees'}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          {activeCategory?.description ??
            'Every design is an original VibeStore graphic, sized S–XXL. Availability is shown live — demo artwork is provisional until final prints are confirmed.'}
        </p>
      </header>

      <ShopFilters categories={categories} total={response?.total ?? 0} />

      {items.length > 0 ? (
        <>
          <ProductGrid products={items} />
          {totalPages > 1 && (
            <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Pagination">
              {page > 1 && (
                <Link href={pageHref(page - 1)} className="btn btn-outline btn-sm">
                  Previous
                </Link>
              )}
              {Array.from({ length: totalPages }, (_, index) => index + 1).map((target) => (
                <Link
                  key={target}
                  href={pageHref(target)}
                  className={`grid h-9 w-9 place-items-center rounded-full text-sm ${
                    target === page ? 'bg-ink text-white' : 'text-ink-soft hover:bg-warm'
                  }`}
                  aria-current={target === page ? 'page' : undefined}
                >
                  {target}
                </Link>
              ))}
              {page < totalPages && (
                <Link href={pageHref(page + 1)} className="btn btn-outline btn-sm">
                  Next
                </Link>
              )}
            </nav>
          )}
        </>
      ) : (
        <div className="panel px-6 py-16 text-center">
          <h2 className="display text-2xl text-ink">No products match those filters</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Try removing a filter, or ask the assistant to help you find something similar.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/shop" className="btn btn-outline btn-sm">
              Clear filters
            </Link>
            <Link href="/ai-shopping" className="btn btn-primary btn-sm">
              Ask the assistant
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
