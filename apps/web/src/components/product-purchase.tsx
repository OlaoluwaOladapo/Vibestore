'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Bookmark, Check, Minus, Plus, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import type { ProductDetailDTO } from '@vibestore/shared';
import { useCart, useSession } from './providers';
import { browserApi } from '@/lib/api';
import { availabilityStyle, money } from '@/lib/format';

export function ProductPurchase({ product }: { product: ProductDetailDTO }) {
  const router = useRouter();
  const { addItem } = useCart();
  const { user } = useSession();
  const firstPurchasable = product.variants.find((variant) => variant.availability.purchasable) ?? product.variants[0];
  const [variantId, setVariantId] = useState(firstPurchasable?.id ?? '');
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const variant = product.variants.find((item) => item.id === variantId) ?? firstPurchasable;
  const availability = variant ? availabilityStyle(variant.availability.state) : availabilityStyle('OUT_OF_STOCK');
  const maxQuantity = Math.min(variant?.maxQuantity ?? 99, 99);
  const purchasable = Boolean(variant?.availability.purchasable);
  const price = variant?.price ?? product.price;

  function changeQuantity(next: number) {
    setQuantity(Math.max(1, Math.min(maxQuantity, next)));
  }

  async function add(then?: 'cart' | 'checkout') {
    if (!variant || !purchasable) return;
    setBusy(true);
    setFeedback(null);
    try {
      await addItem(variant.id, quantity);
      setFeedback('Added to your bag.');
      if (then === 'cart') router.push('/cart');
      if (then === 'checkout') router.push('/checkout');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Could not add this item.');
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!user) {
      router.push(`/sign-in?next=${encodeURIComponent(`/products/${product.slug}`)}`);
      return;
    }
    try {
      await browserApi.account.addSaved(product.id);
      setSaved(true);
    } catch {
      setFeedback('Could not save this item right now.');
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
          availability.text
        } bg-warm`}>
          <span className={`h-1.5 w-1.5 rounded-full ${availability.dot}`} aria-hidden />
          {availability.label}
        </span>
        {product.badge && <span className="badge bg-ink text-white">{product.badge}</span>}
        <span className="text-xs text-muted">{product.category.name}</span>
      </div>

      <h1 className="display mt-4 text-4xl leading-[1.05] text-ink sm:text-5xl">{product.name}</h1>
      {product.tagline && <p className="mt-3 text-base leading-relaxed text-muted">{product.tagline}</p>}

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <p className="text-2xl font-semibold text-ink">{money(price.amountMinor, price.currency)}</p>
        {price.compareAtMinor && price.compareAtMinor > price.amountMinor && (
          <p className="pb-1 text-sm text-muted line-through">{money(price.compareAtMinor, price.currency)}</p>
        )}
        <span className="pb-1 text-xs text-muted">{product.priceList.kind === 'BUSINESS' ? 'Business price' : 'Retail price'}</span>
      </div>
      <p className="mt-1 text-xs text-muted">Final price and availability are confirmed at checkout.</p>

      {product.variants.length > 1 && (
        <fieldset className="mt-7">
          <legend className="label">Choose a size</legend>
          <div className="flex flex-wrap gap-2">
            {product.variants.map((item) => {
              const selected = item.id === variantId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setVariantId(item.id);
                    setQuantity(1);
                  }}
                  className={`rounded-xl border px-3.5 py-2 text-left text-sm transition-colors ${
                    selected ? 'border-ink bg-ink text-white' : 'border-line-strong bg-canvas text-ink hover:border-ink'
                  } ${!item.availability.purchasable ? 'opacity-70' : ''}`}
                  aria-pressed={selected}
                >
                  <span className="block font-medium">{item.name}</span>
                  <span className={`block text-xs ${selected ? 'text-white/70' : 'text-muted'}`}>
                    {money(item.price.amountMinor, item.price.currency)}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="inline-flex h-11 items-center rounded-full border border-line-strong">
          <button
            type="button"
            className="grid h-11 w-11 place-items-center rounded-l-full text-ink-soft hover:bg-warm disabled:opacity-40"
            onClick={() => changeQuantity(quantity - 1)}
            disabled={quantity <= 1}
            aria-label="Decrease quantity"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-10 text-center text-sm font-semibold" aria-live="polite">
            {quantity}
          </span>
          <button
            type="button"
            className="grid h-11 w-11 place-items-center rounded-r-full text-ink-soft hover:bg-warm disabled:opacity-40"
            onClick={() => changeQuantity(quantity + 1)}
            disabled={quantity >= maxQuantity}
            aria-label="Increase quantity"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <button type="button" className="btn btn-primary flex-1" onClick={() => add()} disabled={!purchasable || busy}>
          {busy ? 'Adding…' : purchasable ? 'Add to bag' : 'Currently unavailable'}
        </button>
        <button type="button" className="btn btn-outline" onClick={() => add('checkout')} disabled={!purchasable || busy}>
          Buy now
        </button>
        <button type="button" className="btn btn-ghost h-11 w-11 shrink-0 p-0" onClick={save} aria-label="Save for later" aria-pressed={saved}>
          {saved ? <Check className="h-5 w-5 text-success" /> : <Bookmark className="h-5 w-5" />}
        </button>
      </div>

      {feedback && (
        <p className={`mt-3 text-sm ${feedback.startsWith('Added') ? 'text-success' : 'text-danger'}`} role="status">
          {feedback}
          {feedback.startsWith('Added') && (
            <Link href="/cart" className="ml-2 underline underline-offset-2">
              View bag
            </Link>
          )}
        </p>
      )}

      <ul className="mt-7 grid gap-2.5 text-sm text-ink-soft">
        <li className="flex items-center gap-2.5">
          <Truck className="h-4 w-4 text-muted" aria-hidden />
          Delivery options and fees are shown at checkout.
        </li>
        <li className="flex items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 text-muted" aria-hidden />
          Secure checkout. Payment provider is confirmed before you pay.
        </li>
        <li className="flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 text-violet" aria-hidden />
          <Link href={`/ai-shopping?product=${encodeURIComponent(product.slug)}`} className="text-violet underline underline-offset-2">
            Ask the assistant about this product
          </Link>
        </li>
      </ul>

      {product.deliveryNote && <p className="mt-4 rounded-lg bg-warm px-3 py-2 text-xs text-muted">{product.deliveryNote}</p>}
    </div>
  );
}
