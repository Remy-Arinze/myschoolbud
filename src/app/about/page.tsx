import Link from 'next/link';
import { MarketingShell } from '@/components/marketing/MarketingShell';

const BELIEFS = [
  {
    title: 'Records belong to the school and the student',
    body: 'We look after the data; we don’t own it. Schools decide who sees what, and when a student moves on, their history goes with them.',
  },
  {
    title: 'Fewer clicks, not more screens',
    body: 'A bursar billing 600 students or a teacher entering 40 scores shouldn’t need training. We start from sensible defaults and cut every step we can.',
  },
  {
    title: 'Built for how Nigerian schools really work',
    body: 'Sessions and terms, JSS and SS, the NERDC curriculum, and school fees paid by bank transfer the night before resumption.',
  },
  {
    title: 'Honest about what software can do',
    body: 'Lois is useful, and it can be wrong. We say so in the product, and we keep a person in charge of anything that matters.',
  },
];

export default function AboutPage() {
  return (
    <MarketingShell>
      <section aria-labelledby="about-title" className="mk-wrap pb-16 pt-16 md:pt-24">
        <h1 id="about-title" className="max-w-4xl text-[2.6rem] font-extrabold leading-[1.04] tracking-[-0.035em] text-mk-ink md:text-[3.6rem]">
          We’re building the school office Nigerian schools deserve
        </h1>
        <div className="mt-10 grid gap-8 text-[1.15rem] leading-relaxed text-mk-body md:grid-cols-2 md:gap-14">
          <p>
            In a lot of schools, results are still added up by hand at the end of every term. Fee records live in one bursar’s notebook,
            timetables are redrawn on paper each session, and when a student changes school their history leaves in an envelope.
          </p>
          <p>
            Schoolbud puts the whole school in one place: results, fees, timetables, admissions and teaching, all working from the same
            records. We build it in Lagos, for primary and secondary schools across Nigeria.
          </p>
        </div>
      </section>

      <section aria-labelledby="beliefs-title" className="border-t border-mk-rule bg-mk-paper py-20 md:py-28">
        <div className="mk-wrap grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <h2 id="beliefs-title" className="text-[2rem] font-extrabold leading-[1.08] text-mk-ink md:text-[2.5rem]">
            What we hold ourselves to
          </h2>
          <dl>
            {BELIEFS.map((b) => (
              <div key={b.title} className="border-t border-mk-rule py-6 last:border-b">
                <dt className="text-[1.15rem] font-bold text-mk-ink">{b.title}</dt>
                <dd className="mt-2 max-w-[38rem] leading-relaxed text-mk-body">{b.body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-labelledby="about-cta" className="mk-wrap py-20 md:py-28">
        <h2 id="about-cta" className="max-w-2xl text-[2rem] font-extrabold leading-[1.08] text-mk-ink md:text-[2.5rem]">
          See whether Schoolbud fits your school
        </h2>
        <p className="mt-4 max-w-xl text-lg leading-relaxed text-mk-body">
          Take the tour, or set up your school and we’ll be in touch before it goes live.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/auth/register-school" className="mk-btn mk-btn-primary mk-btn-lg">Set up your school</Link>
          <Link href="/#tour" className="mk-btn mk-btn-quiet mk-btn-lg">Take the product tour</Link>
        </div>
      </section>
    </MarketingShell>
  );
}
