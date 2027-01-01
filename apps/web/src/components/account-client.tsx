'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  LogOut,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  Trash2,
  UserRound,
} from 'lucide-react';
import type { AddressDTO, OrderDetailDTO, OrderSummaryDTO, ProductCardDTO } from '@vibestore/shared';
import { ApiError } from '@vibestore/api-client';
import { browserApi } from '@/lib/api';
import { useCart, useSession } from './providers';
import { formatDate, initials, money, orderStatusStyle, titleCase } from '@/lib/format';

type Tab = 'overview' | 'orders' | 'addresses' | 'saved' | 'profile';

const TABS: { id: Tab; label: string; icon: typeof UserRound }[] = [
  { id: 'overview', label: 'Overview', icon: UserRound },
  { id: 'orders', label: 'Orders', icon: Package },
  { id: 'addresses', label: 'Addresses', icon: MapPin },
  { id: 'saved', label: 'Saved', icon: Bookmark },
  { id: 'profile', label: 'Profile', icon: UserRound },
];

export function AccountClient() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, loading, refresh, setUser, signOut } = useSession();
  const { refresh: refreshCart } = useCart();
  const initialTab = (params.get('tab') as Tab | null) ?? 'overview';
  const [tab, setTab] = useState<Tab>(TABS.some((item) => item.id === initialTab) ? initialTab : 'overview');
  const [orders, setOrders] = useState<OrderSummaryDTO[]>([]);
  const [addresses, setAddresses] = useState<AddressDTO[]>([]);
  const [saved, setSaved] = useState<ProductCardDTO[]>([]);
  const [detail, setDetail] = useState<OrderDetailDTO | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setDataLoading(true);
    Promise.allSettled([browserApi.orders.list(), browserApi.account.addresses(), browserApi.account.saved()]).then((results) => {
      if (results[0].status === 'fulfilled') setOrders(results[0].value);
      if (results[1].status === 'fulfilled') setAddresses(results[1].value);
      if (results[2].status === 'fulfilled') setSaved(results[2].value);
      setDataLoading(false);
    });
  }, [user]);

  async function loadOrder(number: string) {
    setError(null);
    try {
      setDetail(await browserApi.orders.get(number));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the order.');
    }
  }

  async function cancelOrder(number: string) {
    if (!window.confirm('Cancel this order? Reserved stock will be released.')) return;
    setError(null);
    try {
      const updated = await browserApi.orders.cancel(number);
      setDetail(updated);
      setOrders((current) => current.map((order) => (order.number === number ? { ...order, status: updated.status } : order)));
      setMessage('Order cancelled.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel the order.');
    }
  }

  async function retryPayment(number: string) {
    setError(null);
    try {
      const result = await browserApi.orders.pay(number);
      if (result.nextAction.type === 'REDIRECT') {
        window.location.assign(result.nextAction.url);
        return;
      }
      router.push(`/checkout/confirm?reference=${encodeURIComponent(result.payment.reference)}&order=${encodeURIComponent(number)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start payment.');
    }
  }

  async function removeSaved(productId: string) {
    try {
      setSaved(await browserApi.account.removeSaved(productId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update saved items.');
    }
  }

  async function removeAddress(id: string) {
    try {
      await browserApi.account.removeAddress(id);
      setAddresses((current) => current.filter((address) => address.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove the address.');
    }
  }

  async function handleSignOut() {
    await signOut();
    await refreshCart();
    router.push('/');
  }

  if (loading) {
    return <div className="skeleton h-96 rounded-2xl" />;
  }

  if (!user) {
    return (
      <div className="panel mx-auto max-w-lg p-10 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-canvas text-violet shadow-sm">
          <UserRound className="h-6 w-6" aria-hidden />
        </span>
        <h1 className="display mt-5 text-3xl text-ink">Sign in to your account</h1>
        <p className="mt-2 text-sm text-muted">See your orders, saved items, addresses and business pricing.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/sign-in?next=/account" className="btn btn-primary btn-sm">
            Sign in
          </Link>
          <Link href="/register" className="btn btn-outline btn-sm">
            Create an account
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-ink text-base font-semibold text-white">
            {initials(user.firstName, user.lastName)}
          </span>
          <div>
            <h1 className="display text-3xl text-ink sm:text-4xl">Hi, {user.firstName}</h1>
            <p className="text-sm text-muted">{user.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {user.business && (
            <span className="badge bg-violet-soft text-violet-ink">
              {user.business.name} · {titleCase(user.business.status)}
            </span>
          )}
          <button type="button" onClick={handleSignOut} className="btn btn-outline btn-sm">
            <LogOut className="h-4 w-4" aria-hidden /> Sign out
          </button>
        </div>
      </div>

      <div className="no-scrollbar mt-8 flex gap-1 overflow-x-auto border-b border-line pb-px">
        {TABS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setDetail(null);
                setError(null);
                setMessage(null);
              }}
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                tab === item.id ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'
              }`}
              aria-current={tab === item.id ? 'page' : undefined}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {item.label}
            </button>
          );
        })}
      </div>

      {message && <div className="mt-4 rounded-lg border border-success/30 bg-success-soft p-3 text-sm text-success">{message}</div>}
      {error && <div className="mt-4 rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger">{error}</div>}

      <div className="mt-8">
        {tab === 'overview' && (
          <div className="grid gap-4 sm:grid-cols-3">
            <button type="button" onClick={() => setTab('orders')} className="card p-5 text-left transition-colors hover:border-line-strong">
              <Package className="h-5 w-5 text-violet" aria-hidden />
              <p className="mt-3 text-2xl font-semibold text-ink">{orders.length}</p>
              <p className="text-sm text-muted">Orders placed</p>
            </button>
            <button type="button" onClick={() => setTab('saved')} className="card p-5 text-left transition-colors hover:border-line-strong">
              <Bookmark className="h-5 w-5 text-violet" aria-hidden />
              <p className="mt-3 text-2xl font-semibold text-ink">{saved.length}</p>
              <p className="text-sm text-muted">Saved items</p>
            </button>
            <button type="button" onClick={() => setTab('addresses')} className="card p-5 text-left transition-colors hover:border-line-strong">
              <MapPin className="h-5 w-5 text-violet" aria-hidden />
              <p className="mt-3 text-2xl font-semibold text-ink">{addresses.length}</p>
              <p className="text-sm text-muted">Saved addresses</p>
            </button>
            <div className="card p-5 sm:col-span-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-ink">Recent orders</h2>
                <button type="button" onClick={() => setTab('orders')} className="text-xs font-medium text-violet underline underline-offset-2">
                  View all
                </button>
              </div>
              {orders.length === 0 ? (
                <p className="mt-3 text-sm text-muted">
                  No orders yet.{' '}
                  <Link href="/shop" className="text-violet underline underline-offset-2">
                    Start shopping
                  </Link>
                  .
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-line">
                  {orders.slice(0, 3).map((order) => (
                    <li key={order.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <div>
                        <p className="font-medium text-ink">{order.number}</p>
                        <p className="text-xs text-muted">{formatDate(order.placedAt)}</p>
                      </div>
                      <span className={`badge ${orderStatusStyle(order.status)}`}>{titleCase(order.status)}</span>
                      <span className="font-medium text-ink">{money(order.totalMinor, order.currency)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {tab === 'orders' && (
          <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
            <div>
              {dataLoading ? (
                <div className="skeleton h-48 rounded-2xl" />
              ) : orders.length === 0 ? (
                <div className="panel p-8 text-center text-sm text-muted">
                  No orders yet.
                  <Link href="/shop" className="btn btn-primary btn-sm mt-4 block w-fit mx-auto">
                    Browse products
                  </Link>
                </div>
              ) : (
                <ul className="space-y-3">
                  {orders.map((order) => (
                    <li key={order.id}>
                      <button
                        type="button"
                        onClick={() => loadOrder(order.number)}
                        className={`w-full rounded-xl border p-4 text-left transition-colors ${
                          detail?.number === order.number ? 'border-ink bg-warm' : 'border-line hover:border-line-strong'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-sm font-semibold text-ink">{order.number}</span>
                          <span className={`badge ${orderStatusStyle(order.status)}`}>{titleCase(order.status)}</span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-xs text-muted">
                          <span>
                            {formatDate(order.placedAt)} · {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}
                          </span>
                          <span className="font-medium text-ink">{money(order.totalMinor, order.currency)}</span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-line bg-warm p-5 lg:sticky lg:top-28 lg:self-start">
              {detail ? (
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-base font-semibold text-ink">{detail.number}</h2>
                    <span className={`badge ${orderStatusStyle(detail.status)}`}>{titleCase(detail.status)}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted">Placed {formatDate(detail.placedAt)}</p>

                  <ul className="mt-4 space-y-3">
                    {detail.items.map((item) => (
                      <li key={item.id} className="flex items-center gap-3">
                        <div className="h-12 w-10 shrink-0 overflow-hidden rounded-lg border border-line bg-canvas">
                          {item.imageUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={item.imageUrl} alt="" className="h-full w-full object-contain p-1" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-ink">{item.productName}</p>
                          <p className="text-xs text-muted">
                            {item.variantName} × {item.quantity}
                          </p>
                        </div>
                        <p className="text-sm text-ink">{money(item.lineTotalMinor, detail.currency)}</p>
                      </li>
                    ))}
                  </ul>

                  <dl className="mt-4 space-y-1.5 border-t border-line pt-3 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-muted">Subtotal</dt>
                      <dd>{money(detail.subtotalMinor, detail.currency)}</dd>
                    </div>
                    {detail.discountMinor > 0 && (
                      <div className="flex justify-between text-success">
                        <dt>Discount</dt>
                        <dd>−{money(detail.discountMinor, detail.currency)}</dd>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <dt className="text-muted">Delivery</dt>
                      <dd>{money(detail.shippingMinor, detail.currency)}</dd>
                    </div>
                    <div className="flex justify-between text-base font-semibold">
                      <dt>Total</dt>
                      <dd>{money(detail.totalMinor, detail.currency)}</dd>
                    </div>
                  </dl>

                  <div className="mt-4 space-y-1.5 text-xs text-muted">
                    <p>
                      Ship to: {String(detail.shippingAddress.recipientName ?? '')}, {String(detail.shippingAddress.line1 ?? '')},{' '}
                      {String(detail.shippingAddress.city ?? '')}
                    </p>
                    {detail.shipments[0]?.trackingNumber && <p>Tracking: {detail.shipments[0].trackingNumber}</p>}
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {detail.status === 'PENDING_PAYMENT' && (
                      <>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => retryPayment(detail.number)}>
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Complete payment
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => cancelOrder(detail.number)}>
                          Cancel order
                        </button>
                      </>
                    )}
                    {detail.invoice && (
                      <span className="text-xs text-muted">
                        Invoice {detail.invoice.number} · {titleCase(detail.invoice.status)}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid h-full min-h-48 place-items-center text-center text-sm text-muted">
                  Select an order to see its details, items and status timeline.
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'addresses' && (
          <AddressBook addresses={addresses} onChange={setAddresses} onError={setError} />
        )}

        {tab === 'saved' && (
          <div>
            {saved.length === 0 ? (
              <div className="panel p-8 text-center text-sm text-muted">
                Nothing saved yet. Use the bookmark button on a product to keep it here.
                <Link href="/shop" className="btn btn-outline btn-sm mt-4 block w-fit mx-auto">
                  Browse products
                </Link>
              </div>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {saved.map((product) => (
                  <li key={product.id} className="flex items-center gap-3 rounded-xl border border-line p-3">
                    <Link href={`/products/${product.slug}`} className="h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-warm">
                      {product.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={product.image.url} alt={product.image.alt} className="h-full w-full object-contain p-1.5" />
                      )}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link href={`/products/${product.slug}`} className="block truncate text-sm font-medium text-ink hover:text-violet-ink">
                        {product.name}
                      </Link>
                      <p className="text-xs text-muted">{money(product.price.amountMinor, product.price.currency)}</p>
                      <p className="text-xs text-muted">{product.availability.label}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeSaved(product.id)}
                      className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-warm hover:text-danger"
                      aria-label={`Remove ${product.name} from saved items`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === 'profile' && (
          <ProfilePanel
            user={user}
            onUpdated={async (updated) => {
              setUser(updated);
              await refresh();
              setMessage('Profile updated.');
            }}
            onError={setError}
            onDeleted={async () => {
              await signOut();
              router.push('/');
            }}
          />
        )}
      </div>
    </div>
  );
}

function AddressBook({
  addresses,
  onChange,
  onError,
}: {
  addresses: AddressDTO[];
  onChange: (addresses: AddressDTO[]) => void;
  onError: (message: string | null) => void;
}) {
  const [open, setOpen] = useState(addresses.length === 0);
  const [form, setForm] = useState({
    label: '',
    recipientName: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'Nigeria',
  });
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    onError(null);
    try {
      const created = await browserApi.account.createAddress({
        ...form,
        label: form.label || undefined,
        line2: form.line2 || undefined,
        postalCode: form.postalCode || undefined,
        type: 'SHIPPING',
        isDefault: addresses.length === 0,
      });
      onChange([...addresses, created]);
      setOpen(false);
      setForm({ label: '', recipientName: '', phone: '', line1: '', line2: '', city: '', state: '', postalCode: '', country: 'Nigeria' });
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Could not save the address.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <div>
        {addresses.length === 0 ? (
          <div className="panel p-8 text-sm text-muted">No saved addresses yet.</div>
        ) : (
          <ul className="space-y-3">
            {addresses.map((address) => (
              <li key={address.id} className="flex items-start justify-between gap-3 rounded-xl border border-line p-4">
                <div className="text-sm">
                  <p className="font-semibold text-ink">
                    {address.recipientName}
                    {address.isDefault && <span className="ml-2 badge bg-violet-soft text-violet-ink">Default</span>}
                  </p>
                  <p className="mt-1 text-muted">
                    {address.line1}
                    {address.line2 ? `, ${address.line2}` : ''}
                  </p>
                  <p className="text-muted">
                    {address.city}, {address.state} {address.postalCode ?? ''}
                  </p>
                  <p className="text-muted">{address.country}</p>
                  <p className="mt-1 text-xs text-muted">{address.phone}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await browserApi.account.removeAddress(address.id);
                      onChange(addresses.filter((item) => item.id !== address.id));
                    } catch (err) {
                      onError(err instanceof Error ? err.message : 'Could not remove the address.');
                    }
                  }}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-warm hover:text-danger"
                  aria-label="Remove address"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card p-5">
        <button type="button" onClick={() => setOpen((value) => !value)} className="flex w-full items-center justify-between text-sm font-semibold text-ink">
          <span className="inline-flex items-center gap-2">
            <Plus className="h-4 w-4 text-violet" aria-hidden /> Add an address
          </span>
          <span className="text-xs text-muted">{open ? 'Hide' : 'Show'}</span>
        </button>
        {open && (
          <form onSubmit={submit} className="mt-4 grid gap-3">
            <div>
              <label htmlFor="a-recipient" className="label">
                Recipient name
              </label>
              <input id="a-recipient" required className="input" value={form.recipientName} onChange={(event) => setForm({ ...form, recipientName: event.target.value })} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="a-phone" className="label">
                  Phone
                </label>
                <input id="a-phone" required className="input" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
              </div>
              <div>
                <label htmlFor="a-label" className="label">
                  Label (optional)
                </label>
                <input id="a-label" className="input" placeholder="Home, office…" value={form.label} onChange={(event) => setForm({ ...form, label: event.target.value })} />
              </div>
            </div>
            <div>
              <label htmlFor="a-line1" className="label">
                Address
              </label>
              <input id="a-line1" required className="input" value={form.line1} onChange={(event) => setForm({ ...form, line1: event.target.value })} />
            </div>
            <div>
              <label htmlFor="a-line2" className="label">
                Apartment, suite, etc. (optional)
              </label>
              <input id="a-line2" className="input" value={form.line2} onChange={(event) => setForm({ ...form, line2: event.target.value })} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="a-city" className="label">
                  City
                </label>
                <input id="a-city" required className="input" value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} />
              </div>
              <div>
                <label htmlFor="a-state" className="label">
                  State
                </label>
                <input id="a-state" required className="input" value={form.state} onChange={(event) => setForm({ ...form, state: event.target.value })} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="a-postal" className="label">
                  Postal code (optional)
                </label>
                <input id="a-postal" className="input" value={form.postalCode} onChange={(event) => setForm({ ...form, postalCode: event.target.value })} />
              </div>
              <div>
                <label htmlFor="a-country" className="label">
                  Country
                </label>
                <input id="a-country" required className="input" value={form.country} onChange={(event) => setForm({ ...form, country: event.target.value })} />
              </div>
            </div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
              {busy ? 'Saving…' : 'Save address'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function ProfilePanel({
  user,
  onUpdated,
  onError,
  onDeleted,
}: {
  user: NonNullable<ReturnType<typeof useSession>['user']>;
  onUpdated: (user: NonNullable<ReturnType<typeof useSession>['user']>) => Promise<void>;
  onError: (message: string | null) => void;
  onDeleted: () => Promise<void>;
}) {
  const [form, setForm] = useState({ firstName: user.firstName, lastName: user.lastName, phone: user.phone ?? '' });
  const [busy, setBusy] = useState(false);
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [deletePassword, setDeletePassword] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    onError(null);
    try {
      const updated = await browserApi.auth.updateProfile({
        firstName: form.firstName,
        lastName: form.lastName,
        phone: form.phone || undefined,
      });
      await onUpdated(updated);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Could not update your profile.');
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setPasswordMessage(null);
    if (passwords.next !== passwords.confirm) {
      setPasswordMessage('New passwords do not match.');
      return;
    }
    try {
      await browserApi.auth.changePassword(passwords.current, passwords.next);
      setPasswords({ current: '', next: '', confirm: '' });
      setPasswordMessage('Password changed.');
    } catch (err) {
      setPasswordMessage(err instanceof ApiError ? err.message : 'Could not change your password.');
    }
  }

  async function deleteAccount(event: React.FormEvent) {
    event.preventDefault();
    if (!confirmDelete) return;
    try {
      await browserApi.auth.deleteAccount(deletePassword);
      await onDeleted();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Could not delete your account.');
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form onSubmit={saveProfile} className="card p-5">
        <h2 className="text-base font-semibold text-ink">Your details</h2>
        <div className="mt-4 grid gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="p-first" className="label">
                First name
              </label>
              <input id="p-first" required className="input" value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} />
            </div>
            <div>
              <label htmlFor="p-last" className="label">
                Last name
              </label>
              <input id="p-last" required className="input" value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} />
            </div>
          </div>
          <div>
            <label htmlFor="p-email" className="label">
              Email
            </label>
            <input id="p-email" className="input bg-warm" value={user.email} disabled />
          </div>
          <div>
            <label htmlFor="p-phone" className="label">
              Phone
            </label>
            <input id="p-phone" className="input" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
          </div>
          <button type="submit" className="btn btn-primary btn-sm w-fit" disabled={busy}>
            {busy ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>

      <div className="space-y-6">
        <form onSubmit={changePassword} className="card p-5">
          <h2 className="text-base font-semibold text-ink">Change password</h2>
          <div className="mt-4 grid gap-3">
            <div>
              <label htmlFor="p-current" className="label">
                Current password
              </label>
              <input id="p-current" type="password" required className="input" value={passwords.current} onChange={(event) => setPasswords({ ...passwords, current: event.target.value })} />
            </div>
            <div>
              <label htmlFor="p-next" className="label">
                New password
              </label>
              <input id="p-next" type="password" required className="input" value={passwords.next} onChange={(event) => setPasswords({ ...passwords, next: event.target.value })} />
            </div>
            <div>
              <label htmlFor="p-confirm" className="label">
                Confirm new password
              </label>
              <input id="p-confirm" type="password" required className="input" value={passwords.confirm} onChange={(event) => setPasswords({ ...passwords, confirm: event.target.value })} />
            </div>
            {passwordMessage && <p className={`text-sm ${passwordMessage === 'Password changed.' ? 'text-success' : 'text-danger'}`}>{passwordMessage}</p>}
            <button type="submit" className="btn btn-outline btn-sm w-fit">
              Update password
            </button>
          </div>
        </form>

        <form onSubmit={deleteAccount} className="card border-danger/20 p-5">
          <h2 className="text-base font-semibold text-danger">Delete account</h2>
          <p className="mt-1 text-xs text-muted">
            This removes your profile, addresses and saved items. Orders are retained where required for accounting and legal records.
          </p>
          <div className="mt-3">
            <label htmlFor="p-delete" className="label">
              Confirm with your password
            </label>
            <input id="p-delete" type="password" className="input" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} />
          </div>
          <label className="mt-3 flex items-start gap-2 text-xs text-ink-soft">
            <input type="checkbox" checked={confirmDelete} onChange={(event) => setConfirmDelete(event.target.checked)} className="mt-0.5 h-4 w-4 accent-danger" />
            I understand this cannot be undone.
          </label>
          <button type="submit" className="btn btn-sm mt-3 border border-danger/30 bg-danger-soft text-danger hover:bg-danger/10" disabled={!confirmDelete || !deletePassword}>
            Delete my account
          </button>
        </form>
      </div>
    </div>
  );
}
