import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ChevronRight } from 'lucide-react';
import { serverApi } from '@/lib/api';
import { ProductGrid } from '@/components/product-card';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const category = await serverApi.catalogue.category(slug).catch(() => null);
  return { title: category?.name ?? 'Category' };
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [category, response] = await Promise.all([
    serverApi.catalogue.category(slug).catch(() => null),
    serverApi.catalogue.products({ category: slug, pageSize: 24 }).catch(() => null),
  ]);

  if (!category) notFound();

  return (
    <div className="container-page py-10 sm:py-14">
      <nav className="mb-6 flex items-center gap-1 text-xs text-muted" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-ink">
          Home
        </Link>
        <ChevronRight className="h-3 w-3" aria-hidden />
        <Link href="/categories" className="hover:text-ink">
          Categories
        </Link>
        <ChevronRight className="h-3 w-3" aria-hidden />
        <span className="text-ink">{category.name}</span>
      </nav>

      <header className="mb-8 max-w-2xl">
        <p className="eyebrow mb-3">Category</p>
        <h1 className="display text-4xl text-ink sm:text-5xl">{category.name}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          {category.description ?? `Explore the ${category.name.toLowerCase()} selection.`}
        </p>
        <p className="mt-2 text-xs text-muted">{category.productCount} products</p>
      </header>

      {response && response.items.length > 0 ? (
        <ProductGrid products={response.items} />
      ) : (
        <div className="panel p-12 text-center">
          <p className="text-sm text-muted">There are no products in this category yet.</p>
          <Link href="/shop" className="btn btn-outline btn-sm mt-4">
            Browse all products
          </Link>
        </div>
      )}
    </div>
  );
}
