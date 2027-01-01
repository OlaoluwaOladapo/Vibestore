import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AccountClient } from '@/components/account-client';

export const metadata: Metadata = { title: 'Your account' };

export default function AccountPage() {
  return (
    <div className="container-page py-10 sm:py-14">
      <Suspense fallback={<div className="skeleton h-96 rounded-2xl" />}>
        <AccountClient />
      </Suspense>
    </div>
  );
}
