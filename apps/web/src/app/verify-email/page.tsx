import { Suspense } from 'react';
import type { Metadata } from 'next';
import { VerifyEmailClient } from '@/components/password-forms';

export const metadata: Metadata = { title: 'Verify your email' };

export default function VerifyEmailPage() {
  return (
    <div className="container-page py-16">
      <Suspense fallback={<div className="skeleton mx-auto h-56 max-w-md rounded-2xl" />}>
        <VerifyEmailClient />
      </Suspense>
    </div>
  );
}
