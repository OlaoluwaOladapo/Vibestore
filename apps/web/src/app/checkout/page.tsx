import type { Metadata } from 'next';
import { CheckoutClient } from '@/components/checkout-client';

export const metadata: Metadata = { title: 'Checkout' };

export default function CheckoutPage() {
  return (
    <div className="container-page py-10 sm:py-14">
      <header className="mb-8">
        <p className="eyebrow mb-3">Secure checkout</p>
        <h1 className="display text-4xl text-ink sm:text-5xl">Complete your order</h1>
        <p className="mt-3 text-sm text-muted">Delivery options, fees and the final total are confirmed before you pay.</p>
      </header>
      <CheckoutClient />
    </div>
  );
}
