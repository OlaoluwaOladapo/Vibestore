import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Shipping & returns',
  description: 'Provisional information about VibeStore delivery options, fulfilment and returns.',
};

export default function ShippingAndReturnsPage() {
  return (
    <div className="container-page py-12 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow mb-3">Policies</p>
        <h1 className="display text-5xl text-ink">Shipping &amp; returns</h1>
        <p className="mt-4 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning">
          Provisional policy summary — delivery regions, fees, timeframes and the final returns policy are pending business
          approval and will be confirmed before launch.
        </p>

        <div className="prose-vibe mt-8">
          <h2>Delivery options</h2>
          <p>
            The delivery methods available for your order are shown at checkout together with their fee and, where configured, an
            estimated timeframe. Delivery options currently configured in the demo store are:
          </p>
          <ul>
            <li>
              <strong>Standard delivery</strong> — an economy option with a published fee and any free-delivery threshold shown at
              checkout.
            </li>
            <li>
              <strong>Express delivery</strong> — a faster option where available, priced separately.
            </li>
            <li>
              <strong>Pickup</strong> — collection from a designated point where offered. Pickup locations are not yet published.
            </li>
          </ul>
          <p>
            Delivery estimates are estimates only. We do not guarantee a delivery date until your order has been reviewed and, where
            relevant, dispatched.
          </p>

          <h2>Order processing</h2>
          <p>
            Once payment is confirmed, your order moves into processing. Status changes are recorded on the order timeline, which
            you can see under Account → Orders. When an order is dispatched, tracking details will appear on your order where a
            carrier provides them.
          </p>

          <h2>Serviceable regions</h2>
          <p>
            Launch countries and serviceable delivery regions are an open business decision and are not yet finalised. If your
            address cannot be fulfilled, checkout will tell you and our support team can advise on alternatives.
          </p>

          <h2>Returns</h2>
          <p>
            Our full returns policy is being finalised. The principles we intend to apply are:
          </p>
          <ul>
            <li>Contact support before sending anything back, so we can advise on eligibility and the return process.</li>
            <li>Items should be returned in their original condition and packaging, unless they arrived damaged or faulty.</li>
            <li>Where a return is accepted, refunds are issued to the original payment method.</li>
            <li>Nothing in this policy affects rights you have under applicable consumer protection law.</li>
          </ul>
          <p>
            To start a return or ask a question, <Link href="/contact">contact our support team</Link> with your order number.
          </p>

          <h2>Need help?</h2>
          <p>
            Visit the <Link href="/help">help centre</Link> or <Link href="/contact">message us</Link>. For order-specific answers,
            sign in and check <Link href="/account">your account</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
