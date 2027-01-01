import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms of service',
  description: 'Provisional terms of service for the VibeStore pre-launch store.',
};

export default function TermsPage() {
  return (
    <div className="container-page py-12 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow mb-3">Legal</p>
        <h1 className="display text-5xl text-ink">Terms of service</h1>
        <p className="mt-4 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning">
          Provisional terms — the operator’s legal entity details and final commercial terms are pending and will be published
          before launch.
        </p>

        <div className="prose-vibe mt-8">
          <h2>About these terms</h2>
          <p>
            These terms govern your use of the VibeStore website, mobile applications and services (the &ldquo;Service&rdquo;). By
            creating an account or placing an order you agree to them. This is a pre-launch build: the catalogue, prices, delivery
            options and policies shown are provisional and may change before launch.
          </p>

          <h2>Accounts</h2>
          <ul>
            <li>You must provide accurate information and keep your login details confidential.</li>
            <li>You are responsible for activity on your account. Tell us promptly if you believe it has been compromised.</li>
            <li>We may suspend accounts that are used fraudulently, abusively, or in breach of these terms.</li>
            <li>You can delete your account from your profile at any time, subject to our retention of records required by law.</li>
          </ul>

          <h2>Products, prices and availability</h2>
          <p>
            Products are offered subject to availability. Prices are shown in the store currency and may change. If a pricing or
            availability error is identified before your order is fulfilled, we will contact you with the option to confirm the
            corrected details or cancel. Nothing on the Service is a binding offer until your order is accepted and paid for.
          </p>

          <h2>Orders and payment</h2>
          <p>
            When you place an order, you authorise us to charge the total shown at checkout using the payment method you select.
            Payment is handled by third-party payment providers and may be subject to their own terms. Order confirmation does not
            guarantee dispatch where a stock or payment issue arises; in that case we will contact you and refund any amount paid.
          </p>

          <h2>Delivery</h2>
          <p>
            Delivery options, fees and any estimates are confirmed at checkout. Estimates are not guaranteed delivery dates. Risk
            passes to you on delivery. Our current summary is on the <Link href="/shipping-and-returns">shipping and returns</Link>{' '}
            page.
          </p>

          <h2>Business accounts</h2>
          <p>
            Business pricing, terms and invoicing are available only to accounts approved by us and may be subject to additional
            conditions confirmed at approval. We may suspend or withdraw business pricing where an account breaches these terms.
          </p>

          <h2>AI assistant</h2>
          <p>
            The assistant is a helpful tool, not a source of binding promises. It answers from live store data but may occasionally
            be incomplete or wrong. Always confirm prices, availability and delivery details at checkout. Do not rely on assistant
            output for legal, financial or safety decisions.
          </p>

          <h2>Acceptable use</h2>
          <p>
            You agree not to misuse the Service, including by attempting to access other users&apos; accounts or data, probing or
            disrupting our systems, scraping at scale, or using the Service for unlawful purposes.
          </p>

          <h2>Consumer rights and liability</h2>
          <p>
            Nothing in these terms excludes or limits rights you have under applicable consumer protection law. Otherwise, the
            Service is provided on an &ldquo;as available&rdquo; basis during this pre-launch period and we are not liable for
            indirect or consequential losses to the extent permitted by law.
          </p>

          <h2>Changes and contact</h2>
          <p>
            We may update these terms as the Service develops; the current version will always be on this page. Questions?{' '}
            <Link href="/contact">Contact us</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
