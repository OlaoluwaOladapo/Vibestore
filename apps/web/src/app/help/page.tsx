import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight, BookOpen, CreditCard, PackageSearch, RotateCcw, ShieldCheck, Sparkles, Truck } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Help centre',
  description: 'Answers to common questions about ordering, delivery, payments, returns and the VibeStore assistant.',
};

const TOPICS = [
  {
    icon: PackageSearch,
    title: 'Orders & tracking',
    questions: [
      {
        q: 'How do I place an order?',
        a: 'Add items to your bag, open checkout, confirm your delivery address and choose a delivery method. Available payment options are shown before you place the order. Once payment is confirmed you will see an order number on the confirmation screen.',
      },
      {
        q: 'How do I track my order?',
        a: 'Sign in and open Account → Orders. Select an order to see its current status, the items, delivery address and payment reference. If you checked out as a guest, contact support with your order number.',
      },
      {
        q: 'Can I change or cancel an order?',
        a: 'Orders that are still awaiting payment can be cancelled from your account, which releases any reserved stock. For paid orders, contact support as soon as possible with your order number and we will advise what is possible.',
      },
    ],
  },
  {
    icon: Truck,
    title: 'Delivery',
    questions: [
      {
        q: 'What delivery options are available?',
        a: 'Standard delivery, express delivery and pickup options are configured for the store, and the exact options available to you are shown at checkout with their fee and any estimated timeframe. We do not promise delivery dates before checkout.',
      },
      {
        q: 'Do you deliver to my area?',
        a: 'Serviceable regions are still being finalised for launch. If your address cannot be fulfilled, checkout will tell you and our team can advise on alternatives.',
      },
      {
        q: 'Is delivery free?',
        a: 'Delivery fees depend on the method you choose and may be reduced or waived above certain order values, as shown at checkout. We will not claim free delivery generally unless and until it is confirmed as an offer.',
      },
    ],
  },
  {
    icon: CreditCard,
    title: 'Payments',
    questions: [
      {
        q: 'Which payment methods can I use?',
        a: 'The payment providers enabled for your region are displayed at checkout. In this pre-launch environment only a demonstration provider is active and no real money is taken.',
      },
      {
        q: 'Is my payment information secure?',
        a: 'Card details are never stored on VibeStore servers. When live providers are connected, payments are handled on the provider’s hosted checkout page.',
      },
      {
        q: 'What if my payment fails?',
        a: 'If payment does not complete, your order stays in a pending state and you can retry payment from Account → Orders. Reserved stock is released if an order is cancelled.',
      },
    ],
  },
  {
    icon: RotateCcw,
    title: 'Returns & refunds',
    questions: [
      {
        q: 'What is your returns policy?',
        a: 'Our full returns policy is being finalised and will be published before launch. The current summary is available on the Shipping & returns page. Contact support before sending anything back.',
      },
      {
        q: 'How long do refunds take?',
        a: 'Refund timing depends on your payment provider and bank. Once a refund is processed we will confirm it to you in writing; it typically appears after your bank’s own processing time.',
      },
    ],
  },
  {
    icon: Sparkles,
    title: 'The VibeStore assistant',
    questions: [
      {
        q: 'How does the assistant work?',
        a: 'When you ask a question, the assistant looks up matching products, live prices and availability from the store catalogue. If you are signed in it can also look up your own orders. It is designed never to invent prices, stock, delivery dates or order status.',
      },
      {
        q: 'What if it cannot answer?',
        a: 'It will say so and suggest next steps, including contacting our support team. You can ask for a human at any time and we will route you to support.',
      },
      {
        q: 'Does it remember my conversation?',
        a: 'Conversations are saved to your account or an anonymous session so you can continue where you left off. We keep personal details in the assistant to a minimum. See the privacy notice for how to request deletion.',
      },
    ],
  },
];

export default function HelpPage() {
  return (
    <div>
      <section className="border-b border-line bg-warm">
        <div className="container-page py-14 sm:py-20">
          <div className="max-w-2xl">
            <p className="eyebrow mb-3">Help centre</p>
            <h1 className="display text-5xl text-ink sm:text-6xl">How can we help?</h1>
            <p className="mt-5 text-base leading-relaxed text-ink-soft">
              Straight answers about ordering, delivery, payments and using the assistant. Can&apos;t find what you need? Our team
              is one message away.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/contact" className="btn btn-primary btn-sm">
                Contact support
              </Link>
              <Link href="/ai-shopping" className="btn btn-outline btn-sm">
                <Sparkles className="h-4 w-4 text-violet" aria-hidden /> Ask the assistant
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="container-page py-14 sm:py-20">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOPICS.map((topic) => (
            <div key={topic.title} className="rounded-2xl border border-line bg-warm p-5">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-canvas text-violet shadow-sm">
                <topic.icon className="h-[18px] w-[18px]" aria-hidden />
              </span>
              <h2 className="mt-3 text-base font-semibold text-ink">{topic.title}</h2>
              <p className="mt-1 text-xs text-muted">{topic.questions.length} articles</p>
            </div>
          ))}
        </div>

        <div className="mt-14 space-y-12">
          {TOPICS.map((topic) => (
            <section key={topic.title} id={topic.title.toLowerCase().replace(/[^a-z]+/g, '-')}>
              <div className="mb-5 flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-violet-soft text-violet">
                  <topic.icon className="h-[18px] w-[18px]" aria-hidden />
                </span>
                <h2 className="display text-3xl text-ink">{topic.title}</h2>
              </div>
              <div className="grid gap-3">
                {topic.questions.map((item) => (
                  <details key={item.q} className="group rounded-2xl border border-line bg-canvas p-5 open:bg-warm/50">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold text-ink">
                      {item.q}
                      <ArrowRight className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-90" aria-hidden />
                    </summary>
                    <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-soft">{item.a}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="panel mt-16 grid gap-6 p-8 sm:grid-cols-2 sm:p-10">
          <div>
            <span className="grid h-11 w-11 place-items-center rounded-full bg-canvas text-violet shadow-sm">
              <BookOpen className="h-5 w-5" aria-hidden />
            </span>
            <h2 className="display mt-4 text-3xl text-ink">Still need a hand?</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Our support team can look at your specific order or question and reply by email.
            </p>
            <Link href="/contact" className="btn btn-primary btn-sm mt-5">
              Message support
            </Link>
          </div>
          <div>
            <span className="grid h-11 w-11 place-items-center rounded-full bg-canvas text-violet shadow-sm">
              <ShieldCheck className="h-5 w-5" aria-hidden />
            </span>
            <h2 className="display mt-4 text-3xl text-ink">Pre-launch note</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              This help content is provisional while our policies, delivery regions and payment providers are being confirmed. It
              will be updated before launch.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
