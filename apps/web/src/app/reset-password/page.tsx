import { Suspense } from 'react';
import type { Metadata } from 'next';
import { ResetPasswordForm } from '@/components/password-forms';

export const metadata: Metadata = { title: 'Choose a new password' };

export default function ResetPasswordPage() {
  return (
    <div className="container-page py-12 sm:py-16">
      <Suspense fallback={<div className="skeleton mx-auto h-80 max-w-md rounded-2xl" />}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
