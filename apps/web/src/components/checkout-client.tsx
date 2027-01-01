'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Lock, ShieldCheck } from 'lucide-react';
import type { CheckoutQuoteDTO, DeliveryOptionDTO } from '@vibestore/shared';
import { ApiError } from '@vibestore/api-client';
import { browserApi } from '@/lib/api';
import { useSession } from './providers';
import { money } from '@/lib/format';

interface Provider {
  key: string;
  label: string;
}

const EMPTY_FORM = {
  email: '',
  phone: '',
  recipientName: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'Nigeria',
  customerNote: '',
  saveAddress: false,
};

export function CheckoutClient() {
  const router = useRouter();
  const { user } = useSession();
  const [quote, setQuote] = useState<CheckoutQuoteDTO | null>(null);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deliveryId, setDeliveryId] = useState('');
  const [providerKey, setProviderKey] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [idempotencyKey] = useState(() => `web-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`);

  useEffect(() => {
    let active = true;
    Promise.all([browserApi.checkout.quote(), browserApi.payments.providers().catch(() => ({ providers: [] as Provider[] }))])
      .then(([nextQuote, providerResponse]) => {
        if (!active) return;
        setQuote(nextQuote);
        setDeliveryId(nextQuote.deliveryOptions[0]?.id ?? '');
        setProviders(providerResponse.providers);
        setProviderKey(providerResponse.providers[0]?.key ?? 'MOCK');
      })
      .catch((err) => active && setLoadError(err instanceof Error ? err.message : 'Could not load checkout.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (user) {
      setForm((current) => ({
        ...current,
        email: current.email || user.email,
        recipientName: current.recipientName || `${user.firstName} ${user.lastName}`.trim(),
        phone: current.phone || user.phone || '',
      }));
    }
  }, [user]);

  const selectedDelivery = useMemo<DeliveryOptionDTO | null>(
    () => quote?.deliveryOptions.find((option) => option.id === deliveryId) ?? null,
    [quote, deliveryId],
  );

  const totals = quote?.cart.totals;
  const shipping = selectedDelivery?.feeMinor ?? 0;
  const tax = quote && quote.taxMode !== 'NONE' ? Math.round(((totals?.subtotalMinor ?? 0) - (totals?.discountMinor ?? 0)) * (quote.taxRateBps / 10000)) : 0;
  const total = (totals?.subtotalMinor ?? 0) - (totals?.discountMinor ?? 0) + shipping + tax;

  function set<K extends keyof typeof EMPTY_FORM>(key: K, value: (typeof EMPTY_FORM)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!quote || quote.cart.items.length === 0) return;
    setSubmitting(true);
    setError(null);
    setFieldErrors({});
    try {
      const result = await browserApi.checkout.place({
        email: form.email || undefined,
        phone: form.phone,
        shippingAddress: {
          recipientName: form.recipientName,
          line1: form.line1,
          line2: form.line2 || undefined,
          city: form.city,
          state: form.state,
          postalCode: form.postalCode || undefined,
          country: form.country,
        },
        deliveryOptionId: deliveryId,
        paymentProvider: providerKey.toLowerCase(),
        customerNote: form.customerNote || undefined,
        saveAddress: form.saveAddress,
        idempotencyKey,
      });

      if (result.nextAction.type === 'REDIRECT') {
        window.location.assign(result.nextAction.url);
        return;
      }
      router.push(
        `/checkout/confirm?reference=${encodeURIComponent(result.payment.reference)}&order=${encodeURIComponent(result.order.number)}`,
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setError(err instanceof Error ? err.message : 'Could not place the order.');
      }
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="skeleton h-96 rounded-2xl" />
        <div className="skeleton h-64 rounded-2xl" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="panel p-10 text-center">
        <p className="text-sm text-danger">{loadError}</p>
        <Link href="/cart" className="btn btn-outline btn-sm mt-4">
          Back to bag
        </Link>
      </div>
    );
  }

  if (!quote || quote.cart.items.length === 0) {
    return (
      <div className="panel p-12 text-center">
        <h2 className="display text-2xl text-ink">Your bag is empty</h2>
        <p className="mt-2 text-sm text-muted">Add something you love before checking out.</p>
        <Link href="/shop" className="btn btn-primary btn-sm mt-5">
          Browse products
        </Link>
      </div>
    );
  }

  const field = (name: keyof typeof EMPTY_FORM) => ({
    value: String(form[name] ?? ''),
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(name, event.target.value as never),
    'aria-invalid': Boolean(fieldErrors[name]),
  });

  return (
    <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:items-start">
      <div className="space-y-5">
        {/* contact */}
        <section className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-ink">Contact</h2>
            {!user && (
              <Link href="/sign-in?next=/checkout" className="text-xs font-medium text-violet underline underline-offset-2">
                Have an account? Sign in
              </Link>
            )}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="email" className="label">
                Email
              </label>
              <input id="email" type="email" required autoComplete="email" className="input" {...field('email')} />
              {fieldErrors.email && <p className="mt-1 text-xs text-danger">{fieldErrors.email}</p>}
            </div>
            <div>
              <label htmlFor="phone" className="label">
                Phone
              </label>
              <input id="phone" type="tel" required autoComplete="tel" className="input" {...field('phone')} />
              {fieldErrors.phone && <p className="mt-1 text-xs text-danger">{fieldErrors.phone}</p>}
            </div>
          </div>
        </section>

        {/* address */}
        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-semibold text-ink">Delivery address</h2>
          <div className="mt-4 grid gap-4">
            <div>
              <label htmlFor="recipientName" className="label">
                Full name
              </label>
              <input id="recipientName" required autoComplete="name" className="input" {...field('recipientName')} />
              {fieldErrors['shippingAddress.recipientName'] && (
                <p className="mt-1 text-xs text-danger">{fieldErrors['shippingAddress.recipientName']}</p>
              )}
            </div>
            <div>
              <label htmlFor="line1" className="label">
                Address
              </label>
              <input id="line1" required autoComplete="address-line1" className="input" placeholder="Street address" {...field('line1')} />
              {fieldErrors['shippingAddress.line1'] && <p className="mt-1 text-xs text-danger">{fieldErrors['shippingAddress.line1']}</p>}
            </div>
            <div>
              <label htmlFor="line2" className="label">
                Apartment, suite, etc. <span className="font-normal text-muted">(optional)</span>
              </label>
              <input id="line2" autoComplete="address-line2" className="input" {...field('line2')} />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="city" className="label">
                  City
                </label>
                <input id="city" required autoComplete="address-level2" className="input" {...field('city')} />
              </div>
              <div>
                <label htmlFor="state" className="label">
                  State / region
                </label>
                <input id="state" required autoComplete="address-level1" className="input" {...field('state')} />
              </div>
              <div>
                <label htmlFor="postalCode" className="label">
                  Postal code <span className="font-normal text-muted">(optional)</span>
                </label>
                <input id="postalCode" autoComplete="postal-code" className="input" {...field('postalCode')} />
              </div>
            </div>
            <div className="sm:w-1/2">
              <label htmlFor="country" className="label">
                Country
              </label>
              <input id="country" required autoComplete="country-name" className="input" {...field('country')} />
            </div>
            {user && (
              <label className="flex items-center gap-2 text-sm text-ink-soft">
                <input
                  type="checkbox"
                  checked={form.saveAddress}
                  onChange={(event) => set('saveAddress', event.target.checked)}
                  className="h-4 w-4 rounded border-line-strong accent-violet"
                />
                Save this address to my account
              </label>
            )}
          </div>
        </section>

        {/* delivery */}
        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-semibold text-ink">Delivery method</h2>
          <div className="mt-4 grid gap-2">
            {quote.deliveryOptions.map((option) => (
              <label
                key={option.id}
                className={`flex cursor-pointer items-center justify-between gap-4 rounded-xl border p-4 transition-colors ${
                  deliveryId === option.id ? 'border-ink bg-warm' : 'border-line hover:border-line-strong'
                }`}
              >
                <span className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="delivery"
                    value={option.id}
                    checked={deliveryId === option.id}
                    onChange={() => setDeliveryId(option.id)}
                    className="mt-1 h-4 w-4 accent-violet"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-ink">{option.name}</span>
                    <span className="block text-xs text-muted">{option.description}</span>
                    {option.etaMinDays !== null && (
                      <span className="mt-0.5 block text-xs text-muted">
                        Estimated {option.etaMinDays}
                        {option.etaMaxDays && option.etaMaxDays !== option.etaMinDays ? `–${option.etaMaxDays}` : ''} days after dispatch
                      </span>
                    )}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-semibold text-ink">
                  {option.feeMinor === 0 ? 'Included' : money(option.feeMinor, quote.cart.currency)}
                </span>
              </label>
            ))}
          </div>
        </section>

        {/* payment */}
        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-semibold text-ink">Payment</h2>
          <div className="mt-4 grid gap-2">
            {providers.length === 0 ? (
              <p className="rounded-xl border border-warning/30 bg-warning-soft p-4 text-sm text-warning">
                No payment provider is configured in this environment. Order placement is unavailable until one is enabled.
              </p>
            ) : (
              providers.map((provider) => (
                <label
                  key={provider.key}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${
                    providerKey === provider.key ? 'border-ink bg-warm' : 'border-line hover:border-line-strong'
                  }`}
                >
                  <input
                    type="radio"
                    name="provider"
                    value={provider.key}
                    checked={providerKey === provider.key}
                    onChange={() => setProviderKey(provider.key)}
                    className="h-4 w-4 accent-violet"
                  />
                  <span className="flex-1 text-sm font-medium text-ink">{provider.label}</span>
                  <Lock className="h-4 w-4 text-muted" aria-hidden />
                </label>
              ))
            )}
          </div>
          {providers.some((provider) => provider.key === 'MOCK') && (
            <p className="mt-3 rounded-lg bg-warm px-3 py-2 text-xs text-muted">
              Demo environment: the test provider is active and no real payment will be taken.
            </p>
          )}
        </section>

        {/* note */}
        <section className="card p-5 sm:p-6">
          <label htmlFor="customerNote" className="label">
            Order note <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea id="customerNote" className="input textarea" maxLength={500} {...field('customerNote')} />
        </section>
      </div>

      {/* summary */}
      <aside className="rounded-2xl border border-line bg-warm p-5 sm:p-6 lg:sticky lg:top-28">
        <h2 className="text-base font-semibold text-ink">Order summary</h2>
        <ul className="mt-4 space-y-3">
          {quote.cart.items.map((item) => (
            <li key={item.id} className="flex items-center gap-3">
              <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg border border-line bg-canvas">
                {item.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.image.url} alt={item.image.alt} className="h-full w-full object-contain p-1.5" />
                )}
                <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1 text-[10px] font-semibold text-white">
                  {item.quantity}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{item.productName}</p>
                <p className="truncate text-xs text-muted">{item.variantName}</p>
              </div>
              <p className="text-sm font-medium text-ink">{money(item.lineTotalMinor, item.currency)}</p>
            </li>
          ))}
        </ul>

        <div className="my-4 divider" />

        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted">Subtotal</span>
            <span className="font-medium text-ink">{money(totals?.subtotalMinor ?? 0, quote.cart.currency)}</span>
          </div>
          {(totals?.discountMinor ?? 0) > 0 && (
            <div className="flex justify-between text-success">
              <span>Discount {quote.cart.couponCode ? `(${quote.cart.couponCode})` : ''}</span>
              <span>−{money(totals?.discountMinor ?? 0, quote.cart.currency)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-muted">Delivery</span>
            <span className="font-medium text-ink">{shipping === 0 ? 'Included' : money(shipping, quote.cart.currency)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Tax</span>
            <span className="text-muted">{quote.taxMode === 'NONE' ? 'Not applicable' : money(tax, quote.cart.currency)}</span>
          </div>
          <div className="divider my-2" />
          <div className="flex justify-between text-base font-semibold text-ink">
            <span>Total</span>
            <span>{money(total, quote.cart.currency)}</span>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger" role="alert">
            {error}
          </div>
        )}

        <button type="submit" className="btn btn-primary mt-5 w-full" disabled={submitting || providers.length === 0}>
          {submitting ? 'Placing order…' : 'Place order'}
          {!submitting && <ArrowRight className="h-4 w-4" aria-hidden />}
        </button>

        <p className="mt-3 flex items-start gap-2 text-xs text-muted">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          By placing this order you agree to the <Link href="/terms" className="underline underline-offset-2">terms</Link> and{' '}
          <Link href="/privacy" className="underline underline-offset-2">privacy notice</Link>. Payment is completed with the selected
          provider.
        </p>
      </aside>
    </form>
  );
}
