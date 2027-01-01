'use client';

import { useCallback, useEffect, useState } from 'react';
import { Archive, Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { AdminProductInput, UserDTO } from '@vibestore/shared';
import { hasPermission } from '@vibestore/shared';
import { ApiError, type AdminPriceList, type AdminProduct, type AdminProductVariant } from '@vibestore/api-client';
import { browserApi } from '@/lib/api';
import { availabilityStyle, money, titleCase } from '@/lib/format';

interface CategoryRow {
  id: string;
  slug: string;
  name: string;
}

interface CollectionRow {
  id: string;
  slug: string;
  title: string;
}

const AVAILABILITY = ['IN_STOCK', 'LOW_STOCK', 'BACKORDER', 'PREORDER', 'OUT_OF_STOCK', 'DISCONTINUED'];
const POLICIES = [
  { value: 'TRACK_RESERVATIONS', label: 'Track reservations (count stock)' },
  { value: 'ALLOW_BACKORDER', label: 'Allow backorder' },
  { value: 'SUPPLIER_CONFIRMATION', label: 'Supplier confirmation' },
];

export function AdminCatalogue({ user }: { user: UserDTO }) {
  const [section, setSection] = useState<'products' | 'pricing'>('products');
  const canWriteCatalogue = hasPermission(user.role, 'catalogue.write');
  const canWritePricing = hasPermission(user.role, 'pricing.write');

  return (
    <div>
      <div className="mb-5 inline-flex rounded-full border border-line bg-warm p-1">
        <button
          type="button"
          onClick={() => setSection('products')}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold ${section === 'products' ? 'bg-canvas text-ink shadow-sm' : 'text-muted'}`}
        >
          Products &amp; stock
        </button>
        <button
          type="button"
          onClick={() => setSection('pricing')}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold ${section === 'pricing' ? 'bg-canvas text-ink shadow-sm' : 'text-muted'}`}
        >
          Price lists
        </button>
      </div>
      {section === 'products' ? (
        <ProductsPanel canWrite={canWriteCatalogue} canWriteAvailability={hasPermission(user.role, 'availability.write')} />
      ) : (
        <PricingPanel canWrite={canWritePricing} />
      )}
    </div>
  );
}

/* ------------------------------- products -------------------------------- */

