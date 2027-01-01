import { Suspense } from 'react';
import type { Metadata } from 'next';
import { SignInForm } from '@/components/sign-in-form';

export const metadata: Metadata = { title: 'Sign in' };

export default function SignInPage() {
  return (
    <div className="container-page py-12 sm:py-16">
      <Suspense fallback={<div className="skeleton mx-auto h-96 max-w-md rounded-2xl" />}>
        <SignInForm />
      </Suspense>
    </div>
  );
}
