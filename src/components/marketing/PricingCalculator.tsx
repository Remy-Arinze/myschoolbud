'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { useGetPublicPlansQuery, type SubscriptionPlanDto } from '@/lib/store/api/subscriptionsApi';
import { quoteYearUpfront, YEARLY_UPFRONT_DISCOUNT_PERCENT, TERMS_PER_YEAR } from '@/lib/pricing/termQuote';
import { cn } from '@/lib/utils';

/** Nigeria first; other countries get their own page when they launch. */
const COUNTRY = 'NG';
const MIN_STUDENTS = 10;
const MAX_STUDENTS = 2000;

const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;
const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : 0;
};

/** What each tier is for, in one line each. Kept short: the full list lives in the app. */
const POINTS: Record<string, string[]> = {
  FREE: ['Results, report cards and attendance', 'Fee plans, online payment and receipts', 'Standard fee reminders'],
  CORE: ['No student, teacher or admin limits', 'All of Bursary: Insights, price review, your own reminders', 'Families can pay it through their fees'],
  PRO: ['Everything in Core', 'Schoolbud AI for lesson notes, tests and marking', 'AI credits grow with your student count'],
};

interface PerStudentPlan {
  tier: string;
  name: string;
  price: number;
  minimum: number;
  plan: SubscriptionPlanDto;
}

/** A plan's per-student price in Nigeria, or null if it isn't sold per student here. */
function perStudent(plan: SubscriptionPlanDto): PerStudentPlan | null {
  if (plan.pricingModel !== 'PER_STUDENT_TERM') return null;
  const p = plan.prices?.find((x) => x.country === COUNTRY && x.isActive);
  if (!p || num(p.termPricePerStudent) <= 0) return null;
  return { tier: plan.tierCode, name: plan.name, price: num(p.termPricePerStudent), minimum: num(p.termMinimum), plan };
}

export function PricingCalculator() {
  const { data, isLoading } = useGetPublicPlansQuery();
  const [students, setStudents] = useState(300);
  const [familiesPay, setFamiliesPay] = useState(false);

  const { free, paid } = useMemo(() => {
    const plans = data?.data ?? [];
    return {
      free: plans.find((p) => p.tierCode === 'FREE') ?? null,
      paid: plans.map(perStudent).filter((p): p is PerStudentPlan => !!p).sort((a, b) => a.price - b.price),
    };
  }, [data]);

  const freeCap = free?.maxStudents && free.maxStudents > 0 ? free.maxStudents : 50;
  const fitsFree = students <= freeCap;

  if (isLoading) return <div className="h-[520px] animate-pulse rounded-2xl bg-mk-paper" />;

  return (
    <div className="space-y-8">
      {/* The count */}
      <div className="rounded-2xl border border-mk-rule bg-white p-6 md:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <label htmlFor="students" className="block">
            <span className="block text-sm font-semibold uppercase tracking-[0.12em] text-mk-muted">Students in your school</span>
            <span className="mk-num mt-1 block text-[2.6rem] font-extrabold leading-none text-mk-ink">{students.toLocaleString('en-NG')}</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={20000}
              value={students}
              onChange={(e) => setStudents(Math.max(1, Math.min(20000, Math.floor(Number(e.target.value) || 1))))}
              aria-label="Number of students"
              className="w-28 rounded-xl border border-mk-rule px-3 py-2 text-right text-lg font-semibold text-mk-ink outline-none focus:border-mk-ink"
            />
          </div>
        </div>
        <input
          id="students"
          type="range"
          min={MIN_STUDENTS}
          max={MAX_STUDENTS}
          step={10}
          value={Math.min(MAX_STUDENTS, Math.max(MIN_STUDENTS, students))}
          onChange={(e) => setStudents(Number(e.target.value))}
          className="mt-6 w-full accent-[var(--agora-blue)]"
        />
        <div className="mt-1 flex justify-between text-sm text-mk-muted">
          <span>{MIN_STUDENTS}</span>
          <span>{MAX_STUDENTS.toLocaleString('en-NG')}+</span>
        </div>

        {paid.length > 0 && !fitsFree && (
          <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-xl bg-mk-paper p-4">
            <input type="checkbox" checked={familiesPay} onChange={(e) => setFamiliesPay(e.target.checked)} className="mt-1 h-4 w-4 accent-[var(--agora-blue)]" />
            <span>
              <span className="block font-semibold text-mk-ink">Families cover it</span>
              <span className="block text-mk-body">
                Add Schoolbud to your fees as its own line, at exactly our price per student. What families pay comes off your Schoolbud bill.
              </span>
            </span>
          </label>
        )}
      </div>

      {/* The plans */}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {fitsFree && (
          <PlanCard name={free?.name || 'Free'} points={POINTS.FREE} highlight>
            <p className="mk-num text-[2.2rem] font-extrabold leading-none text-mk-ink">₦0</p>
            <p className="mt-2 text-mk-body">Free for schools with up to {freeCap} students. No card needed.</p>
          </PlanCard>
        )}
        {paid.map((p, i) => (
          <PaidCard key={p.tier} p={p} students={students} familiesPay={familiesPay && !fitsFree} highlight={!fitsFree && i === 0} />
        ))}
      </div>

      <div className="flex flex-col gap-4 rounded-2xl border border-mk-rule bg-white p-6 md:flex-row md:items-center md:justify-between md:p-7">
        <div>
          <h3 className="text-xl font-extrabold text-mk-ink">Enterprise, for school groups</h3>
          <p className="mt-1 max-w-2xl text-mk-body">
            Run several schools? One deal across all of them, priced on your group&apos;s total students, so each one pays less.
          </p>
        </div>
        <Link href="/contact" className="mk-btn mk-btn-quiet shrink-0 justify-center">
          Talk to us
        </Link>
      </div>

      <p className="text-sm text-mk-muted">
        Prices in naira, per student, per term. We count students on a set day each term, so the long holiday is free. Pay the whole
        year upfront and save {YEARLY_UPFRONT_DISCOUNT_PERCENT}%. Above 500 students, each extra student costs less.
      </p>
    </div>
  );
}

