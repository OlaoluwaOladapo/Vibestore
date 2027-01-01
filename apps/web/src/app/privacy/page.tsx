import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy & cookies',
  description: 'How VibeStore handles personal data, cookies and AI conversations. Provisional pre-launch notice.',
};

export default function PrivacyPage() {
  return (
    <div className="container-page py-12 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow mb-3">Legal</p>
        <h1 className="display text-5xl text-ink">Privacy &amp; cookies</h1>
        <p className="mt-4 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning">
          Provisional notice — the legal entity, registered address and final privacy policy are pending and will be published
          before launch.
        </p>

        <div className="prose-vibe mt-8">
          <h2>Who we are</h2>
          <p>
            VibeStore operates this website and associated mobile applications. The legal entity responsible for your data has not
            yet been finalised; this notice will be updated with its details before we begin taking real orders.
          </p>

          <h2>What we collect</h2>
          <ul>
            <li>
              <strong>Account details</strong> — your name, email address, phone number (optional) and a securely hashed password.
            </li>
            <li>
              <strong>Order details</strong> — items purchased, delivery and contact details, order notes and payment references.
              Card details are handled by our payment providers and never stored on our servers.
            </li>
            <li>
              <strong>Business application details</strong> — if you apply for a business account, the business information you
              provide.
            </li>
            <li>
              <strong>Assistant conversations</strong> — messages you send to the AI assistant and the responses you receive. We ask
              you not to share sensitive personal or payment details in chat.
            </li>
            <li>
              <strong>Technical and usage data</strong> — essential cookies and session identifiers needed to keep you signed in and
              to maintain your shopping bag.
            </li>
          </ul>

          <h2>How we use it</h2>
          <p>
            We use your data to create and secure your account, process and deliver orders, provide support, prevent fraud and abuse,
            and improve the store. Marketing emails are only sent where you have opted in, and you can unsubscribe at any time.
          </p>

          <h2>Cookies and similar technologies</h2>
          <p>We use a small number of strictly necessary cookies:</p>
          <ul>
            <li>
              <strong>Session cookies</strong> that keep you signed in securely. They are HTTP-only and are not readable by page
              scripts.
            </li>
            <li>
              <strong>A bag identifier</strong> so that items in your bag are remembered before you sign in.
            </li>
          </ul>
          <p>
            If we introduce analytics or advertising cookies, we will ask for your consent first and update this notice.
          </p>

          <h2>AI assistant</h2>
          <p>
            The assistant answers using live catalogue, stock and — when you are signed in — your own order data. It is designed not
            to reveal other customers&apos; information. Conversations are stored with minimal personal data so you can continue a
            conversation. We do not use your conversations to make automated decisions that have legal or similarly significant
            effects on you.
          </p>

          <h2>Sharing</h2>
          <p>
            We share data only with service providers who help us run the store — such as hosting, payment and (when connected)
            email delivery — under appropriate safeguards, and where required by law.
          </p>

          <h2>Your choices</h2>
          <p>
            You can access and update most of your information in <Link href="/account">your account</Link>, and you can delete your
            account from the profile tab. To make a privacy request, <Link href="/contact">contact us</Link>.
          </p>

          <h2>Changes</h2>
          <p>We will update this notice as the service develops and will post the current version on this page.</p>
        </div>
      </div>
    </div>
  );
}
