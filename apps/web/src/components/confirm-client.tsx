'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, XCircle } from 'lucide-react';
import { browserApi } from '@/lib/api';
import type { PaymentStatusResponse } from '@vibestore/api-client';
import { money } from '@/lib/format';

export function ConfirmClient() {
  const router = useRouter();
  const params = useSearchParams();
  const reference = params.get('reference') ?? '';
  const orderFromQuery = params.get('order') ?? '';
  const [status, setStatus] = useState<PaymentStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelled, setCancelled] = useState(false);

  useEffect(() => {
    if (!reference) {
      setLoading(false);
      return;
    }
    browserApi.payments
      .status(reference)
      .then((next) => {
        setStatus(next);
        if (next.payment.status === 'PAID') {
          router.replace(`/checkout/success?reference=${encodeURIComponent(reference)}&order=${encodeURIComponent(next.orderNumber)}`);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load the payment.'))
      .finally(() => setLoading(false));
  }, [reference, router]);

  async function complete(outcome: 'success' | 'cancel') {
    setBusy(true);
    setError(null);
    try {
      await browserApi.payments.completeMock(reference, outcome);
      if (outcome === 'success') {
        router.push(`/checkout/success?reference=${encodeURIComponent(reference)}&order=${encodeURIComponent(orderFromQuery || status?.orderNumber || '')}`);
      } else {
        setCancelled(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete the payment.');
    } finally {
      setBusy(false);
    }
  }

  if (!reference) {
    return (
      <div className="panel p-10 text-center">
        <p className="text-sm text-muted">No payment reference was provided.</p>
        <Link href="/cart" className="btn btn-outline btn-sm mt-4">
          Back to bag
        </Link>
      </div>
    );
  }

  if (loading) return <div className="skeleton h-72 rounded-2xl" />;

  if (cancelled) {
    return (
      <div className="panel p-8 text-center sm:p-12">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-danger-soft text-danger">
          <XCircle className="h-7 w-7" aria-hidden />
        </span>
        <h2 className="display mt-5 text-2xl text-ink">Payment cancelled</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          No payment was taken. Your bag is still saved — you can retry payment or adjust your order.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/cart" className="btn btn-primary btn-sm">
            Return to bag
          </Link>
          <Link href="/help" className="btn btn-outline btn-sm">
            Need help?
          </Link>
        </div>
      </div>
    );
  }

  const payment = status?.payment;
  const orderNumber = orderFromQuery || status?.orderNumber;

  return (
    <div className="mx-auto max-w-xl">
      <div className="card p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-violet-soft text-violet">
            <CreditCard className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-base font-semibold text-ink">Confirm test payment</h2>
            <p className="text-xs text-muted">Demo provider — no real money moves.</p>
          </div>
        </div>

        <dl className="mt-6 divide-y divide-line text-sm">
          {orderNumber && (
            <div className="flex justify-between py-2.5">
              <dt className="text-muted">Order</dt>
              <dd className="font-medium text-ink">{orderNumber}</dd>
            </div>
          )}
          <div className="flex justify-between py-2.5">
            <dt className="text-muted">Reference</dt>
            <dd className="font-mono text-xs text-ink-soft">{reference}</dd>
          </div>
          {payment && (
            <>
              <div className="flex justify-between py-2.5">
                <dt className="text-muted">Amount</dt>
                <dd className="font-semibold text-ink">{money(payment.amountMinor, payment.currency)}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-muted">Status</dt>
                <dd className="font-medium text-warning">{payment.status}</dd>
              </div>
            </>
          )}
        </dl>

        {error && (
          <div className="mt-4 rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger" role="alert">
            {error}
          </div>
        )}

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button type="button" className="btn btn-primary" onClick={() => complete('success')} disabled={busy}>
            <CheckCircle2 className="h-4 w-4" aria-hidden />
            {busy ? 'Processing…' : 'Complete payment'}
          </button>
          <button type="button" className="btn btn-outline" onClick={() => complete('cancel')} disabled={busy}>
            Cancel payment
          </button>
        </div>
      </div>

      <p className="mt-4 text-center text-xs text-muted">
        This screen exists only because no live payment provider is connected in this environment. Real checkouts redirect to the
        provider&apos;s hosted page.
      </p>
    </div>
  );
}
