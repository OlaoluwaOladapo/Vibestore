import Link from 'next/link';
import type { Metadata } from 'next';
import { Clock, Mail, MessageCircle, Package } from 'lucide-react';
import { ContactForm } from '@/components/contact-form';

export const metadata: Metadata = {
  title: 'Contact us',
  description: 'Questions about an order, a product or business purchasing? Get in touch with the VibeStore team.',
};

export default function ContactPage() {
  return (
    <div>
      <section className="border-b border-line bg-warm">
        <div className="container-page py-14 sm:py-20">
          <div className="max-w-2xl">
            <p className="eyebrow mb-3">Contact</p>
            <h1 className="display text-5xl text-ink sm:text-6xl">
              Real people, <span className="italic text-violet">happy to help.</span>
            </h1>
            <p className="mt-5 text-base leading-relaxed text-ink-soft">
              Send us a message and our support team will get back to you. For order questions, include your order number so we can
              help faster.
            </p>
          </div>
        </div>
      </section>

      <section className="container-page py-14 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
          <div>
            <h2 className="display text-3xl text-ink">Other ways to get help</h2>
            <ul className="mt-6 space-y-5">
              <li className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-violet-soft text-violet">
                  <MessageCircle className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">Ask the assistant</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted">
                    Quick answers about products, availability and your orders — available 24/7.
                  </p>
                  <Link href="/ai-shopping" className="mt-1.5 inline-block text-sm font-medium text-violet underline underline-offset-2">
                    Open the assistant
                  </Link>
                </div>
              </li>
              <li className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-violet-soft text-violet">
                  <Package className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">Track an order</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted">
                    Sign in to see live status, items and payment details for every order.
                  </p>
                  <Link href="/account?tab=orders" className="mt-1.5 inline-block text-sm font-medium text-violet underline underline-offset-2">
                    Go to your orders
                  </Link>
                </div>
              </li>
              <li className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-violet-soft text-violet">
                  <Clock className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">Support hours</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted">
                    Monday to Friday, 9:00–17:00 West Africa Time. Messages sent outside these hours are answered on the next
                    working day. Support hours are provisional for the pre-launch build.
                  </p>
                </div>
              </li>
              <li className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-violet-soft text-violet">
                  <Mail className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">Email</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted">
                    A dedicated support email address will be published at launch. Use the form for now and we will reply to the
                    address you provide.
                  </p>
                </div>
              </li>
            </ul>
            <div className="mt-8">
              <Link href="/help" className="btn btn-outline btn-sm">
                Visit the help centre
              </Link>
            </div>
          </div>

          <div>
            <ContactForm />
          </div>
        </div>
      </section>
    </div>
  );
}
