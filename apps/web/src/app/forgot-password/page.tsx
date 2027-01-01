import type { Metadata } from 'next';
import { ForgotPasswordForm } from '@/components/password-forms';

export const metadata: Metadata = { title: 'Reset your password' };

export default function ForgotPasswordPage() {
  return (
    <div className="container-page py-12 sm:py-16">
      <ForgotPasswordForm />
    </div>
  );
}
