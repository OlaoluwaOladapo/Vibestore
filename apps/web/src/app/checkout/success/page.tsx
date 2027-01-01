import { Suspense } from 'react';
import type { Metadata } from 'next';
import { SuccessClient } from '@/components/success-client';

export const metadata: Metadata = { title: 'Order confirmed' };

export default function CheckoutSuccessPage() {
  return (
    <div className="container-page py-12 sm:py-16">
      <Suspense fallback={<div className="skeleton mx-auto h-72 max-w-xl rounded-2xl" />}>
        <SuccessClient />
      </Suspense>
    </div>
  );
}
