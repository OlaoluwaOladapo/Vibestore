import { Suspense } from 'react';
import type { Metadata } from 'next';
import { ConfirmClient } from '@/components/confirm-client';

export const metadata: Metadata = { title: 'Confirm payment' };

export default function ConfirmPage() {
  return (
    <div className="container-page py-12 sm:py-16">
      <Suspense fallback={<div className="skeleton mx-auto h-72 max-w-xl rounded-2xl" />}>
        <ConfirmClient />
      </Suspense>
    </div>
  );
}
