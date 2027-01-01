'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import type { ProductCardDTO, ProductDetailDTO } from '@vibestore/shared';
import { browserApi } from '@/lib/api';
import { useCart } from './providers';
import { availabilityStyle, money } from '@/lib/format';

export function CompareClient() {
  const router = useRouter();
  const params = useSearchParams();
  const { addItem } = useCart();
  const slugs = useMemo(() => (params.get('slugs') ?? '').split(',').map((slug) => slug.trim()).filter(Boolean).slice(0, 4), [params]);
  const [products, setProducts] = useState<ProductDetailDTO[]>([]);
  const [options, setOptions] = useState<ProductCardDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [added, setAdded] = useState<string | null>(null);

  useEffect(() => {
    browserApi.catalogue.products({ pageSize: 48 }).then((response) => setOptions(response.items)).catch(() => setOptions([]));
  }, []);

  useEffect(() => {
    let active = true;
    if (slugs.length === 0) {
      setProducts([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    browserApi.catalogue
      .compare(slugs)
      .then((rows) => active && setProducts(rows))
      .catch(() => active && setProducts([]))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [slugs]);

  function go(nextSlugs: string[]) {
    router.push(nextSlugs.length > 0 ? `/compare?slugs=${encodeURIComponent(nextSlugs.join(','))}` : '/compare');
  }

  function add(slug: string) {
    if (!slug || slugs.includes(slug) || slugs.length >= 4) return;
    go([...slugs, slug]);
  }

  async function addToBag(product: ProductDetailDTO) {
    const variant = product.variants.find((item) => item.availability.purchasable);
    if (!variant) return;
    await addItem(variant.id, 1);
    setAdded(product.id);
    setTimeout(() => setAdded(null), 2000);
  }

  const attributeKeys = Array.from(new Set(products.flatMap((product) => Object.keys(product.attributes))));

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-3">Side by side</p>
          <h1 className="display text-4xl text-ink sm:text-5xl">Compare products</h1>
          <p className="mt-3 max-w-xl text-sm text-muted">Compare up to four products on price, availability and specifications.</p>
        </div>
        {slugs.length < 4 && options.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="compare-add" className="sr-only">
              Add a product to compare
            </label>
            <select
              id="compare-add"
              className="input h-10 w-60 text-sm"
              defaultValue=""
              onChange={(event) => {
                add(event.target.value);
                event.target.value = '';
              }}
            >
              <option value="" disabled>
                Add a product…
              </option>
              {options
                .filter((option) => !slugs.includes(option.slug))
                .map((option) => (
                  <option key={option.id} value={option.slug}>
                    {option.name}
                  </option>
                ))}
            </select>
          </div>
        )}
      </div>

      {loading ? (
        <div className="panel grid h-64 place-items-center text-sm text-muted">Loading comparison…</div>
      ) : products.length === 0 ? (
        <div className="panel p-10 text-center">
          <p className="text-sm text-muted">Add at least one product to start comparing.</p>
          <Link href="/shop" className="btn btn-primary btn-sm mt-4">
            Browse products
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr>
                <th className="w-36 border-b border-line bg-warm p-4 align-bottom text-xs font-semibold uppercase tracking-wide text-muted">Product</th>
                {products.map((product) => (
                  <th key={product.id} className="border-b border-l border-line p-4 align-bottom">
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => go(slugs.filter((slug) => slug !== product.slug))}
                        className="absolute right-0 top-0 grid h-7 w-7 place-items-center rounded-full bg-warm text-muted hover:text-danger"
                        aria-label={`Remove ${product.name} from comparison`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                      <Link href={`/products/${product.slug}`} className="block pr-8">
                        {product.image && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={product.image.url} alt={product.image.alt} className="mb-3 aspect-square w-full max-w-32 rounded-xl bg-warm object-contain p-3" />
                        )}
                        <span className="text-sm font-semibold text-ink">{product.name}</span>
                      </Link>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th className="border-b border-line bg-warm p-4 text-xs font-medium text-muted">Price</th>
                {products.map((product) => (
                  <td key={product.id} className="border-b border-l border-line p-4 font-semibold text-ink">
                    {money(product.price.amountMinor, product.price.currency)}
                  </td>
                ))}
              </tr>
              <tr>
                <th className="border-b border-line bg-warm p-4 text-xs font-medium text-muted">Availability</th>
                {products.map((product) => {
                  const availability = availabilityStyle(product.availability.state);
                  return (
                    <td key={product.id} className="border-b border-l border-line p-4">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${availability.text}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${availability.dot}`} aria-hidden />
                        {availability.label}
                      </span>
                    </td>
                  );
                })}
              </tr>
              <tr>
                <th className="border-b border-line bg-warm p-4 text-xs font-medium text-muted">Category</th>
                {products.map((product) => (
                  <td key={product.id} className="border-b border-l border-line p-4 text-ink-soft">
                    {product.category.name}
                  </td>
                ))}
              </tr>
              <tr>
                <th className="border-b border-line bg-warm p-4 text-xs font-medium text-muted">Options</th>
                {products.map((product) => (
                  <td key={product.id} className="border-b border-l border-line p-4 text-ink-soft">
                    {product.variants.map((variant) => variant.name).join(', ')}
                  </td>
                ))}
              </tr>
              {attributeKeys.map((key) => (
                <tr key={key}>
                  <th className="border-b border-line bg-warm p-4 text-xs font-medium text-muted">{key}</th>
                  {products.map((product) => (
                    <td key={product.id} className="border-b border-l border-line p-4 text-ink-soft">
                      {product.attributes[key] ?? '—'}
                    </td>
                  ))}
                </tr>
              ))}
              <tr>
                <th className="bg-warm p-4" />
                {products.map((product) => (
                  <td key={product.id} className="border-l border-line p-4">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm w-full"
                      disabled={!product.availability.purchasable}
                      onClick={() => addToBag(product)}
                    >
                      {added === product.id ? (
                        <>
                          <Check className="h-4 w-4" /> Added
                        </>
                      ) : product.availability.purchasable ? (
                        <>
                          <Plus className="h-4 w-4" /> Add to bag
                        </>
                      ) : (
                        'Unavailable'
                      )}
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
