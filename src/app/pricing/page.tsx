import type { Metadata } from 'next';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { MarketingShell } from '@/components/marketing/MarketingShell';
import { JsonLd } from '@/components/marketing/JsonLd';
import { PricingCalculator } from '@/components/marketing/PricingCalculator';

export const metadata: Metadata = {
  title: 'Pricing',
  description:
    'Schoolbud is priced per student, per term, in naira. Free up to 50 students. Work out your school’s cost, and let families cover it through their fees.',
  alternates: { canonical: '/pricing' },
};

const PRICING_FAQ = [
  {
    q: 'How is billing done?',
    a: 'Per student, per term. We count your students on a set day early in each term and send one bill. Pay by card through Paystack, or save a card and we charge it on the due date. Pay the whole year upfront and save 15%.',
  },
  {
    q: 'Do we pay for the holidays?',
    a: 'No. You pay for three terms a year, so the long vacation costs nothing.',
  },
  {
    q: 'What if students join or leave during the term?',
    a: 'We count once a term, so the bill doesn’t change mid-term. New students are counted from the next term.',
  },
  {
    q: 'Can families pay for Schoolbud instead of the school?',
    a: 'Yes, if you choose. Add Schoolbud to a fee plan as its own line, at exactly our price per student. When families pay it, it comes off your Schoolbud bill.',
  },
  {
    q: 'Is it really free for small schools?',
    a: 'Yes. Schools with up to 50 students use Schoolbud free, including fee collection: fee plans, online payment, receipts and reminders.',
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
          Pay per student, per term
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-mk-body md:text-[1.2rem]">
          Free up to 50 students. After that, you pay for the students you have, three terms a year, never for the holidays.
        </p>
      </section>

      <section aria-label="Plans" className="mk-wrap pb-24">
        <PricingCalculator />
      </section>

      <section aria-labelledby="pricing-faq-title" className="border-t border-mk-rule bg-mk-paper py-20 md:py-28">
        <div className="mk-wrap grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div>
            <h2 id="pricing-faq-title" className="text-[2rem] font-extrabold leading-[1.08] text-mk-ink md:text-[2.5rem]">
              About billing
            </h2>
            <p className="mt-5 max-w-sm leading-relaxed text-mk-body">
              Not sure which plan fits, or running more than one school? We’ll work it out with you.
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