function ProductsPanel({ canWrite, canWriteAvailability }: { canWrite: boolean; canWriteAvailability: boolean }) {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminProduct | 'new' | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([browserApi.admin.products(), browserApi.admin.categories(), browserApi.admin.collections()])
      .then(([nextProducts, nextCategories, nextCollections]) => {
        setProducts(nextProducts);
        setCategories(nextCategories);
        setCollections(nextCollections);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load the catalogue.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function archive(product: AdminProduct) {
    if (!window.confirm(`Archive "${product.name}"? It will be hidden from the storefront.`)) return;
    setError(null);
    setMessage(null);
    try {
      await browserApi.admin.archiveProduct(product.id);
      setMessage(`${product.name} archived.`);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not archive the product.');
    }
  }

  if (editing) {
    return (
      <ProductEditor
        product={editing === 'new' ? null : editing}
        categories={categories}
        collections={collections}
        canWrite={canWrite}
        onCancel={() => setEditing(null)}
        onSaved={(saved) => {
          setEditing(null);
          setMessage(`${saved.name} saved.`);
          load();
        }}
      />
    );
  }

  return (
    <div>
      {error && <div className="mb-4 rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-danger">{error}</div>}
      {message && <div className="mb-4 rounded-xl border border-success/30 bg-success-soft p-3 text-sm text-success">{message}</div>}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">{products.length} products · stock is tracked per variant</p>
        {canWrite && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" aria-hidden /> New product
          </button>
        )}
      </div>

      <div className="space-y-3">
        {loading && products.length === 0 &&
          Array.from({ length: 4 }).map((_, index) => <div key={index} className="skeleton h-24 rounded-2xl" />)}

        {products.map((product) => (
          <div key={product.id} className="rounded-2xl border border-line p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-warm">
                  {product.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={product.imageUrl} alt="" className="h-full w-full object-contain p-1" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">{product.name}</p>
                  <p className="text-xs text-muted">
                    {product.categoryName} · {product.variants.length} {product.variants.length === 1 ? 'variant' : 'variants'} ·{' '}
                    {product.totalQuantity} units
                  </p>
                  <span
                    className={`badge mt-1.5 ${
                      product.status === 'ACTIVE'
                        ? 'bg-success-soft text-success'
                        : product.status === 'DRAFT'
                          ? 'bg-warning-soft text-warning'
                          : 'bg-warm text-muted'
                    }`}
                  >
                    {titleCase(product.status)}
                  </span>
                </div>
              </div>
              {canWrite && (
                <div className="flex gap-2">
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(product)}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                  </button>
                  {product.status !== 'ARCHIVED' && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => archive(product)}>
                      <Archive className="h-3.5 w-3.5" aria-hidden /> Archive
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="mt-4 divide-y divide-line rounded-xl border border-line bg-warm/60">
              {product.variants.map((variant) => (
                <div key={variant.id} className="flex flex-wrap items-center gap-3 p-3">
                  <div className="min-w-36 flex-1">
                    <p className="text-sm font-medium text-ink">{variant.name}</p>
                    <p className="text-xs text-muted">
                      {variant.sku} · {money(variant.priceMinor)} · {variant.availabilityState.replace(/_/g, ' ').toLowerCase()}
                    </p>
                  </div>
                  {canWriteAvailability ? (
                    <VariantAvailabilityEditor variant={variant} />
                  ) : (
                    <span className="text-xs text-muted">{variant.sellableQuantity} units</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function VariantAvailabilityEditor({ variant }: { variant: AdminProductVariant }) {
  const [quantity, setQuantity] = useState(String(variant.sellableQuantity));
  const [state, setState] = useState(variant.availabilityState);
  const [policy, setPolicy] = useState(variant.policy);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await browserApi.admin.updateAvailability(variant.id, {
        state,
        sellableQuantity: Math.max(0, Number.parseInt(quantity, 10) || 0),
        policy,
        leadTimeDays: variant.leadTimeDays,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update stock.');
    } finally {
      setBusy(false);
    }
  }

  const style = availabilityStyle(state as never);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${style.text}`}>
        <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden />
        {style.label}
      </span>
      <label className="sr-only" htmlFor={`qty-${variant.id}`}>
        Sellable quantity for {variant.name}
      </label>
      <input
        id={`qty-${variant.id}`}
        type="number"
        min={0}
        value={quantity}
        onChange={(event) => setQuantity(event.target.value)}
        className="input h-9 w-20 text-sm"
      />
      <label className="sr-only" htmlFor={`state-${variant.id}`}>
        Availability state for {variant.name}
      </label>
      <select
        id={`state-${variant.id}`}
        value={state}
        onChange={(event) => setState(event.target.value)}
        className="input h-9 w-36 text-xs"
      >
        {AVAILABILITY.map((item) => (
          <option key={item} value={item}>
            {titleCase(item)}
          </option>
        ))}
      </select>
      <label className="sr-only" htmlFor={`policy-${variant.id}`}>
        Inventory policy for {variant.name}
      </label>
      <select
        id={`policy-${variant.id}`}
        value={policy}
        onChange={(event) => setPolicy(event.target.value)}
        className="input h-9 w-44 text-xs"
      >
        {POLICIES.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
      <button type="button" className="btn btn-outline btn-sm h-9" onClick={save} disabled={busy}>
        {saved ? <Check className="h-3.5 w-3.5 text-success" /> : busy ? 'Saving…' : 'Update'}
      </button>
      {error && <p className="w-full text-xs text-danger">{error}</p>}
    </div>
  );
}

/* ----------------------------- product editor ----------------------------- */

interface VariantDraft {
  id?: string;
  sku: string;
  name: string;
  price: string;
  compareAt: string;
  businessPrice: string;
  businessMinQuantity: string;
  availabilityState: string;
  sellableQuantity: string;
  policy: string;
  leadTimeDays: string;
}

interface ProductDraft {
  name: string;
  slug: string;
  tagline: string;
  description: string;
  highlights: string;
  categoryId: string;
  status: string;
  badge: string;
  deliveryNote: string;
  imageUrl: string;
  imageAlt: string;
  collectionIds: string[];
  attributes: Record<string, string>;
  variants: VariantDraft[];
}

function nairaToMinor(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed.replace(/,/g, ''));
  if (!Number.isFinite(parsed) || parsed < 0) return undefined;
  return Math.round(parsed * 100);
}

function minorToNaira(value: number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return (value / 100).toFixed(2).replace(/\.00$/, '');
}

function draftFromProduct(product: AdminProduct | null, defaultCategory: string): ProductDraft {
  if (!product) {
    return {
      name: '',
      slug: '',
      tagline: '',
      description: '',
      highlights: '',
      categoryId: defaultCategory,
      status: 'DRAFT',
      badge: '',
      deliveryNote: '',
      imageUrl: '',
      imageAlt: '',
      collectionIds: [],
      attributes: {},
      variants: [
        {
          sku: '',
          name: 'Default',
          price: '',
          compareAt: '',
          businessPrice: '',
          businessMinQuantity: '1',
          availabilityState: 'IN_STOCK',
          sellableQuantity: '0',
          policy: 'TRACK_RESERVATIONS',
          leadTimeDays: '',
        },
      ],
    };
  }
  return {
    name: product.name,
    slug: product.slug,
    tagline: product.tagline ?? '',
    description: product.description,
    highlights: (product.highlights ?? []).join('\n'),
    categoryId: product.categoryId,
    status: product.status,
    badge: product.badge ?? '',
    deliveryNote: product.deliveryNote ?? '',
    imageUrl: product.media?.[0]?.url ?? product.imageUrl ?? '',
    imageAlt: product.media?.[0]?.alt ?? (product.imageUrl ? product.name : ''),
    collectionIds: product.collectionIds,
    attributes: product.attributes ?? {},
    variants: product.variants.map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      name: variant.name,
      price: minorToNaira(variant.priceMinor),
      compareAt: minorToNaira(variant.compareAtMinor),
      businessPrice: minorToNaira(variant.businessPriceMinor),
      businessMinQuantity: String(variant.businessMinQuantity ?? 1),
      availabilityState: variant.availabilityState,
      sellableQuantity: String(variant.sellableQuantity),
      policy: variant.policy,
      leadTimeDays: variant.leadTimeDays === null ? '' : String(variant.leadTimeDays),
    })),
  };
}

function ProductEditor({
  product,
  categories,
  collections,
  canWrite,
  onCancel,
  onSaved,
}: {
  product: AdminProduct | null;
  categories: CategoryRow[];
  collections: CollectionRow[];
  canWrite: boolean;
  onCancel: () => void;
  onSaved: (product: AdminProduct) => void;
}) {
  const [draft, setDraft] = useState<ProductDraft>(() => draftFromProduct(product, categories[0]?.id ?? ''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function set<K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function setVariant(index: number, patch: Partial<VariantDraft>) {
    setDraft((current) => ({
      ...current,
      variants: current.variants.map((variant, i) => (i === index ? { ...variant, ...patch } : variant)),
    }));
  }

  function addVariant() {
    setDraft((current) => ({
      ...current,
      variants: [
        ...current.variants,
        {
          sku: '',
          name: '',
          price: '',
          compareAt: '',
          businessPrice: '',
          businessMinQuantity: '1',
          availabilityState: 'IN_STOCK',
          sellableQuantity: '0',
          policy: 'TRACK_RESERVATIONS',
          leadTimeDays: '',
        },
      ],
    }));
  }

  function removeVariant(index: number) {
    setDraft((current) => ({ ...current, variants: current.variants.filter((_, i) => i !== index) }));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    const variants = draft.variants.map((variant, index) => {
      const priceMinor = nairaToMinor(variant.price);
      const compareAtMinor = nairaToMinor(variant.compareAt);
      const businessPriceMinor = nairaToMinor(variant.businessPrice);
      return {
        id: variant.id,
        sku: variant.sku.trim(),
        name: variant.name.trim() || `Option ${index + 1}`,
        options: {} as Record<string, string>,
        priceMinor: priceMinor ?? -1,
        compareAtMinor: compareAtMinor ?? null,
        businessPriceMinor: businessPriceMinor ?? null,
        businessMinQuantity: Math.max(1, Number.parseInt(variant.businessMinQuantity, 10) || 1),
        availabilityState: variant.availabilityState as AdminProductInput['variants'][number]['availabilityState'],
        sellableQuantity: Math.max(0, Number.parseInt(variant.sellableQuantity, 10) || 0),
        policy: variant.policy as AdminProductInput['variants'][number]['policy'],
        leadTimeDays: variant.leadTimeDays.trim() === '' ? null : Math.max(0, Number.parseInt(variant.leadTimeDays, 10) || 0),
      };
    });

    if (variants.some((variant) => variant.priceMinor < 0)) {
      setError('Enter a valid price in naira for every variant.');
      return;
    }

    const media = draft.imageUrl.trim() ? [{ url: draft.imageUrl.trim(), alt: draft.imageAlt.trim() || draft.name }] : [];
    const payload: AdminProductInput = {
      name: draft.name.trim(),
      slug: draft.slug.trim() || undefined,
      tagline: draft.tagline.trim() || undefined,
      description: draft.description.trim(),
      highlights: draft.highlights
        .split('\n')
        .map((line) => line.replace(/^[-•]\s*/, '').trim())
        .filter(Boolean),
      categoryId: draft.categoryId,
      status: draft.status as AdminProductInput['status'],
      badge: draft.badge.trim() || undefined,
      deliveryNote: draft.deliveryNote.trim() || undefined,
      attributes: draft.attributes,
      media,
      collectionIds: draft.collectionIds,
      variants: variants as AdminProductInput['variants'],
    };

    setBusy(true);
    try {
      const saved = product
        ? await browserApi.admin.updateProduct(product.id, payload)
        : await browserApi.admin.createProduct(payload);
      onSaved(saved);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setError('Could not save the product.');
      }
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-ink">{product ? `Edit ${product.name}` : 'New product'}</h3>
          <p className="text-xs text-muted">Saved changes are written to the audit log.</p>
        </div>
        <button type="button" onClick={onCancel} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-warm hover:text-ink" aria-label="Close editor">
          <X className="h-4 w-4" />
        </button>
      </div>

      <fieldset disabled={!canWrite} className="mt-5 grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="p-name" className="label">Name</label>
            <input id="p-name" required className="input" value={draft.name} onChange={(event) => set('name', event.target.value)} />
            {fieldErrors.name && <p className="mt-1 text-xs text-danger">{fieldErrors.name}</p>}
          </div>
          <div>
            <label htmlFor="p-slug" className="label">URL slug</label>
            <input id="p-slug" className="input" placeholder="Auto from name" value={draft.slug} onChange={(event) => set('slug', event.target.value)} />
            {fieldErrors.slug && <p className="mt-1 text-xs text-danger">{fieldErrors.slug}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="p-tagline" className="label">Tagline</label>
          <input id="p-tagline" className="input" maxLength={160} value={draft.tagline} onChange={(event) => set('tagline', event.target.value)} />
        </div>

        <div>
          <label htmlFor="p-description" className="label">Description</label>
          <textarea id="p-description" required className="input textarea" value={draft.description} onChange={(event) => set('description', event.target.value)} />
          {fieldErrors.description && <p className="mt-1 text-xs text-danger">{fieldErrors.description}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="p-category" className="label">Category</label>
            <select id="p-category" className="input" value={draft.categoryId} onChange={(event) => set('categoryId', event.target.value)}>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="p-status" className="label">Status</label>
            <select id="p-status" className="input" value={draft.status} onChange={(event) => set('status', event.target.value)}>
              {['DRAFT', 'ACTIVE', 'ARCHIVED'].map((item) => (
                <option key={item} value={item}>{titleCase(item)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="p-badge" className="label">Badge (optional)</label>
            <input id="p-badge" className="input" maxLength={40} value={draft.badge} onChange={(event) => set('badge', event.target.value)} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="p-image" className="label">Image URL path</label>
            <input id="p-image" className="input" placeholder="/products/name.svg" value={draft.imageUrl} onChange={(event) => set('imageUrl', event.target.value)} />
          </div>
          <div>
            <label htmlFor="p-image-alt" className="label">Image description</label>
            <input id="p-image-alt" className="input" value={draft.imageAlt} onChange={(event) => set('imageAlt', event.target.value)} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="p-delivery" className="label">Delivery note (optional)</label>
            <input id="p-delivery" className="input" maxLength={200} value={draft.deliveryNote} onChange={(event) => set('deliveryNote', event.target.value)} />
          </div>
          <div>
            <label htmlFor="p-highlights" className="label">Highlights (one per line)</label>
            <textarea id="p-highlights" className="input textarea min-h-20" value={draft.highlights} onChange={(event) => set('highlights', event.target.value)} />
          </div>
        </div>

        {collections.length > 0 && (
          <fieldset>
            <legend className="label">Collections</legend>
            <div className="flex flex-wrap gap-2">
              {collections.map((collection) => {
                const checked = draft.collectionIds.includes(collection.id);
                return (
                  <label key={collection.id} className={`chip cursor-pointer ${checked ? 'chip-active' : ''}`}>
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={checked}
                      onChange={(event) =>
                        set(
                          'collectionIds',
                          event.target.checked
                            ? [...draft.collectionIds, collection.id]
                            : draft.collectionIds.filter((id) => id !== collection.id),
                        )
                      }
                    />
                    {collection.title}
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="label mb-0">Variants</p>
            <button type="button" onClick={addVariant} className="btn btn-outline btn-sm">
              <Plus className="h-3.5 w-3.5" aria-hidden /> Add variant
            </button>
          </div>
          <div className="space-y-3">
            {draft.variants.map((variant, index) => (
              <div key={variant.id ?? index} className="rounded-xl border border-line bg-warm/50 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">Variant {index + 1}</p>
                  {draft.variants.length > 1 && (
                    <button type="button" onClick={() => removeVariant(index)} className="btn btn-ghost btn-sm h-8 px-2 text-danger" aria-label={`Remove variant ${index + 1}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor={`v-sku-${index}`} className="label">SKU</label>
                    <input id={`v-sku-${index}`} required className="input" value={variant.sku} onChange={(event) => setVariant(index, { sku: event.target.value })} />
                  </div>
                  <div>
                    <label htmlFor={`v-name-${index}`} className="label">Option name</label>
                    <input id={`v-name-${index}`} className="input" value={variant.name} onChange={(event) => setVariant(index, { name: event.target.value })} />
                  </div>
                  <div>
                    <label htmlFor={`v-price-${index}`} className="label">Retail price (₦)</label>
                    <input id={`v-price-${index}`} required inputMode="decimal" className="input" value={variant.price} onChange={(event) => setVariant(index, { price: event.target.value })} />
                  </div>
                  <div>
                    <label htmlFor={`v-compare-${index}`} className="label">Compare-at (₦)</label>
                    <input id={`v-compare-${index}`} inputMode="decimal" className="input" value={variant.compareAt} onChange={(event) => setVariant(index, { compareAt: event.target.value })} />
                  </div>
                  <div>
                    <label htmlFor={`v-bprice-${index}`} className="label">Business price (₦)</label>
                    <input id={`v-bprice-${index}`} inputMode="decimal" className="input" value={variant.businessPrice} onChange={(event) => setVariant(index, { businessPrice: event.target.value })} />
                  </div>
                  <div>
                    <label htmlFor={`v-bmin-${index}`} className="label">Business min qty</label>
                    <input id={`v-bmin-${index}`} type="number" min={1} className="input" value={variant.businessMinQuantity} onChange={(event) => setVariant(index, { businessMinQuantity: event.target.value })} />
                  </div>
                  <div>
                    <label htmlFor={`v-state-${index}`} className="label">Availability</label>
                    <select id={`v-state-${index}`} className="input" value={variant.availabilityState} onChange={(event) => setVariant(index, { availabilityState: event.target.value })}>
                      {AVAILABILITY.map((item) => (
                        <option key={item} value={item}>{titleCase(item)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`v-qty-${index}`} className="label">Sellable quantity</label>
                    <input id={`v-qty-${index}`} type="number" min={0} className="input" value={variant.sellableQuantity} onChange={(event) => setVariant(index, { sellableQuantity: event.target.value })} />
                  </div>
                  <div>
                    <label htmlFor={`v-lead-${index}`} className="label">Lead time (days)</label>
                    <input id={`v-lead-${index}`} type="number" min={0} className="input" value={variant.leadTimeDays} onChange={(event) => setVariant(index, { leadTimeDays: event.target.value })} />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor={`v-policy-${index}`} className="label">Inventory policy</label>
                    <select id={`v-policy-${index}`} className="input" value={variant.policy} onChange={(event) => setVariant(index, { policy: event.target.value })}>
                      {POLICIES.map((item) => (
                        <option key={item.value} value={item.value}>{item.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger" role="alert">
            {error}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="btn btn-outline btn-sm" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !canWrite}>
            {busy ? 'Saving…' : product ? 'Save product' : 'Create product'}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

/* -------------------------------- pricing -------------------------------- */

function PricingPanel({ canWrite }: { canWrite: boolean }) {
  const [lists, setLists] = useState<AdminPriceList[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    browserApi.admin
      .priceLists()
      .then((next) => {
        setLists(next);
        const nextDrafts: Record<string, string> = {};
        for (const list of next) {
          for (const row of list.prices) nextDrafts[`${list.id}:${row.variantId}:${row.minQuantity}`] = minorToNaira(row.amountMinor);
        }
        setDrafts(nextDrafts);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load price lists.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveRow(list: AdminPriceList, row: AdminPriceList['prices'][number]) {
    const key = `${list.id}:${row.variantId}:${row.minQuantity}`;
    const amountMinor = nairaToMinor(drafts[key] ?? '');
    if (amountMinor === undefined) {
      setError('Enter a valid price in naira.');
      return;
    }
    setSavingId(key);
    setError(null);
    setMessage(null);
    try {
      await browserApi.admin.upsertPrices({ priceListId: list.id, prices: [{ variantId: row.variantId, minQuantity: row.minQuantity, amountMinor }] });
      setMessage(`${row.sku} updated on ${list.name}.`);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update the price.');
    } finally {
      setSavingId(null);
    }
  }

  if (loading && lists.length === 0) return <div className="skeleton h-64 rounded-2xl" />;

  return (
    <div className="space-y-6">
      {error && <div className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-danger">{error}</div>}
      {message && <div className="rounded-xl border border-success/30 bg-success-soft p-3 text-sm text-success">{message}</div>}

      {lists.map((list) => (
        <section key={list.id} className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-warm px-4 py-3">
            <div>
              <h3 className="text-sm font-semibold text-ink">{list.name}</h3>
              <p className="text-xs text-muted">
                {list.code} · {list.kind === 'BUSINESS' ? 'Business pricing' : 'Retail pricing'} · {list.currency}
              </p>
            </div>
            <span className="badge bg-canvas text-muted">{list.prices.length} prices</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Product / variant</th>
                  <th className="px-4 py-2.5 font-semibold">SKU</th>
                  <th className="px-4 py-2.5 font-semibold">Min qty</th>
                  <th className="px-4 py-2.5 font-semibold">Price (₦)</th>
                  {canWrite && <th className="px-4 py-2.5" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {list.prices.map((row) => {
                  const key = `${list.id}:${row.variantId}:${row.minQuantity}`;
                  return (
                    <tr key={`${row.variantId}-${row.minQuantity}`}>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-ink">{row.productName}</p>
                        <p className="text-xs text-muted">{row.variantName}</p>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-muted">{row.sku}</td>
                      <td className="px-4 py-2.5 text-ink-soft">{row.minQuantity}</td>
                      <td className="px-4 py-2.5">
                        <input
                          className="input h-9 w-28 text-sm"
                          inputMode="decimal"
                          aria-label={`Price for ${row.sku} at quantity ${row.minQuantity}`}
                          value={drafts[key] ?? ''}
                          disabled={!canWrite}
                          onChange={(event) => setDrafts((current) => ({ ...current, [key]: event.target.value }))}
                        />
                      </td>
                      {canWrite && (
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            className="btn btn-outline btn-sm h-9"
                            disabled={savingId === key || drafts[key] === minorToNaira(row.amountMinor)}
                            onClick={() => saveRow(list, row)}
                          >
                            {savingId === key ? 'Saving…' : 'Update'}
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}
