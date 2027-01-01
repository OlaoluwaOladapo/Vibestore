'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useCart } from './providers';
import { money } from '@/lib/format';

export function CartView() {
  const { cart, loading, error, updateItem, removeItem, applyCoupon, removeCoupon, itemCount } = useCart();
  const [coupon, setCoupon] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  async function submitCoupon(event: React.FormEvent) {
    event.preventDefault();
    if (!coupon.trim()) return;
    setCouponBusy(true);
    setCouponError(null);
    try {
      await applyCoupon(coupon.trim());
      setCoupon('');
    } catch (err) {
      setCouponError(err instanceof Error ? err.message : 'That code could not be applied.');
    } finally {
      setCouponBusy(false);
    }
  }

  if (loading && !cart) {
    return (
      <div className="grid gap-4">
        <div className="skeleton h-28 rounded-2xl" />
        <div className="skeleton h-28 rounded-2xl" />
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="panel px-6 py-16 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-canvas text-violet shadow-sm">
          <ShoppingBag className="h-6 w-6" aria-hidden />
        </span>
        <h2 className="display mt-5 text-2xl text-ink">Your bag is taking a breather</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">Discover something you&apos;ll love, or ask the assistant for a shortlist.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/shop" className="btn btn-primary btn-sm">
            Browse products
          </Link>
          <Link href="/ai-shopping" className="btn btn-outline btn-sm">
            Ask the assistant
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr] lg:items-start">
      <div>
        <div className="divide-y divide-line rounded-2xl border border-line">
          {cart.items.map((item) => (
            <div key={item.id} className="flex gap-4 p-4 sm:p-5">
              <Link href={`/products/${item.productSlug}`} className="shrink-0">
                <div className="h-24 w-20 overflow-hidden rounded-xl bg-warm sm:h-28 sm:w-24">
                  {item.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.image.url} alt={item.image.alt} className="h-full w-full object-contain p-2" />
                  ) : (
                    <div className="grid h-full place-items-center text-[10px] text-muted">No image</div>
                  )}
                </div>
              </Link>

              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/products/${item.productSlug}`} className="text-sm font-semibold text-ink hover:text-violet-ink">
                      {item.productName}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted">{item.variantName} · {item.sku}</p>
                    <p className="mt-1 text-xs text-muted">{money(item.unitAmountMinor, item.currency)} each</p>
                    {item.priceChanged && <p className="mt-1 text-xs font-medium text-warning">Price updated since you added this.</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-warm hover:text-danger"
                    aria-label={`Remove ${item.productName}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-3">
                  <div className="inline-flex h-9 items-center rounded-full border border-line-strong">
                    <button
                      type="button"
                      className="grid h-9 w-9 place-items-center rounded-l-full text-ink-soft hover:bg-warm disabled:opacity-40"
                      onClick={() => updateItem(item.id, item.quantity - 1)}
                      disabled={item.quantity <= 1}
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-semibold">{item.quantity}</span>
                    <button
                      type="button"
                      className="grid h-9 w-9 place-items-center rounded-r-full text-ink-soft hover:bg-warm disabled:opacity-40"
                      onClick={() => updateItem(item.id, item.quantity + 1)}
                      disabled={item.maxQuantity !== null && item.quantity >= item.maxQuantity}
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-sm font-semibold text-ink">{money(item.lineTotalMinor, item.currency)}</p>
                </div>
                {!item.availability.purchasable && (
                  <p className="mt-2 text-xs text-danger">This item is no longer available. Please remove it to continue.</p>
                )}
              </div>
            </div>
          ))}
        </div>

        {cart.warnings.length > 0 && (
          <div className="mt-4 rounded-xl border border-warning/30 bg-warning-soft p-4 text-sm text-warning">
            <ul className="space-y-1">
              {cart.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <Link href="/shop" className="text-sm font-medium text-violet underline underline-offset-2">
            Continue shopping
          </Link>
          <p className="text-xs text-muted">{itemCount} {itemCount === 1 ? 'item' : 'items'} in your bag</p>
        </div>
      </div>

      <aside className="rounded-2xl border border-line bg-warm p-5 sm:p-6">
        <h2 className="text-base font-semibold text-ink">Order summary</h2>

        <div className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted">Subtotal</span>
            <span className="font-medium text-ink">{money(cart.totals.subtotalMinor, cart.totals.currency)}</span>
          </div>
          {cart.totals.discountMinor > 0 && (
            <div className="flex justify-between text-success">
              <span>Discount {cart.couponCode ? `(${cart.couponCode})` : ''}</span>
              <span>−{money(cart.totals.discountMinor, cart.totals.currency)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-muted">Delivery</span>
            <span className="text-muted">Calculated at checkout</span>
          </div>
          <div className="divider my-3" />
          <div className="flex justify-between text-base font-semibold text-ink">
            <span>Total</span>
            <span>{money(cart.totals.totalMinor, cart.totals.currency)}</span>
          </div>
          <p className="text-xs text-muted">Taxes, if applicable, are shown at checkout.</p>
        </div>

        {cart.couponCode ? (
          <div className="mt-4 flex items-center justify-between rounded-lg border border-success/30 bg-success-soft px-3 py-2 text-sm text-success">
            <span>Code {cart.couponCode} applied</span>
            <button type="button" onClick={() => removeCoupon()} className="text-xs font-semibold underline underline-offset-2">
              Remove
            </button>
          </div>
        ) : (
          <form onSubmit={submitCoupon} className="mt-4">
            <label htmlFor="coupon" className="label">
              Discount code
            </label>
            <div className="flex gap-2">
              <input id="coupon" value={coupon} onChange={(event) => setCoupon(event.target.value.toUpperCase())} className="input" placeholder="Enter code" />
              <button type="submit" className="btn btn-outline btn-sm shrink-0" disabled={couponBusy}>
                {couponBusy ? 'Applying…' : 'Apply'}
              </button>
            </div>
            {couponError && <p className="mt-2 text-xs text-danger">{couponError}</p>}
          </form>
        )}

        {error && <p className="mt-3 text-xs text-danger">{error}</p>}

        <Link
          href="/checkout"
          className={`btn btn-primary mt-5 w-full ${cart.items.some((item) => !item.availability.purchasable) ? 'pointer-events-none opacity-50' : ''}`}
          aria-disabled={cart.items.some((item) => !item.availability.purchasable)}
        >
          Checkout
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
        <p className="mt-3 text-center text-xs text-muted">Secure checkout. Delivery options are confirmed before payment.</p>
      </aside>
    </div>
  );
}
