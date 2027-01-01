import { Suspense } from 'react';
import type { Metadata } from 'next';
import { CompareClient } from '@/components/compare-client';

export const metadata: Metadata = { title: 'Compare products' };

export default function ComparePage() {
  return (
    <div className="container-page py-10 sm:py-14">
      <Suspense fallback={<div className="panel grid h-64 place-items-center text-sm text-muted">Loading comparison…</div>}>
        <CompareClient />
      </Suspense>
    </div>
  );
}
