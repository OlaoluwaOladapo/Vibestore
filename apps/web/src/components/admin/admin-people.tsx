'use client';

import { useCallback, useEffect, useState } from 'react';
import { Building2, CheckCircle2, Search, ShieldAlert, XCircle } from 'lucide-react';
import type { BusinessDTO } from '@vibestore/shared';
import { ApiError, type AdminAuditRow, type AdminCustomer, type AdminList } from '@vibestore/api-client';
import { browserApi } from '@/lib/api';
import { formatDate, formatDateTime, money, titleCase } from '@/lib/format';

export function AdminPeople({
  section,
  canWrite,
}: {
  section: 'businesses' | 'customers' | 'audit';
  canWrite: boolean;
}) {
  if (section === 'businesses') return <BusinessesPanel canWrite={canWrite} />;
  if (section === 'customers') return <CustomersPanel canWrite={canWrite} />;
  return <AuditPanel />;
}

/* ------------------------------- businesses ------------------------------- */

function BusinessesPanel({ canWrite }: { canWrite: boolean }) {
  const [rows, setRows] = useState<BusinessDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState<BusinessDTO | null>(null);
  const [tier, setTier] = useState('STANDARD');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    browserApi.admin
      .businesses()
      .then(setRows)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load businesses.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function review(business: BusinessDTO, decision: 'APPROVE' | 'REJECT' | 'SUSPEND') {
    if (decision !== 'APPROVE' && !window.confirm(`${titleCase(decision)} ${business.name}?`)) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await browserApi.admin.reviewBusiness(business.id, {
        decision,
        tier: decision === 'APPROVE' ? tier : undefined,
        reviewNote: note.trim() || undefined,
      });
      setMessage(`${updated.name} is now ${updated.status.toLowerCase().replace(/_/g, ' ')}.`);
      setReviewing(null);
      setNote('');
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not review this business.');
    } finally {
      setBusy(false);
    }
  }

  if (loading && rows.length === 0) return <div className="skeleton h-64 rounded-2xl" />;

  const pending = rows.filter((row) => row.status === 'SUBMITTED' || row.status === 'UNDER_REVIEW');
  const others = rows.filter((row) => !pending.includes(row));

  return (
    <div className="space-y-6">
      {error && <div className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-danger">{error}</div>}
      {message && <div className="rounded-xl border border-success/30 bg-success-soft p-3 text-sm text-success">{message}</div>}

      {rows.length === 0 ? (
        <div className="panel p-10 text-center text-sm text-muted">No business applications yet.</div>
      ) : (
        <>
          {pending.length > 0 && (
            <section>
              <h3 className="mb-3 text-sm font-semibold text-ink">Awaiting review ({pending.length})</h3>
              <div className="space-y-3">
                {pending.map((business) => (
                  <BusinessCard
                    key={business.id}
                    business={business}
                    canWrite={canWrite}
                    expanded={reviewing?.id === business.id}
                    onExpand={() => {
                      setReviewing(reviewing?.id === business.id ? null : business);
                      setTier('STANDARD');
                      setNote('');
                    }}
                    tier={tier}
                    setTier={setTier}
                    note={note}
                    setNote={setNote}
                    busy={busy}
                    onReview={review}
                  />
                ))}
              </div>
            </section>
          )}

          {others.length > 0 && (
            <section>
              <h3 className="mb-3 text-sm font-semibold text-ink">All other businesses ({others.length})</h3>
              <div className="space-y-3">
                {others.map((business) => (
                  <BusinessCard
                    key={business.id}
                    business={business}
                    canWrite={canWrite}
                    expanded={reviewing?.id === business.id}
                    onExpand={() => {
                      setReviewing(reviewing?.id === business.id ? null : business);
                      setTier(business.tier ?? 'STANDARD');
                      setNote('');
                    }}
                    tier={tier}
                    setTier={setTier}
                    note={note}
                    setNote={setNote}
                    busy={busy}
                    onReview={review}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function BusinessCard({
  business,
  canWrite,
  expanded,
  onExpand,
  tier,
  setTier,
  note,
  setNote,
  busy,
  onReview,
}: {
  business: BusinessDTO;
  canWrite: boolean;
  expanded: boolean;
  onExpand: () => void;
  tier: string;
  setTier: (value: string) => void;
  note: string;
  setNote: (value: string) => void;
  busy: boolean;
  onReview: (business: BusinessDTO, decision: 'APPROVE' | 'REJECT' | 'SUSPEND') => void;
}) {
  const color =
    business.status === 'APPROVED'
      ? 'bg-success-soft text-success'
      : business.status === 'REJECTED' || business.status === 'SUSPENDED'
        ? 'bg-danger-soft text-danger'
        : 'bg-warning-soft text-warning';

  return (
    <div className="rounded-2xl border border-line p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-soft text-violet">
            <Building2 className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{business.name}</p>
            <p className="text-xs text-muted">
              {[business.industry, business.contactEmail, business.contactPhone].filter(Boolean).join(' · ') || 'No contact details'}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              Applied {formatDate(business.createdAt)}
              {business.registrationNumber ? ` · Reg ${business.registrationNumber}` : ''}
              {business.priceListCode ? ` · ${business.priceListCode}` : ''}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`badge ${color}`}>{titleCase(business.status)}</span>
          {canWrite && (
            <button type="button" className="btn btn-outline btn-sm" onClick={onExpand}>
              {expanded ? 'Close' : 'Review'}
            </button>
          )}
        </div>
      </div>

      {business.reviewNote && <p className="mt-3 rounded-lg bg-warm px-3 py-2 text-xs text-muted">Review note: {business.reviewNote}</p>}

      {expanded && canWrite && (
        <div className="mt-4 border-t border-line pt-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`tier-${business.id}`} className="label">
                Business tier
              </label>
              <select id={`tier-${business.id}`} value={tier} onChange={(event) => setTier(event.target.value)} className="input h-10 text-sm">
                {['STANDARD', 'PREFERRED', 'ENTERPRISE'].map((item) => (
                  <option key={item} value={item}>
                    {titleCase(item)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`note-${business.id}`} className="label">
                Review note (shared with the customer)
              </label>
              <input
                id={`note-${business.id}`}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                className="input h-10 text-sm"
                maxLength={500}
                placeholder="Optional"
              />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => onReview(business, 'APPROVE')}>
              <CheckCircle2 className="h-4 w-4" aria-hidden /> Approve
            </button>
            {business.status !== 'REJECTED' && (
              <button type="button" className="btn btn-outline btn-sm text-danger" disabled={busy} onClick={() => onReview(business, 'REJECT')}>
                <XCircle className="h-4 w-4" aria-hidden /> Reject
              </button>
            )}
            {business.status === 'APPROVED' && (
              <button type="button" className="btn btn-outline btn-sm text-danger" disabled={busy} onClick={() => onReview(business, 'SUSPEND')}>
                <ShieldAlert className="h-4 w-4" aria-hidden /> Suspend
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------- customers ------------------------------- */

function CustomersPanel({ canWrite }: { canWrite: boolean }) {
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminList<AdminCustomer> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    browserApi.admin
      .customers({ q: appliedQuery || undefined, page, pageSize: 15 })
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load customers.'))
      .finally(() => setLoading(false));
  }, [appliedQuery, page]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleStatus(customer: AdminCustomer) {
    const nextStatus = customer.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    if (nextStatus === 'SUSPENDED' && !window.confirm(`Suspend ${customer.email}? They will be signed out and unable to sign in.`)) return;
    setBusyId(customer.id);
    setError(null);
    setMessage(null);
    try {
      await browserApi.admin.setCustomerStatus(customer.id, nextStatus);
      setMessage(`${customer.email} is now ${nextStatus.toLowerCase()}.`);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update the customer.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">{data ? `${data.total} accounts` : 'Loading accounts…'}</p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setAppliedQuery(query.trim());
            setPage(1);
          }}
          className="flex items-center gap-2"
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="input h-9 w-52 pl-8 text-sm"
              placeholder="Name or email"
              aria-label="Search customers"
            />
          </div>
          <button type="submit" className="btn btn-outline btn-sm">
            Search
          </button>
        </form>
      </div>

      {error && <div className="mb-4 rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-danger">{error}</div>}
      {message && <div className="mb-4 rounded-xl border border-success/30 bg-success-soft p-3 text-sm text-success">{message}</div>}

      <div className="overflow-hidden rounded-2xl border border-line">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-warm text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Orders</th>
                <th className="px-4 py-3 font-semibold">Spent</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                {canWrite && <th className="px-4 py-3" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading && !data ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted">
                    Loading customers…
                  </td>
                </tr>
              ) : !data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted">
                    No customers match this search.
                  </td>
                </tr>
              ) : (
                data.items.map((customer) => (
                  <tr key={customer.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">
                        {customer.firstName} {customer.lastName}
                      </p>
                      <p className="text-xs text-muted">{customer.email}</p>
                      {customer.businessName && (
                        <p className="text-xs text-violet-ink">
                          {customer.businessName} · {titleCase(customer.businessStatus ?? '')}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-soft">{titleCase(customer.role)}</td>
                    <td className="px-4 py-3 text-ink-soft">{customer.orderCount}</td>
                    <td className="px-4 py-3 text-ink-soft">{money(customer.totalSpentMinor, customer.currency)}</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${customer.status === 'ACTIVE' ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger'}`}>
                        {titleCase(customer.status)}
                      </span>
                    </td>
                    {canWrite && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          className={`btn btn-sm ${customer.status === 'ACTIVE' ? 'btn-outline text-danger' : 'btn-primary'}`}
                          disabled={busyId === customer.id}
                          onClick={() => toggleStatus(customer)}
                        >
                          {customer.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-xs text-muted">
            <span>
              Page {data.page} of {data.totalPages}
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
    </div>
  );
}

/* ---------------------------------- audit --------------------------------- */

function AuditPanel() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminList<AdminAuditRow> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    browserApi.admin
      .auditLog({ page, pageSize: 25 })
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load the audit log.'))
      .finally(() => setLoading(false));
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <div className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-danger">{error}</div>;
  if (loading && !data) return <div className="skeleton h-72 rounded-2xl" />;

  return (
    <div>
      <div className="overflow-hidden rounded-2xl border border-line">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-warm text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">When</th>
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Actor</th>
                <th className="px-4 py-3 font-semibold">Entity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {!data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-muted">
                    No audit entries yet.
                  </td>
                </tr>
              ) : (
                data.items.map((entry) => (
                  <tr key={entry.id} className="align-top">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-muted">{formatDateTime(entry.createdAt)}</td>
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs text-ink">{entry.action}</p>
                      {entry.ip && <p className="text-[11px] text-muted">{entry.ip}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-soft">
                      {entry.actorRole ? titleCase(entry.actorRole) : 'System'}
                      {entry.actorId && <span className="block font-mono text-[10px] text-muted">{entry.actorId.slice(0, 10)}…</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-soft">
                      {entry.entityType ?? '—'}
                      {entry.entityId && <span className="block font-mono text-[10px] text-muted">{entry.entityId.slice(0, 10)}…</span>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      {data && data.totalPages > 1 && (
        <div className="mt-3 flex items-center justify-between text-xs text-muted">
          <span>
            Page {data.page} of {data.totalPages} · {data.total} entries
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
  );
}
