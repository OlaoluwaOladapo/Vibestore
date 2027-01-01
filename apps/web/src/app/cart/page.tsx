import type { Metadata } from 'next';
import { CartView } from '@/components/cart-view';

export const metadata: Metadata = { title: 'Your bag' };

export default function CartPage() {
  return (
    <div className="container-page py-10 sm:py-14">
      <header className="mb-8">
        <p className="eyebrow mb-3">Almost yours</p>
        <h1 className="display text-4xl text-ink sm:text-5xl">Your bag</h1>
      </header>
      <CartView />
    </div>
  );
}
