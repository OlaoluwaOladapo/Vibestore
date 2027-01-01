import { Suspense } from 'react';
import type { Metadata } from 'next';
import { CallbackClient } from '@/components/callback-client';

export const metadata: Metadata = { title: 'Confirming payment' };

export default function CallbackPage() {
  return (
    <div className="container-page py-16">
      <div className="mx-auto max-w-xl text-center">
        <h1 className="display text-3xl text-ink">Confirming your payment…</h1>
        <p className="mt-2 text-sm text-muted">Please wait while we check the payment status.</p>
        <div className="mt-6">
          <Suspense fallback={<div className="skeleton h-64 rounded-2xl" />}>
            <CallbackClient />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