function PaidCard({ p, students, familiesPay, highlight }: { p: PerStudentPlan; students: number; familiesPay: boolean; highlight: boolean }) {
  const q = quoteYearUpfront({
    students,
    pricePerStudent: p.price,
    termMinimum: p.minimum,
    bands: p.plan.volumeBands,
    aiCreditsPerStudent: p.plan.aiCreditsPerStudent,
    minAiCredits: p.plan.minAiCredits,
  });
  const term = q.term;
  // The Schoolbud line on each bill: our rate for this school, rounded up to the naira.
  const line = students > 0 ? Math.ceil(term.subtotal / students) : 0;
  const schoolPays = Math.max(0, term.total - line * students);

  return (
    <PlanCard name={p.name} points={POINTS[p.tier] ?? []} highlight={highlight}>
      <p className="text-mk-body">
        <span className="mk-num text-[1.6rem] font-extrabold text-mk-ink">{naira(p.price)}</span> per student, per term
      </p>
      {familiesPay ? (
        <dl className="mt-4 space-y-2 border-t border-mk-rule pt-4">
          <Row label="Each family pays, in their fees" value={`${naira(line)} a term`} />
          <Row label="Your school pays each term" value={naira(schoolPays)} strong />
          {schoolPays > 0 && <p className="text-sm text-mk-muted">The term minimum is {naira(term.termMinimum)}, so the school covers the gap.</p>}
        </dl>
      ) : (
        <dl className="mt-4 space-y-2 border-t border-mk-rule pt-4">
          <Row label="Each term" value={naira(term.total)} strong />
          <Row label={`A full year (${TERMS_PER_YEAR} terms)`} value={naira(q.fullYear)} />
          <Row label="The year, paid upfront" value={naira(q.upfront)} accent />
          {term.minimumApplied && <p className="text-sm text-mk-muted">Includes the term minimum of {naira(term.termMinimum)}.</p>}
          {students > 500 && term.effectivePerStudent < p.price && (
            <p className="text-sm text-mk-muted">Works out at {naira(term.effectivePerStudent)} per student with the volume discount.</p>
          )}
        </dl>
      )}
      {term.aiCredits > 0 && <p className="mt-3 text-sm text-mk-muted">{term.aiCredits.toLocaleString('en-NG')} AI credits each term</p>}
    </PlanCard>
  );
}

function PlanCard({ name, points, highlight, children }: { name: string; points: string[]; highlight?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn('flex flex-col rounded-2xl border bg-white p-6 md:p-7', highlight ? 'border-mk-ink shadow-[0_18px_40px_-24px_rgba(2,23,61,0.45)]' : 'border-mk-rule')}>
      <h3 className="text-xl font-extrabold text-mk-ink">{name}</h3>
      <div className="mt-4">{children}</div>
      <ul className="mt-5 flex-1 space-y-2.5">
        {points.map((t) => (
          <li key={t} className="flex items-start gap-2 text-mk-body">
            <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {t}
          </li>
        ))}
      </ul>
      <Link href="/auth/register-school" className={cn('mk-btn mt-6 justify-center', highlight ? 'mk-btn-primary' : 'mk-btn-quiet')}>
        Get started
      </Link>
    </div>
  );
}

function Row({ label, value, strong, accent }: { label: string; value: string; strong?: boolean; accent?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-mk-body">{label}</dt>
      <dd className={cn('mk-num tabular-nums', strong ? 'text-lg font-extrabold text-mk-ink' : 'font-semibold text-mk-ink', accent && 'text-emerald-700')}>{value}</dd>
    </div>
  );
}
