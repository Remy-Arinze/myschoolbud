import Link from 'next/link';
import { Plus } from 'lucide-react';
import { MarketingShell } from '@/components/marketing/MarketingShell';
import { ReportCardScene } from '@/components/marketing/ReportCardScene';
import { FeatureTour } from '@/components/marketing/FeatureTour';
import { InsightsSection } from '@/components/marketing/InsightsSection';
import { LifelongRecordSection } from '@/components/marketing/LifelongRecordSection';
import { BudSection } from '@/components/marketing/BudSection';
import { HOME_FAQ } from '@/components/marketing/faq-data';
import { HeroSchoolsLine, SchoolQuotes, type ShowcaseSchool } from '@/components/marketing/showcase';

const ROLES = [
  {
    who: 'Proprietors',
    what: 'See fees collected, results released and anything that needs your attention, without waiting for a report. Revenue figures are visible to you alone unless you share them.',
  },
  {
    who: 'Principals and admins',
    what: 'Run the term from one dashboard: sessions, classes, staff, timetables, admissions and report card releases.',
  },
  {
    who: 'Bursars',
    what: 'Bill every class, follow up on balances and confirm payments in one place, with a receipt for every naira.',
  },
  {
    who: 'Teachers',
    what: 'Enter scores, follow the scheme of work, and let Lois draft lesson notes, set tests and mark essays for you to approve.',
  },
  {
    who: 'Students',
    what: 'Check their timetable, results, fees and tests from any phone, revise with Bud, and keep their full record when they move on.',
  },
];

const PROMISES = [
  {
    title: 'Built around Nigerian data law',
    body: 'We process personal data in line with the Nigeria Data Protection Act 2023. Health notes and other sensitive details get extra protection.',
  },
  {
    title: 'Everyone sees only their part',
    body: 'Each staff member gets access to the pages their role needs. A teacher sees their classes; only you decide who sees the school’s money.',
  },
  {
    title: 'Your fees go straight to your bank',
    body: 'Online payments settle directly into your school’s account. Schoolbud never holds your school’s money.',
  },
];

const GETTING_STARTED = [
  {
    title: 'Register your school',
    body: 'Your school’s details and the owner’s contact. It takes a few minutes.',
  },
  {
    title: 'We check and approve it',
    body: 'Someone from our team reviews every new school before it goes live, then emails you to sign in.',
  },
  {
    title: 'Bring in your classes, staff and students',
    body: 'Add them one by one or upload a spreadsheet. A setup checklist on your dashboard shows what to do next.',
  },
];

