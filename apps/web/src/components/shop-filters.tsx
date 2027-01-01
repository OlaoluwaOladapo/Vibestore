'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import type { CategoryDTO } from '@vibestore/shared';

const SORTS = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'name_asc', label: 'Name A–Z' },
];

export function ShopFilters({ categories, total }: { categories: CategoryDTO[]; total: number }) {
  const router = useRouter();
  const params = useSearchParams();
  const currentCategory = params.get('category') ?? '';
  const currentSort = params.get('sort') ?? 'featured';
  const inStock = params.get('inStock') === 'true';

  function update(key: string, value: string | null) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page');
    router.push(`/shop?${next.toString()}`);
  }

  return (
    <div className="mb-8 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => update('category', null)}
            className={`chip shrink-0 ${currentCategory === '' ? 'chip-active' : ''}`}
          >
            All products
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => update('category', category.slug)}
              className={`chip shrink-0 ${currentCategory === category.slug ? 'chip-active' : ''}`}
            >
              {category.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => update('inStock', inStock ? null : 'true')}
            className={`chip ${inStock ? 'chip-active' : ''}`}
            aria-pressed={inStock}
          >
            In stock only
          </button>
          <label htmlFor="sort" className="sr-only">
            Sort products
          </label>
          <select
            id="sort"
            value={currentSort}
            onChange={(event) => update('sort', event.target.value)}
            className="h-9 rounded-full border border-line-strong bg-canvas px-3 text-xs font-medium text-ink-soft"
          >
            {SORTS.map((sort) => (
              <option key={sort.value} value={sort.value}>
                {sort.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p className="text-xs text-muted">
        {total} {total === 1 ? 'product' : 'products'}
      </p>
    </div>
  );
}
