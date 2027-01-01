import type { Metadata } from 'next';
import { serverApi } from '@/lib/api';
import { CollectionTile } from '@/components/collection-tile';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Collections' };

export default async function CollectionsPage() {
  const collections = await serverApi.catalogue.collections().catch(() => []);

  return (
    <div className="container-page py-10 sm:py-14">
      <header className="mb-10 max-w-3xl">
        <p className="sticker -rotate-1 bg-lime text-ink">Edits with a point of view</p>
        <h1 className="display mt-6 text-[clamp(3rem,9vw,5.5rem)] text-ink">
          Collections<span className="text-violet">.</span>
        </h1>
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-soft/85 sm:text-base">
          Smaller edits built around a mood — loud, slow, fresh off the press or pocket-sized. Start with a vibe; the tees
          follow.
        </p>
      </header>

      {collections.length > 0 ? (
        <div className="grid gap-5 md:grid-cols-2">
          {collections.map((collection, index) => (
            <CollectionTile key={collection.id} collection={collection} index={index} />
          ))}
        </div>
      ) : (
        <div className="panel p-12 text-center text-sm text-muted">Collections are temporarily unavailable.</div>
      )}
    </div>
  );
}