export default function HomeContent({ schools = [] }: { schools?: ShowcaseSchool[] }) {
  return (
    <MarketingShell>
      {/* Hero */}
      <section aria-labelledby="hero-title" className="relative overflow-hidden">
        {/* Exercise-book ruling behind the report card */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 lg:block"
          style={{
            backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0 31px, #E3EBF6 31px 32px)',
            maskImage: 'linear-gradient(to right, transparent, #000 30%, #000 80%, transparent), linear-gradient(to bottom, transparent, #000 15%, #000 85%, transparent)',
            maskComposite: 'intersect',
            WebkitMaskComposite: 'source-in',
          }}
        />
        <div className="mk-wrap relative grid items-center gap-14 pb-20 pt-14 md:pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10 lg:pb-28">
          <div className="max-w-[36rem]">
            <h1 id="hero-title" className="text-[2.6rem] font-extrabold leading-[1.02] tracking-[-0.035em] text-mk-ink sm:text-[3.4rem] lg:text-[4.1rem]">
              Run your whole school from one place
            </h1>
            <p className="mt-6 text-[1.15rem] leading-relaxed text-mk-body md:text-[1.25rem]">
              Results, school fees, timetables, admissions and AI-marked tests for Nigerian primary and secondary schools, plus a record that stays with every student for life.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/auth/register-school" className="mk-btn mk-btn-primary mk-btn-lg">
                Set up your school
              </Link>
              <Link href="/contact" className="mk-btn mk-btn-quiet mk-btn-lg">
                Talk to us
              </Link>
            </div>
            <p className="mt-5 text-[0.92rem] text-mk-muted">Works in the browser on any phone or laptop. Nothing to install.</p>
            <HeroSchoolsLine schools={schools} />
          </div>

          <ReportCardScene />
        </div>
      </section>

      {/* What it covers, at a glance: doubles as a jump list into the tour */}
      <nav aria-label="What Schoolbud covers" className="border-y border-mk-rule bg-white">
        <ul className="mk-wrap grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8">
          {[
            ['#results', 'Results', 'Report cards and positions'],
            ['#fees', 'Fees', 'Billing, payments, receipts'],
            ['#timetables', 'Timetables', 'Class and exam schedules'],
            ['#admissions', 'Admissions', 'Your own application page'],
            ['#assessments', 'Assessments', 'AI-drafted tests, auto-marking'],
            ['#teaching', 'Teaching', 'Curriculum and lesson notes'],
            ['#insights', 'Performance', 'Early warnings from Lois'],
            ['#records', 'Student records', 'Transfers and transcripts'],
          ].map(([href, name, line]) => (
            <li key={href} className="border-mk-rule py-5 pr-4 xl:pl-5 xl:first:pl-0 xl:[&:not(:last-child)]:border-r">
              <a href={href} className="group block">
                <span className="block text-[0.98rem] font-semibold text-mk-ink group-hover:text-mk-blue">{name}</span>
                <span className="mt-0.5 block text-[0.85rem] text-mk-muted">{line}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <FeatureTour />

      <InsightsSection />

      <LifelongRecordSection />

      <BudSection />

      {/* Roles */}
      <section aria-labelledby="roles-title" className="py-24 md:py-32">
        <div className="mk-wrap grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div>
            <h2 id="roles-title" className="text-[2rem] font-extrabold leading-[1.08] text-mk-ink md:text-[2.75rem]">
              One login for everyone who keeps the school running
            </h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-mk-body">
              Each person gets a dashboard shaped around their job, working from the same records.
            </p>
          </div>
          <dl>
            {ROLES.map((r) => (
              <div key={r.who} className="grid gap-1 border-t border-mk-rule py-6 last:border-b sm:grid-cols-[200px_1fr] sm:gap-8">
                <dt className="text-[1.05rem] font-bold text-mk-ink">{r.who}</dt>
                <dd className="text-[1rem] leading-relaxed text-mk-body">{r.what}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <SchoolQuotes schools={schools} />

      {/* Trust */}
      <section aria-labelledby="trust-title" className="border-t border-mk-rule py-24 md:py-32">
        <div className="mk-wrap">
          <h2 id="trust-title" className="max-w-2xl text-[2rem] font-extrabold leading-[1.08] text-mk-ink md:text-[2.75rem]">
            Your school’s records stay your school’s
          </h2>
          <div className="mt-14 grid gap-x-12 gap-y-10 md:grid-cols-3">
            {PROMISES.map((p) => (
              <div key={p.title} className="border-t-2 border-mk-ink pt-6">
                <h3 className="text-[1.2rem] font-bold text-mk-ink">{p.title}</h3>
                <p className="mt-3 max-w-[30rem] leading-relaxed text-mk-body">{p.body}</p>
              </div>
            ))}
          </div>
          <p className="mt-14 text-mk-body">
            Read exactly what we collect and why in our{' '}
            <Link href="/privacy" className="font-semibold text-mk-blue underline decoration-mk-blue/30 underline-offset-4 hover:decoration-mk-blue">
              privacy policy
            </Link>
            .
          </p>
        </div>
      </section>

      {/* Pricing + FAQ */}
      <section aria-labelledby="faq-title" className="py-24 md:py-32">
        <div className="mk-wrap grid gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div>
            <h2 id="faq-title" className="text-[2rem] font-extrabold leading-[1.08] text-mk-ink md:text-[2.75rem]">
              Questions schools ask us
            </h2>
            <div className="mt-8 rounded-lg bg-mk-paper p-6">
              <p className="font-bold text-mk-ink">Per student, per term. Never the holidays.</p>
              <p className="mt-2 leading-relaxed text-mk-body">Free up to 50 students. Above that, pay for the students you have, three terms a year, or let families cover it through their fees.</p>
              <Link href="/pricing" className="mt-4 inline-block font-semibold text-mk-blue underline decoration-mk-blue/30 underline-offset-4 hover:decoration-mk-blue">
                Work out your price
              </Link>
            </div>
          </div>
          <div className="border-t border-mk-rule">
            {HOME_FAQ.map((f) => (
              <details key={f.q} className="group border-b border-mk-rule">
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

      {/* Closing call to action: what happens after you sign up */}
      <section aria-labelledby="cta-title" className="pb-24">
        <div className="mk-wrap rounded-2xl bg-mk-blue px-6 py-16 text-white md:px-14 md:py-20">
          <div className="grid gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
            <div>
              <h2 id="cta-title" className="text-[2rem] font-extrabold leading-[1.08] md:text-[2.75rem]">
                Start next term with everything in one place
              </h2>
              <p className="mt-4 max-w-md text-lg leading-relaxed text-white/85">
                Getting started takes three steps, and a real person checks every school before it goes live.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/auth/register-school" className="mk-btn mk-btn-onink mk-btn-lg">
                  Set up your school
                </Link>
                <Link href="/contact" className="mk-btn mk-btn-ghost-onink mk-btn-lg">
                  Talk to us
                </Link>
              </div>
            </div>
            <ol className="space-y-0">
              {GETTING_STARTED.map((step, i) => (
                <li key={step.title} className="grid grid-cols-[44px_1fr] gap-4 border-t border-white/20 py-6 first:border-t-0 first:pt-0 lg:first:pt-2">
                  <span className="mk-num grid h-9 w-9 place-items-center rounded-full bg-white text-[0.95rem] font-bold text-mk-blue">{i + 1}</span>
                  <div>
                    <h3 className="text-[1.15rem] font-bold">{step.title}</h3>
                    <p className="mt-1.5 max-w-[34rem] leading-relaxed text-white/80">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
