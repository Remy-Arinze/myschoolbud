import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { Plus } from 'lucide-react';
import { MarketingShell } from '@/components/marketing/MarketingShell';
import { JsonLd } from '@/components/marketing/JsonLd';
import { PricingTable } from '@/components/subscriptions/PricingTable';

export const metadata: Metadata = {
  title: 'Pricing',
  description:
    'Schoolbud plans for Nigerian schools, priced in naira and billed monthly or yearly. Compare student limits, staff accounts and AI credits.',
  alternates: { canonical: '/pricing' },
};

const PRICING_FAQ = [
  {
    q: 'How is billing done?',
    a: 'Plans are billed monthly or yearly in naira, by card through Paystack. Paying yearly gives you two months free.',
  },
  {
    q: 'Can we change plans later?',
    a: 'Yes. Upgrade whenever your school needs more students, staff accounts or AI credits. Your records stay exactly as they are.',
  },
  {
    q: 'What are AI credits?',
    a: 'Lois, the assistant built into Schoolbud, uses credits when it drafts lesson notes, sets tests or answers questions. Each plan includes a monthly allowance.',
  },
  {
    q: 'Do families pay extra when they pay fees online?',
    a: 'Families see one small processing fee before they pay. Your school receives the full fee in its own bank account.',
  },
];

export default function PricingPage() {
  return (
    <MarketingShell>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: PRICING_FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
        }}
      />

      <section aria-labelledby="pricing-title" className="mk-wrap pb-10 pt-16 md:pt-24">
        <h1 id="pricing-title" className="max-w-3xl text-[2.6rem] font-extrabold leading-[1.04] tracking-[-0.035em] text-mk-ink md:text-[3.6rem]">
          Plans that grow with your school
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-mk-body md:text-[1.2rem]">
          Priced in naira, billed monthly or yearly. Larger plans add more students, staff accounts and AI credits, so you only pay for the size you are.
        </p>
      </section>

      <section aria-label="Plans" className="mk-wrap pb-24">
        <Suspense fallback={<div className="h-[600px] animate-pulse rounded-2xl bg-mk-paper" />}>
          <PricingTable className="px-0" />
        </Suspense>
      </section>

      <section aria-labelledby="pricing-faq-title" className="border-t border-mk-rule bg-mk-paper py-20 md:py-28">
        <div className="mk-wrap grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div>
            <h2 id="pricing-faq-title" className="text-[2rem] font-extrabold leading-[1.08] text-mk-ink md:text-[2.5rem]">
              About billing
            </h2>
            <p className="mt-5 max-w-sm leading-relaxed text-mk-body">
              Not sure which plan fits? We’ll look at your student numbers with you.
            </p>
            <Link href="/contact" className="mk-btn mk-btn-quiet mt-6">
              Talk to us
            </Link>
          </div>
          <div className="border-t border-mk-rule">
            {PRICING_FAQ.map((f) => (
              <details key={f.q} className="border-b border-mk-rule">
                <summary className="flex items-center justify-between gap-6 py-5 text-[1.08rem] font-semibold text-mk-ink">
                  {f.q}
                  <Plus aria-hidden className="mk-faq-icon h-5 w-5 shrink-0 text-mk-muted transition-transform duration-200" />
                </summary>
                <p className="max-w-[40rem] pb-6 pr-10 leading-relaxed text-mk-body">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
