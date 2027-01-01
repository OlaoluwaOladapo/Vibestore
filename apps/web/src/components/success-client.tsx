'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import { browserApi } from '@/lib/api';
import type { PaymentStatusResponse } from '@vibestore/api-client';
import { money } from '@/lib/format';

export function SuccessClient() {
  const params = useSearchParams();
  const reference = params.get('reference') ?? '';
  const orderFromQuery = params.get('order') ?? '';
  const [status, setStatus] = useState<PaymentStatusResponse | null>(null);
  const [loading, setLoading] = useState(Boolean(reference));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!reference) return;
    browserApi.payments
      .status(reference)
      .then(setStatus)
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not confirm the payment.'))
      .finally(() => setLoading(false));
  }, [reference]);

  if (loading) return <div className="skeleton mx-auto h-72 max-w-xl rounded-2xl" />;

  const paid = status?.payment.status === 'PAID';
  const orderNumber = orderFromQuery || status?.orderNumber;

  return (
    <div className="mx-auto max-w-xl">
      <div className="panel p-8 text-center sm:p-12">
        <span
          className={`mx-auto grid h-16 w-16 place-items-center rounded-full ${
            paid ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning'
          }`}
        >
          {paid ? <CheckCircle2 className="h-8 w-8" aria-hidden /> : <Clock className="h-8 w-8" aria-hidden />}
        </span>
        <h1 className="display mt-6 text-3xl text-ink sm:text-4xl">{paid ? 'Order confirmed' : 'Payment pending'}</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">
          {paid
            ? 'Thank you — your order is confirmed and now being prepared. Keep your order number handy for updates.'
            : 'We have not received confirmation of payment yet. If you completed payment, refresh in a moment. Your order is saved either way.'}
        </p>

        <dl className="mx-auto mt-6 max-w-sm divide-y divide-line text-left text-sm">
          {orderNumber && (
            <div className="flex justify-between py-2.5">
              <dt className="text-muted">Order number</dt>
              <dd className="font-semibold text-ink">{orderNumber}</dd>
            </div>
          )}
          {status?.payment && (
            <div className="flex justify-between py-2.5">
              <dt className="text-muted">Amount</dt>
              <dd className="font-semibold text-ink">{money(status.payment.amountMinor, status.payment.currency)}</dd>
            </div>
          )}
          <div className="flex justify-between py-2.5">
            <dt className="text-muted">Status</dt>
            <dd className={`font-medium ${paid ? 'text-success' : 'text-warning'}`}>{paid ? 'Paid' : status?.payment.status ?? 'Pending'}</dd>
          </div>
        </dl>

        {error && <p className="mt-4 text-sm text-danger">{error}</p>}

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/account" className="btn btn-primary btn-sm">
            View your orders
          </Link>
          <Link href="/shop" className="btn btn-outline btn-sm">
            Continue shopping
          </Link>
        </div>

        <p className="mt-6 text-xs text-muted">
          Need to change something? <Link href="/contact" className="underline underline-offset-2">Contact support</Link> with your order
          number.
        </p>
      </div>
    </div>
  );
}
