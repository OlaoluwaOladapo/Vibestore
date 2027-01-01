import Link from 'next/link';
import type { Metadata } from 'next';
import { Search } from 'lucide-react';
import { serverApi } from '@/lib/api';
import { ProductGrid } from '@/components/product-card';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Search' };

const SUGGESTIONS = ['tee', 'graphic', 'long sleeve', 'cropped', 'sun', 'night', 'gift'];

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const query = (q ?? '').trim();
  const response = query ? await serverApi.catalogue.search({ q: query, pageSize: 24 }).catch(() => null) : null;
  const items = response?.items ?? [];

  return (
    <div className="container-page py-10 sm:py-14">
      <header className="mb-8 max-w-2xl">
        <p className="eyebrow mb-3">Search</p>
        <h1 className="display text-4xl text-ink sm:text-5xl">
          {query ? <>Results for &ldquo;{query}&rdquo;</> : 'What are you looking for?'}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          {query
            ? `${response?.total ?? 0} ${response?.total === 1 ? 'product matches' : 'products match'} your search.`
            : 'Search the catalogue, or ask the assistant to help you narrow it down.'}
        </p>

        <form action="/search" method="get" className="mt-6 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <label htmlFor="search-input" className="sr-only">
              Search products
            </label>
            <input id="search-input" name="q" defaultValue={query} className="input pl-9" placeholder="Search products" />
          </div>
          <button type="submit" className="btn btn-dark">
            Search
          </button>
        </form>

        <div className="mt-4 flex flex-wrap gap-2">
          {SUGGESTIONS.map((suggestion) => (
            <Link key={suggestion} href={`/search?q=${encodeURIComponent(suggestion)}`} className="chip text-xs">
              {suggestion}
            </Link>
          ))}
        </div>
      </header>

      {query && items.length > 0 && <ProductGrid products={items} />}

      {query && items.length === 0 && (
        <div className="panel px-6 py-16 text-center">
          <h2 className="display text-2xl text-ink">No exact match</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            We couldn&apos;t find an exact match. Try a different phrase, browse categories, or let the assistant help.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/categories" className="btn btn-outline btn-sm">
              Browse categories
            </Link>
            <Link href={`/ai-shopping?q=${encodeURIComponent(query)}`} className="btn btn-primary btn-sm">
              Ask the assistant
            </Link>
          </div>
        </div>
      )}

      {!query && (
        <div className="panel p-10">
          <h2 className="display text-2xl text-ink">Start with a category</h2>
          <p className="mt-2 text-sm text-muted">Or describe what you need in the assistant and get a short, grounded shortlist.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/categories" className="btn btn-outline btn-sm">
              All categories
            </Link>
            <Link href="/ai-shopping" className="btn btn-primary btn-sm">
              Ask VibeStore
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
