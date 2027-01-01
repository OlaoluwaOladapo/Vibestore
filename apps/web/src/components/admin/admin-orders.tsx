'use client';

import { useCallback, useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { OrderDetailDTO } from '@vibestore/shared';
import { ApiError, type AdminList, type AdminOrderRow } from '@vibestore/api-client';
import { browserApi } from '@/lib/api';
import { formatDateTime, money, orderStatusStyle, titleCase } from '@/lib/format';
import { useSession } from '../providers';

const STATUSES = [
  'PENDING_PAYMENT',
  'PAID',
  'PROCESSING',
  'READY_FOR_FULFILMENT',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
];

export function AdminOrders({ canWrite }: { canWrite: boolean }) {
  const { user } = useSession();
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminList<AdminOrderRow> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [selected, setSelected] = useState<OrderDetailDTO | null>(null);
  const [nextStatus, setNextStatus] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    browserApi.admin
      .orders({ status: status || undefined, q: appliedQuery || undefined, page, pageSize: 15 })
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load orders.'))
      .finally(() => setLoading(false));
  }, [status, appliedQuery, page]);

  useEffect(() => {
    load();
  }, [load]);

  async function openOrder(row: AdminOrderRow) {
    setError(null);
    setMessage(null);
    try {
      const detail = await browserApi.admin.order(row.id);
      setSelected(detail);
      setNextStatus(detail.status);
      setNote('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load the order.');
    }
  }

  async function updateStatus(event: React.FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await browserApi.admin.updateOrderStatus(selected.id, nextStatus, note || undefined);
      setSelected(updated);
      setNote('');
      setMessage(`Order ${updated.number} moved to ${titleCase(updated.status)}.`);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update the order status.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
          <button type="button" onClick={() => { setStatus(''); setPage(1); }} className={`chip text-xs ${status === '' ? 'chip-active' : ''}`}>
            All
          </button>
          {STATUSES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => { setStatus(item); setPage(1); }}
              className={`chip text-xs ${status === item ? 'chip-active' : ''}`}
            >
              {titleCase(item)}
            </button>
          ))}
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setAppliedQuery(query.trim());
            setPage(1);
          }}
          className="ml-auto flex items-center gap-2"
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="input h-9 w-48 pl-8 text-sm"
              placeholder="Order number or email"
              aria-label="Search orders"
            />
          </div>
          <button type="submit" className="btn btn-outline btn-sm">
            Search
          </button>
        </form>
      </div>

      {error && <div className="mb-4 rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-danger">{error}</div>}
      {message && <div className="mb-4 rounded-xl border border-success/30 bg-success-soft p-3 text-sm text-success">{message}</div>}

      <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr] xl:items-start">
        <div className="overflow-hidden rounded-2xl border border-line">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-warm text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Order</th>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {loading && !data ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-muted">Loading orders…</td>
                  </tr>
                ) : !data || data.items.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-muted">No orders match these filters.</td>
                  </tr>
                ) : (
                  data.items.map((order) => (
                    <tr
                      key={order.id}
                      onClick={() => openOrder(order)}
                      className={`cursor-pointer transition-colors hover:bg-warm ${selected?.id === order.id ? 'bg-warm' : ''}`}
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">{order.number}</p>
                        <p className="text-xs text-muted">{formatDateTime(order.placedAt)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-ink-soft">{order.customerName ?? 'Guest'}</p>
                        <p className="text-xs text-muted">{order.customerEmail}</p>
                        {order.businessName && <p className="text-xs text-violet-ink">{order.businessName}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`badge ${orderStatusStyle(order.status)}`}>{titleCase(order.status)}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-ink">{money(order.totalMinor, order.currency)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {data && data.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-xs text-muted">
              <span>
                Page {data.page} of {data.totalPages} · {data.total} orders
              </span>
              <div className="flex gap-2">
                <button type="button" className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
                  Previous
                </button>
                <button type="button" className="btn btn-outline btn-sm" disabled={page >= data.totalPages} onClick={() => setPage((value) => value + 1)}>
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

        <aside className="rounded-2xl border border-line bg-warm p-5 xl:sticky xl:top-28">
          {!selected ? (
            <p className="py-12 text-center text-sm text-muted">Select an order to see items, addresses, payment and timeline.</p>
          ) : (
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-ink">{selected.number}</h3>
                  <p className="text-xs text-muted">{formatDateTime(selected.placedAt)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-canvas hover:text-ink"
                  aria-label="Close order details"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <span className={`badge ${orderStatusStyle(selected.status)}`}>{titleCase(selected.status)}</span>
                {selected.business && <span className="badge bg-violet-soft text-violet-ink">{selected.business.name}</span>}
              </div>

              <div className="mt-4 rounded-xl bg-canvas p-3 text-xs text-ink-soft">
                <p className="font-semibold text-ink">{selected.email}</p>
                {selected.phone && <p>{selected.phone}</p>}
                <p className="mt-2">
                  {String(selected.shippingAddress.recipientName ?? '')}
                  <br />
                  {String(selected.shippingAddress.line1 ?? '')}
                  {selected.shippingAddress.line2 ? `, ${String(selected.shippingAddress.line2)}` : ''}
                  <br />
                  {String(selected.shippingAddress.city ?? '')}, {String(selected.shippingAddress.state ?? '')}
                  <br />
                  {String(selected.shippingAddress.country ?? '')}
                </p>
              </div>

              <ul className="mt-4 space-y-2.5">
                {selected.items.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-ink">{item.productName}</span>
                      <span className="block text-xs text-muted">
                        {item.variantName} · {item.sku} × {item.quantity}
                      </span>
                    </span>
                    <span className="shrink-0 font-medium text-ink">{money(item.lineTotalMinor, selected.currency)}</span>
                  </li>
                ))}
              </ul>

              <dl className="mt-4 space-y-1.5 border-t border-line pt-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted">Subtotal</dt>
                  <dd>{money(selected.subtotalMinor, selected.currency)}</dd>
                </div>
                {selected.discountMinor > 0 && (
                  <div className="flex justify-between text-success">
                    <dt>Discount</dt>
                    <dd>−{money(selected.discountMinor, selected.currency)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-muted">Delivery</dt>
                  <dd>{money(selected.shippingMinor, selected.currency)}</dd>
                </div>
                {selected.taxMinor > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted">Tax</dt>
                    <dd>{money(selected.taxMinor, selected.currency)}</dd>
                  </div>
                )}
                <div className="flex justify-between text-base font-semibold text-ink">
                  <dt>Total</dt>
                  <dd>{money(selected.totalMinor, selected.currency)}</dd>
                </div>
              </dl>

              {selected.customerNote && (
                <p className="mt-3 rounded-lg bg-canvas px-3 py-2 text-xs text-ink-soft">Note: {selected.customerNote}</p>
              )}

              {selected.payments.length > 0 && (
                <div className="mt-4 border-t border-line pt-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Payments</h4>
                  <ul className="mt-2 space-y-1.5 text-xs">
                    {selected.payments.map((payment) => (
                      <li key={payment.id} className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono text-ink-soft">{payment.reference}</span>
                        <span className="shrink-0 font-medium text-ink-soft">
                          {payment.provider} · {titleCase(payment.status)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {selected.timeline.length > 0 && (
                <div className="mt-4 border-t border-line pt-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Timeline</h4>
                  <ol className="mt-2 space-y-2 text-xs">
                    {selected.timeline.map((entry, index) => (
                      <li key={`${entry.status}-${index}`} className="flex gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet" aria-hidden />
                        <span>
                          <span className="font-medium text-ink-soft">{titleCase(entry.status)}</span>
                          <span className="text-muted"> · {formatDateTime(entry.at)}</span>
                          {entry.note && <span className="block text-muted">{entry.note}</span>}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {canWrite && (
                <form onSubmit={updateStatus} className="mt-5 border-t border-line pt-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Update status</h4>
                  <div className="mt-2 grid gap-2">
                    <label htmlFor="order-status" className="sr-only">
                      New status
                    </label>
                    <select id="order-status" value={nextStatus} onChange={(event) => setNextStatus(event.target.value)} className="input h-10 text-sm">
                      {STATUSES.map((item) => (
                        <option key={item} value={item}>
                          {titleCase(item)}
                        </option>
                      ))}
                    </select>
                    <input
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      className="input h-10 text-sm"
                      placeholder="Optional note for the timeline"
                      maxLength={300}
                      aria-label="Status note"
                    />
                    {(selected.status === 'SHIPPED' || selected.status === 'DELIVERED') && user && (
                      <p className="text-[11px] text-muted">
                        Marking as dispatched records the status change in the order timeline. Carrier tracking is added from the fulfilment workflow.
                      </p>
                    )}
                    <button type="submit" className="btn btn-primary btn-sm" disabled={busy || nextStatus === selected.status}>
                      {busy ? 'Updating…' : 'Save status'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
