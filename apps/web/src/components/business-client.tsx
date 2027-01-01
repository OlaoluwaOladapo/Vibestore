'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Building2, CheckCircle2, Clock, FileText, XCircle } from 'lucide-react';
import type { BusinessDTO, OrderSummaryDTO } from '@vibestore/shared';
import { browserApi } from '@/lib/api';
import { useSession } from './providers';
import { formatDate, money, orderStatusStyle, titleCase } from '@/lib/format';

interface InvoiceRow {
  id: string;
  number: string;
  status: string;
  amountMinor: number;
  currency: string;
  issuedAt: string;
}

const STATUS_STEPS = ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED'];

export function BusinessClient() {
  const { user, loading } = useSession();
  const [business, setBusiness] = useState<BusinessDTO | null>(null);
  const [orders, setOrders] = useState<OrderSummaryDTO[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [fetching, setFetching] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFetching(true);
    Promise.allSettled([browserApi.business.me(), browserApi.business.orders(), browserApi.business.invoices()]).then((results) => {
      if (results[0].status === 'fulfilled') setBusiness(results[0].value);
      if (results[1].status === 'fulfilled') setOrders(results[1].value);
      if (results[2].status === 'fulfilled') setInvoices(results[2].value as InvoiceRow[]);
      setFetching(false);
    });
  }, [user]);

  if (loading || fetching) return <div className="skeleton h-80 rounded-2xl" />;

  if (!user) {
    return (
      <div className="panel p-10 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-canvas text-violet shadow-sm">
          <Building2 className="h-6 w-6" aria-hidden />
        </span>
        <h1 className="display mt-5 text-3xl text-ink">Business purchasing</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          Sign in or create an account to apply for business pricing and consolidated invoicing.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/sign-in?next=/business" className="btn btn-primary btn-sm">
            Sign in
          </Link>
          <Link href="/register" className="btn btn-outline btn-sm">
            Create an account
          </Link>
        </div>
      </div>
    );
  }

  if (!business) {
    return (
      <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-start">
        <div>
          <p className="eyebrow mb-3">VibeStore for business</p>
          <h1 className="display text-4xl text-ink sm:text-5xl">Buying for a team, studio or space?</h1>
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            Apply for a business account to request access to business pricing, quantity breaks and consolidated invoicing. Every
            application is reviewed by our team before pricing is enabled.
          </p>
          <ul className="mt-6 space-y-3 text-sm text-ink-soft">
            {[
              'Business price list with quantity-based pricing where configured.',
              'Invoices issued against your business profile.',
              'A dedicated purchasing contact for repeat orders.',
            ].map((item) => (
              <li key={item} className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
          <Link href="/business/apply" className="btn btn-primary mt-7">
            Apply for a business account
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        <div className="panel p-6">
          <h2 className="text-sm font-semibold text-ink">What we ask for</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>Registered business name</li>
            <li>Registration or tax reference (optional at application)</li>
            <li>Industry and approximate monthly purchasing volume</li>
            <li>A contact email and phone number</li>
          </ul>
          <p className="mt-5 text-xs text-muted">
            Approval is subject to review. Business pricing is only applied after approval; until then your account uses retail
            pricing.
          </p>
        </div>
      </div>
    );
  }

  const stepIndex = STATUS_STEPS.indexOf(business.status);
  const approved = business.status === 'APPROVED';
  const rejected = business.status === 'REJECTED' || business.status === 'SUSPENDED';

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Business account</p>
          <h1 className="display text-4xl text-ink sm:text-5xl">{business.name}</h1>
          <p className="mt-2 text-sm text-muted">
            {business.industry ?? 'Business purchasing'} · Applied {formatDate(business.createdAt)}
          </p>
        </div>
        <span
          className={`badge ${
            approved ? 'bg-success-soft text-success' : rejected ? 'bg-danger-soft text-danger' : 'bg-warning-soft text-warning'
          }`}
        >
          {titleCase(business.status)}
        </span>
      </div>

      {!rejected && (
        <ol className="mt-8 grid gap-3 sm:grid-cols-3">
          {STATUS_STEPS.map((step, index) => {
            const complete = approved || index <= stepIndex;
            return (
              <li key={step} className={`rounded-xl border p-4 ${complete ? 'border-ink bg-warm' : 'border-line'}`}>
                <span className={`grid h-8 w-8 place-items-center rounded-full ${complete ? 'bg-ink text-white' : 'bg-warm text-muted'}`}>
                  {complete ? <CheckCircle2 className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
                </span>
                <p className="mt-2 text-sm font-semibold text-ink">{titleCase(step)}</p>
                <p className="text-xs text-muted">
                  {step === 'SUBMITTED' && 'Application received'}
                  {step === 'UNDER_REVIEW' && 'Our team is reviewing'}
                  {step === 'APPROVED' && 'Business pricing enabled'}
                </p>
              </li>
            );
          })}
        </ol>
      )}

      {rejected && (
        <div className="mt-6 flex gap-3 rounded-xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
          <XCircle className="h-5 w-5 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">This business account is {business.status.toLowerCase()}.</p>
            {business.reviewNote && <p className="mt-1">{business.reviewNote}</p>}
            <Link href="/contact" className="mt-2 inline-block underline underline-offset-2">
              Contact the business team
            </Link>
          </div>
        </div>
      )}

      {approved && (
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="card p-5">
            <p className="text-xs text-muted">Price list</p>
            <p className="mt-1 text-lg font-semibold text-ink">{business.priceListCode ?? 'Business'}</p>
          </div>
          <div className="card p-5">
            <p className="text-xs text-muted">Tier</p>
            <p className="mt-1 text-lg font-semibold text-ink">{business.tier ?? 'Standard'}</p>
          </div>
          <div className="card p-5">
            <p className="text-xs text-muted">Verified</p>
            <p className="mt-1 text-lg font-semibold text-ink">{business.verifiedAt ? formatDate(business.verifiedAt) : '—'}</p>
          </div>
        </div>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/shop" className="btn btn-primary btn-sm">
          {approved ? 'Shop with business pricing' : 'Browse the catalogue'}
        </Link>
        <Link href="/contact" className="btn btn-outline btn-sm">
          Contact the business team
        </Link>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="text-base font-semibold text-ink">Business orders</h2>
          {orders.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No business orders yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
              {orders.map((order) => (
                <li key={order.id} className="flex items-center justify-between gap-3 p-4 text-sm">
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
        </section>

        <section>
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
            <FileText className="h-4 w-4 text-muted" aria-hidden /> Invoices
          </h2>
          {invoices.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No invoices issued yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
              {invoices.map((invoice) => (
                <li key={invoice.id} className="flex items-center justify-between gap-3 p-4 text-sm">
                  <div>
                    <p className="font-medium text-ink">{invoice.number}</p>
                    <p className="text-xs text-muted">{formatDate(invoice.issuedAt)}</p>
                  </div>
                  <span className="badge bg-warm text-muted">{titleCase(invoice.status)}</span>
                  <span className="font-medium text-ink">{money(invoice.amountMinor, invoice.currency)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
