import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ChevronRight } from 'lucide-react';
import { serverApi } from '@/lib/api';
import { ProductGrid } from '@/components/product-card';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const collection = await serverApi.catalogue.collection(slug).catch(() => null);
  return { title: collection?.title ?? 'Collection' };
}

export default async function CollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [collection, response] = await Promise.all([
    serverApi.catalogue.collection(slug).catch(() => null),
    serverApi.catalogue.products({ collection: slug, pageSize: 24 }).catch(() => null),
  ]);

  if (!collection) notFound();

  return (
    <div className="container-page py-10 sm:py-14">
      <nav className="mb-6 flex items-center gap-1 text-xs text-muted" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-ink">
          Home
        </Link>
        <ChevronRight className="h-3 w-3" aria-hidden />
        <Link href="/collections" className="hover:text-ink">
          Collections
        </Link>
        <ChevronRight className="h-3 w-3" aria-hidden />
        <span className="text-ink">{collection.title}</span>
      </nav>

      <header className="mb-8 max-w-2xl">
        <p className="eyebrow mb-3">Collection</p>
        <h1 className="display text-4xl text-ink sm:text-5xl">{collection.title}</h1>
        {collection.description && <p className="mt-3 text-sm leading-relaxed text-muted">{collection.description}</p>}
        <p className="mt-2 text-xs text-muted">{collection.productCount} products</p>
      </header>

      {response && response.items.length > 0 ? (
        <ProductGrid products={response.items} />
      ) : (
        <div className="panel p-12 text-center">
          <p className="text-sm text-muted">This collection is being restocked. Browse the full selection in the meantime.</p>
          <Link href="/shop" className="btn btn-outline btn-sm mt-4">
            Shop all products
          </Link>
        </div>
      )}
    </div>
  );
}
