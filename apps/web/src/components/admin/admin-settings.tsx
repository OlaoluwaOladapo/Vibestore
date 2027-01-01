'use client';

import { useCallback, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { ApiError } from '@vibestore/api-client';
import { browserApi } from '@/lib/api';
import { formatDate, money, titleCase } from '@/lib/format';

type Promotion = Awaited<ReturnType<typeof browserApi.admin.promotions>>[number];
type DeliveryOption = Awaited<ReturnType<typeof browserApi.admin.deliveryOptions>>[number];

export function AdminSettings({ section, canWrite }: { section: 'promotions' | 'settings'; canWrite: boolean }) {
  if (section === 'promotions') return <PromotionsPanel canWrite={canWrite} />;
  return <SettingsPanel canWrite={canWrite} />;
}

/* ------------------------------- promotions ------------------------------- */

function PromotionsPanel({ canWrite }: { canWrite: boolean }) {
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [delivery, setDelivery] = useState<DeliveryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([browserApi.admin.promotions(), browserApi.admin.deliveryOptions()])
      .then(([nextPromotions, nextDelivery]) => {
        setPromotions(nextPromotions);
        setDelivery(nextDelivery);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load promotions.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="skeleton h-64 rounded-2xl" />;
  if (error) return <div className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-danger">{error}</div>;

  return (
    <div className="space-y-6">
      {!canWrite && (
        <p className="rounded-xl border border-line bg-warm p-3 text-xs text-muted">
          View only: creating and editing promotions requires the settings write permission.
        </p>
      )}

      <section className="overflow-hidden rounded-2xl border border-line">
        <div className="border-b border-line bg-warm px-4 py-3">
          <h3 className="text-sm font-semibold text-ink">Discount codes</h3>
          <p className="text-xs text-muted">Provisional launch offers. Review before publishing.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Code</th>
                <th className="px-4 py-2.5 font-semibold">Discount</th>
                <th className="px-4 py-2.5 font-semibold">Minimum</th>
                <th className="px-4 py-2.5 font-semibold">Used</th>
                <th className="px-4 py-2.5 font-semibold">Ends</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {promotions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted">
                    No discount codes configured.
                  </td>
                </tr>
              ) : (
                promotions.map((promotion) => (
                  <tr key={promotion.id}>
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-semibold text-ink">{promotion.code}</p>
                      <p className="text-xs text-muted">{promotion.description}</p>
                    </td>
                    <td className="px-4 py-3 text-ink-soft">
                      {promotion.type === 'PERCENT'
                        ? `${promotion.value}% off`
                        : promotion.type === 'FIXED'
                          ? `${money(promotion.value)} off`
                          : 'Free delivery'}
                    </td>
                    <td className="px-4 py-3 text-ink-soft">{money(promotion.minSubtotalMinor ?? 0)}</td>
                    <td className="px-4 py-3 text-ink-soft">
                      {promotion.usedCount}
                      {promotion.usageLimit ? ` / ${promotion.usageLimit}` : ''}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">{promotion.endsAt ? formatDate(promotion.endsAt) : 'No end date'}</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${promotion.isActive ? 'bg-success-soft text-success' : 'bg-warm text-muted'}`}>
                        {promotion.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line">
        <div className="border-b border-line bg-warm px-4 py-3">
          <h3 className="text-sm font-semibold text-ink">Delivery options</h3>
          <p className="text-xs text-muted">Fees and estimates are provisional and confirmed at checkout.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Option</th>
                <th className="px-4 py-2.5 font-semibold">Fee</th>
                <th className="px-4 py-2.5 font-semibold">Free over</th>
                <th className="px-4 py-2.5 font-semibold">Estimate</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {delivery.map((option) => (
                <tr key={option.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{option.name}</p>
                    <p className="text-xs text-muted">{option.description}</p>
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{option.feeMinor === 0 ? 'Included' : money(option.feeMinor)}</td>
                  <td className="px-4 py-3 text-ink-soft">{option.freeOverMinor ? money(option.freeOverMinor) : '—'}</td>
                  <td className="px-4 py-3 text-ink-soft">
                    {option.etaMinDays === null
                      ? '—'
                      : `${option.etaMinDays}${option.etaMaxDays && option.etaMaxDays !== option.etaMinDays ? `–${option.etaMaxDays}` : ''} days`}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`badge ${option.isActive ? 'bg-success-soft text-success' : 'bg-warm text-muted'}`}>
                      {option.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* -------------------------------- settings -------------------------------- */

function SettingsPanel({ canWrite }: { canWrite: boolean }) {
  const [form, setForm] = useState({
    taxMode: 'NONE' as 'NONE' | 'EXCLUSIVE',
    taxRatePercent: '0',
    defaultInventoryPolicy: 'TRACK_RESERVATIONS',
    lowStockThreshold: '3',
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    browserApi.admin
      .settings()
      .then((settings) => {
        setForm({
          taxMode: settings.taxMode,
          taxRatePercent: (settings.taxRateBps / 100).toString(),
          defaultInventoryPolicy: settings.defaultInventoryPolicy,
          lowStockThreshold: String(settings.lowStockThreshold),
        });
        setUpdatedAt(settings.updatedAt ?? null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load settings.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    const percent = Number(form.taxRatePercent);
    if (!Number.isFinite(percent) || percent < 0 || percent > 50) {
      setError('Enter a tax rate between 0 and 50%.');
      setBusy(false);
      return;
    }
    try {
      const saved = await browserApi.admin.updateSettings({
        taxMode: form.taxMode,
        taxRateBps: Math.round(percent * 100),
        defaultInventoryPolicy: form.defaultInventoryPolicy,
        lowStockThreshold: Math.max(0, Number.parseInt(form.lowStockThreshold, 10) || 0),
      });
      setUpdatedAt(saved.updatedAt ?? null);
      setMessage('Store settings saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save settings.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="skeleton h-64 rounded-2xl" />;

  return (
    <form onSubmit={save} className="card max-w-2xl p-5 sm:p-6">
      {!canWrite && (
        <p className="mb-4 rounded-xl border border-line bg-warm p-3 text-xs text-muted">
          View only: changing store settings requires the settings write permission.
        </p>
      )}

      <div className="grid gap-4">
        <div>
          <label htmlFor="taxMode" className="label">
            Tax treatment
          </label>
          <select
            id="taxMode"
            className="input"
            value={form.taxMode}
            disabled={!canWrite}
            onChange={(event) => setForm({ ...form, taxMode: event.target.value as 'NONE' | 'EXCLUSIVE' })}
          >
            <option value="NONE">No tax applied (tax treatment not yet confirmed)</option>
            <option value="EXCLUSIVE">Add tax on top of prices</option>
          </select>
          <p className="mt-1 text-xs text-muted">
            Tax registration and rates are an open business decision. Keep this disabled until confirmed by finance.
          </p>
        </div>

        <div>
          <label htmlFor="taxRate" className="label">
            Tax rate (%)
          </label>
          <input
            id="taxRate"
            type="number"
            step="0.01"
            min={0}
            max={50}
            className="input"
            value={form.taxRatePercent}
            disabled={!canWrite || form.taxMode === 'NONE'}
            onChange={(event) => setForm({ ...form, taxRatePercent: event.target.value })}
          />
        </div>

        <div>
          <label htmlFor="policy" className="label">
            Default inventory policy
          </label>
          <select
            id="policy"
            className="input"
            value={form.defaultInventoryPolicy}
            disabled={!canWrite}
            onChange={(event) => setForm({ ...form, defaultInventoryPolicy: event.target.value })}
          >
            <option value="TRACK_RESERVATIONS">Track reservations (count stock)</option>
            <option value="ALLOW_BACKORDER">Allow backorder</option>
            <option value="SUPPLIER_CONFIRMATION">Supplier confirmation</option>
          </select>
          <p className="mt-1 text-xs text-muted">
            Applied to new variants. Existing variants keep their own policy. {titleCase(form.defaultInventoryPolicy).replace(/_/g, ' ')}.
          </p>
        </div>

        <div>
          <label htmlFor="lowStock" className="label">
            Low stock threshold (units)
          </label>
          <input
            id="lowStock"
            type="number"
            min={0}
            max={1000}
            className="input w-32"
            value={form.lowStockThreshold}
            disabled={!canWrite}
            onChange={(event) => setForm({ ...form, lowStockThreshold: event.target.value })}
          />
        </div>
      </div>

      {error && <div className="mt-4 rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger">{error}</div>}
      {message && <div className="mt-4 rounded-lg border border-success/30 bg-success-soft p-3 text-sm text-success">{message}</div>}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">{updatedAt ? `Last updated ${formatDate(updatedAt)}` : 'Changes are recorded in the audit log.'}</p>
        <button type="submit" className="btn btn-primary btn-sm" disabled={!canWrite || busy}>
          <Save className="h-4 w-4" aria-hidden />
          {busy ? 'Saving…' : 'Save settings'}
        </button>
      </div>
    </form>
  );
}
