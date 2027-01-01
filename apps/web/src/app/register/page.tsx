import type { Metadata } from 'next';
import { RegisterForm } from '@/components/register-form';

export const metadata: Metadata = { title: 'Create an account' };

export default function RegisterPage() {
  return (
    <div className="container-page py-12 sm:py-16">
      <RegisterForm />
    </div>
  );
}
