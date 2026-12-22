'use client';

import { useState } from 'react';
import { Building2, CalendarClock, Check, CreditCard, Receipt, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { cn } from '@/lib/utils';
import {
  PlanEstimateDto,
  SECTION_LABEL,
  SectionCountDto,
  TIER_LABEL,
  TermBillDto,
  TermBillingOverviewDto,
  useChooseTermPlanMutation,
  usePayTermBillMutation,
} from '@/lib/store/api/termBillingApi';

const money = (n: number, currency = 'NGN') =>
  new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);

function dateLabel(raw: string | null | undefined) {
  if (!raw) return '';
  const d = new Date(raw);
  const soon = Math.abs(d.getTime() - Date.now()) < 2 * 86_400_000;
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', ...(soon ? { hour: '2-digit', minute: '2-digit' } : {}) });
}

function sectionsLine(sections: SectionCountDto[]) {
  const named = sections.filter((s) => s.schoolType);
  if (named.length < 2) return null;
  return named.map((s) => `${SECTION_LABEL[s.schoolType!]} ${s.students}`).join(' · ');
}

/** How the count date sits against the term start, in words. */
function countGap(start: string, countDay: string) {
  const days = Math.round((new Date(countDay).getTime() - new Date(start).getTime()) / 86_400_000);
  if (days >= 7) {
    const weeks = Math.round(days / 7);
    return `${weeks === 3 ? 'three' : weeks} week${weeks === 1 ? '' : 's'} after it starts, so new and leaving students have settled`;
  }
  return days > 0 ? `${days} day${days === 1 ? '' : 's'} after it starts` : 'the day it starts';
}

function errorText(e: unknown, fallback: string) {
  return (e as { data?: { message?: string } })?.data?.message || fallback;
}

const small = { fontSize: 'var(--text-small)' } as const;
const body = { fontSize: 'var(--text-body)' } as const;

/** Per-student, per-term billing on the school's Plan & billing page. */
export function TermBillingPanel({ overview }: { overview: TermBillingOverviewDto }) {
  const onTerm = overview.billingModel === 'PER_STUDENT_TERM' && overview.tier !== 'FREE';
  return (
    <div className="space-y-8">
      {overview.openBills.map((b) => (
        <OpenBill key={b.id} bill={b} hasCard={!!overview.card} />
      ))}
      {overview.lineCredit > 0 && (
        <p className="rounded-2xl bg-emerald-50 px-5 py-3 text-emerald-900 dark:bg-emerald-900/20 dark:text-emerald-200" style={small}>
          Families have paid {money(overview.lineCredit)} for Schoolbud through your fees. It comes off your next Schoolbud bill.
        </p>
      )}
      <PlanChoice overview={overview} onTerm={onTerm} />
      {overview.bills.length > 0 && <PastBills bills={overview.bills} showNotes={false} />}
    </div>
  );
}

// ── Open bill ────────────────────────────────────────────────────────────────

function OpenBill({ bill, hasCard }: { bill: TermBillDto; hasCard: boolean }) {
  const [pay, { isLoading }] = usePayTermBillMutation();
  const [choice, setChoice] = useState<'TERM' | 'YEAR'>('TERM');
  const [autoRenew, setAutoRenew] = useState(true);
  const year = bill.yearOption;
  const amount = choice === 'YEAR' && year ? year.amountDue : bill.amountDue;
  const overdue = new Date(bill.dueDate).getTime() < Date.now();
  const b = bill.breakdown;

  const start = async () => {
    try {
      const res = await pay({
        id: bill.id,
        wholeYear: choice === 'YEAR',
        autoRenew,
        callbackUrl: `${window.location.origin}/payment/callback`,
      }).unwrap();
      window.location.href = res.data.authorizationUrl;
    } catch (e) {
      toast.error(errorText(e, 'Could not start the payment'));
    }
  };

  const heading = bill.startsTermBilling
    ? `Start ${TIER_LABEL[bill.tier]}`
    : bill.kind === 'UPGRADE'
      ? `Move up to ${TIER_LABEL[bill.tier]}`
      : 'Your term bill';

  return (
    <section className="overflow-hidden rounded-3xl border border-light-border bg-light-card dark:border-dark-border dark:bg-dark-surface">
      <div className="flex flex-col gap-6 p-6 md:flex-row md:items-start md:justify-between md:p-8">
        <div className="space-y-1">
          <p className="flex items-center gap-2 font-semibold uppercase tracking-widest text-light-text-muted dark:text-dark-text-muted" style={small}>
            <Receipt className="h-4 w-4" /> {heading}
          </p>
          <h3 className="font-bold text-light-text-primary dark:text-dark-text-primary" style={{ fontSize: 'var(--text-card-title)' }}>
            {bill.label}
          </h3>
          <p className={cn('font-medium', overdue ? 'text-red-600 dark:text-red-400' : 'text-light-text-secondary dark:text-dark-text-secondary')} style={small}>
            {bill.startsTermBilling
              ? `${TIER_LABEL[bill.tier]} starts as soon as this is paid.`
              : overdue
                ? `Was due ${dateLabel(bill.dueDate)}. Pay now to avoid a pause.`
                : `Due ${dateLabel(bill.dueDate)}${hasCard ? '. We will charge your saved card that day if it is still open.' : ''}`}
          </p>
        </div>
        <div className="text-left md:text-right">
          <p className="tabular-money font-black text-light-text-primary dark:text-dark-text-primary" style={{ fontSize: 'var(--text-page-title)' }}>
            {money(amount, bill.currency)}
          </p>
          {choice === 'YEAR' && year && (
            <p className="font-medium text-emerald-700 dark:text-emerald-400" style={small}>
              {year.terms} {bill.breakdown.multiplier > 1 ? 'semesters' : 'terms'}, you save {money(year.discount, bill.currency)}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-6 border-t border-light-border p-6 dark:border-dark-border md:grid-cols-[1fr_320px] md:p-8">
        <dl className="space-y-2.5" style={body}>
          <Row label="Students counted" value={String(bill.students)} hint={sectionsLine(bill.sectionCounts) ?? undefined} />
          {bill.kind === 'UPGRADE' ? (
            <Row label={`Difference, ${TIER_LABEL[b.from ?? 'CORE']} to ${TIER_LABEL[bill.tier]}`} value={money(bill.subtotal, bill.currency)} hint={b.fraction < 1 ? `for the ${Math.round(b.fraction * 100)}% of the term still to come` : undefined} />
          ) : (
            <>
              {!(b.covered && !b.trueUp) && b.bands.map((band) => (
                <Row
                  key={band.from}
                  label={`${band.students} × ${money(band.pricePerStudent, bill.currency)}`}
                  value={money(band.amount, bill.currency)}
                  hint={band.discountPercent ? `students ${band.from.toLocaleString()}–${band.to.toLocaleString()}, ${band.discountPercent}% off` : undefined}
                />
              ))}
              {!b.covered && b.minimumApplied && b.termMinimum != null && <Row label="Term minimum" value={money(b.termMinimum, bill.currency)} hint="the smallest bill for a term" />}
              {b.multiplier > 1 && <Row label="Semester" value={`× ${b.multiplier}`} hint="a semester is priced at 1.5 terms" />}
              {b.fraction < 1 && <Row label="Part of the term" value={`${Math.round(b.fraction * 100)}%`} hint="only what is left of this term" />}
              {b.trueUp && <Row label="Extra students since your year payment" value={money(bill.subtotal, bill.currency)} />}
            </>
          )}
          {bill.discount > 0 && (
            <Row label={b.cap != null ? 'Capped at your old plan price' : b.trueUp ? 'Year rate, 15% off' : 'Discount'} value={`− ${money(bill.discount, bill.currency)}`} />
          )}
          {b.covered && !b.trueUp && <Row label="Your plan" value="Covered" hint="by your whole-year payment" />}
          {b.bud?.collected && (
            <Row
              label={`Bud AI plan lines paid to you: ${b.bud.collected.lines}`}
              value={money(b.bud.collected.amount, bill.currency)}
              hint="paid by bank or cash, so they reached you, not Schoolbud"
            />
          )}
          {bill.credit > 0 && <Row label="Paid by families through your fees" value={`− ${money(bill.credit, bill.currency)}`} />}
          {bill.aiCredits > 0 && <Row label="Schoolbud AI credits this term" value={bill.aiCredits.toLocaleString()} />}
        </dl>

        <div className="space-y-4 rounded-2xl bg-light-bg p-5 dark:bg-dark-bg">
          {year && (
            <Segmented<'TERM' | 'YEAR'>
              value={choice}
              onChange={setChoice}
              size="sm"
              aria-label="What to pay"
              options={[
                { value: 'TERM', label: 'This term' },
                { value: 'YEAR', label: `Rest of the year, −15%` },
              ]}
            />
          )}
          <label className="flex cursor-pointer items-start gap-2.5 text-light-text-secondary dark:text-dark-text-secondary" style={small}>
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--agora-blue)]" checked={autoRenew} onChange={(e) => setAutoRenew(e.target.checked)} />
            <span>Save my card and pay future term bills on their due date. You can turn this off any time.</span>
          </label>
          <Button variant="primary" className="w-full" onClick={start} isLoading={isLoading}>
            <CreditCard className="mr-2 h-4 w-4" /> Pay {money(amount, bill.currency)}
          </Button>
          <p className="text-light-text-muted dark:text-dark-text-muted" style={{ fontSize: 'var(--text-tiny)' }}>
            Card, bank transfer or USSD through Paystack. A receipt is emailed when it clears.
          </p>
        </div>
      </div>
    </section>
  );
}

function Row({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-dashed border-light-border/70 pb-2 last:border-0 dark:border-dark-border/70">
      <dt className="text-light-text-secondary dark:text-dark-text-secondary">
        {label}
        {hint && <span className="block text-light-text-muted dark:text-dark-text-muted" style={{ fontSize: 'var(--text-tiny)' }}>{hint}</span>}
      </dt>
      <dd className="tabular-money shrink-0 font-semibold text-light-text-primary dark:text-dark-text-primary">{value}</dd>
    </div>
  );
}

// ── Plan choice ──────────────────────────────────────────────────────────────

const PLAN_COPY: Record<'CORE' | 'PRO', { blurb: string; points: string[] }> = {
  CORE: {
    blurb: 'Run the whole school, fees included.',
    points: ['Every school tool: results, attendance, timetable, fees', 'No limit on students, teachers or admins', 'Your own web address'],
  },
  PRO: {
    blurb: 'Everything in Core, plus Lois, Schoolbud AI.',
    points: ['Everything in Core', 'Lois for lesson notes, questions and marking', 'AI credits for every student, each term'],
  },
};

function PlanChoice({ overview, onTerm }: { overview: TermBillingOverviewDto; onTerm: boolean }) {
  const [choose, { isLoading }] = useChooseTermPlanMutation();
  const [busy, setBusy] = useState<string | null>(null);
  const tiers = (['CORE', 'PRO'] as const).filter((t) => overview.estimates[t]);
  const hasOpenStart = overview.openBills.some((b) => b.startsTermBilling);

  const pick = async (tier: 'CORE' | 'PRO') => {
    setBusy(tier);
    try {
      const res = await choose({ tier }).unwrap();
      const r = res.data;
      if (r.action === 'PAY') toast.success('Your bill is ready above.');
      else if (r.action === 'MOVES') toast.success(`You move to ${TIER_LABEL[r.tier]} on term billing on ${dateLabel(r.on)}.`);
      else if (r.action === 'SCHEDULED') toast.success(`You move to ${TIER_LABEL[tier]} when next term's bill is counted.`);
      else if (r.action === 'SWITCHED') toast.success(`You're on ${TIER_LABEL[tier]} now.`);
      else toast.success(`You stay on ${TIER_LABEL[tier]}.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      toast.error(errorText(e, 'Could not change the plan'));
    } finally {
      setBusy(null);
    }
  };

  const sections = sectionsLine(overview.sections);
  const move = overview.move;
  // The cap only matters when it is below what the plan would cost
  const moveEstimate = move ? overview.estimates[move.tier as 'CORE' | 'PRO']?.perTerm ?? null : null;
  const showCap = !!move && move.cap != null && (moveEstimate == null || move.cap < moveEstimate);

  return (
    <section className="space-y-5">
      {move && (
        <div className="rounded-3xl border border-blue-200 bg-blue-50/60 p-6 dark:border-blue-900/50 dark:bg-blue-950/20 md:p-8">
          <h3 className="font-bold text-light-text-primary dark:text-dark-text-primary" style={body}>
            Schoolbud is now billed per student, each term
          </h3>
          <p className="mt-1 text-light-text-secondary dark:text-dark-text-secondary" style={small}>
            Your {TIER_LABEL[overview.tier]} plan is paid until {dateLabel(move.on)} and carries on as it is. After that you get one bill per
            term on {TIER_LABEL[move.tier]}
            {showCap ? `, and the first one is no more than ${money(move.cap!)}, what you pay now for a term` : ''}
            {moveEstimate != null && !showCap ? `, about ${money(moveEstimate)} a term for your students today` : ''}. Nothing to do now; you can
            pick the plan you move to below.
          </p>
        </div>
      )}
      <div className="flex flex-col gap-3 rounded-3xl border border-light-border bg-light-card p-6 dark:border-dark-border dark:bg-dark-surface md:flex-row md:items-center md:justify-between md:p-8">
        <div className="flex items-start gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
            <CalendarClock className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-bold text-light-text-primary dark:text-dark-text-primary" style={body}>
              {overview.nextCount
                ? `We count your students on ${dateLabel(overview.nextCount.countDay)}`
                : overview.hasSchoolYear
                  ? 'No term left to count this school year'
                  : 'Set up your school year to be billed by term'}
            </h3>
            <p className="text-light-text-secondary dark:text-dark-text-secondary" style={small}>
              {overview.nextCount
                ? `For ${overview.nextCount.label}, ${countGap(overview.nextCount.start, overview.nextCount.countDay)}. You pay for the students on that day, never for the holidays.`
                : overview.hasSchoolYear
                  ? 'Start next school year in School year settings and we will count it three weeks in.'
                  : 'Without a school year, a plan runs 120 days at a time at one term’s price.'}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2 rounded-2xl bg-light-bg px-4 py-3 dark:bg-dark-bg">
          <Users className="h-4 w-4 text-light-text-muted" />
          <span className="tabular-money font-bold text-light-text-primary dark:text-dark-text-primary" style={body}>{overview.students}</span>
          <span className="text-light-text-secondary dark:text-dark-text-secondary" style={small}>
            students today{sections ? ` (${sections})` : ''}
          </span>
        </div>
      </div>

      {tiers.length > 0 && (
        <div className="grid gap-5 md:grid-cols-2">
          {tiers.map((t) => {
            const est = overview.estimates[t] as PlanEstimateDto;
            const monthlyOnly = est.pricingModel !== 'PER_STUDENT_TERM';
            const current = onTerm && overview.tier === t;
            const pendingHere = overview.pendingTier === t;
            const pendingAway = current && !!overview.pendingTier && overview.pendingTier !== t;
            const isUp = onTerm && !current && t === 'PRO' && overview.tier === 'CORE';
            const movesHere = !!move && move.tier === t;
            let label = `Choose ${TIER_LABEL[t]}`;
            if (monthlyOnly) label = onTerm ? 'Coming soon' : 'Sold monthly below';
            else if (move) label = movesHere ? `Your plan from ${dateLabel(move.on)}` : `Move to ${TIER_LABEL[t]} instead`;
            else if (current) label = pendingAway ? `Stay on ${TIER_LABEL[t]}` : 'Your plan';
            else if (pendingHere) label = `Moving to ${TIER_LABEL[t]} next term`;
            else if (onTerm) label = isUp ? `Move up to ${TIER_LABEL[t]}` : `Move to ${TIER_LABEL[t]} next term`;
            const disabled = monthlyOnly || (move ? movesHere : (current && !pendingAway) || pendingHere || (hasOpenStart && !onTerm && !current));
            return (
              <div
                key={t}
                className={cn(
                  'flex flex-col rounded-3xl border bg-light-card p-6 dark:bg-dark-surface md:p-8',
                  current || movesHere ? 'border-blue-500 shadow-md' : 'border-light-border dark:border-dark-border',
                )}
              >
                <div className="flex items-center justify-between">
                  <h3 className={cn('font-black', t === 'PRO' ? 'text-blue-600 dark:text-blue-400' : 'text-teal-700 dark:text-teal-400')} style={{ fontSize: 'var(--text-card-title)' }}>
                    {TIER_LABEL[t]}
                  </h3>
                  {current && <span className="rounded-full bg-blue-50 px-2.5 py-1 font-semibold text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" style={{ fontSize: 'var(--text-tiny)' }}>Current</span>}
                </div>
                <p className="mt-1 text-light-text-secondary dark:text-dark-text-secondary" style={small}>{PLAN_COPY[t].blurb}</p>
                <p className="mt-4 text-light-text-primary dark:text-dark-text-primary" style={body}>
                  <span className="tabular-money font-black" style={{ fontSize: 'var(--text-section-title)' }}>{money(est.pricePerStudent, est.currency)}</span>{' '}
                  per student, each {overview.nextCount?.isSemester ? 'semester' : 'term'}
                </p>
                {monthlyOnly && (
                  <p className="mt-1 text-light-text-secondary dark:text-dark-text-secondary" style={small}>
                    {onTerm ? 'Not yet offered per term. We will tell you when it is.' : 'Still sold monthly for now; see the monthly plans below.'}
                  </p>
                )}
                <ul className="mt-5 flex-1 space-y-2">
                  {PLAN_COPY[t].points.map((p) => (
                    <li key={p} className="flex items-start gap-2 text-light-text-secondary dark:text-dark-text-secondary" style={small}>
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {p}
                    </li>
                  ))}
                </ul>
                <Button
                  className="mt-6 w-full"
                  variant={current ? 'outline' : 'primary'}
                  disabled={disabled}
                  isLoading={isLoading && busy === t}
                  onClick={() => pick(t)}
                >
                  {label}
                </Button>
              </div>
            );
          })}
        </div>
      )}
      <div className="flex flex-col gap-4 rounded-3xl border border-light-border bg-light-card p-6 dark:border-dark-border dark:bg-dark-surface md:flex-row md:items-center md:justify-between md:p-8">
        <div className="flex items-start gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
            <Building2 className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-bold text-light-text-primary dark:text-dark-text-primary" style={body}>Enterprise, for school groups</h3>
            <p className="text-light-text-secondary dark:text-dark-text-secondary" style={small}>
              Run several schools? One deal across all of them, with a lower price per student as your group grows.
            </p>
          </div>
        </div>
        <a
          href="mailto:sales@myschoolbud.com?subject=Enterprise%20for%20our%20school%20group"
          className="shrink-0 rounded-xl border border-light-border px-5 py-2.5 text-center font-semibold text-light-text-primary hover:bg-light-bg dark:border-dark-border dark:text-dark-text-primary dark:hover:bg-dark-bg"
          style={small}
        >
          Talk to us
        </a>
      </div>
      {overview.pendingTier && !move && (
        <p className="text-center text-light-text-secondary dark:text-dark-text-secondary" style={small}>
          You keep {TIER_LABEL[overview.tier]} until next term&apos;s count, then move to {TIER_LABEL[overview.pendingTier]}.
        </p>
      )}
    </section>
  );
}

// ── Past bills ───────────────────────────────────────────────────────────────

const STATUS: Record<string, { label: string; cls: string }> = {
  PAID: { label: 'Paid', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
  FEES: { label: 'Covered by fees', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
  COVERED: { label: 'Covered by year', cls: 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
  WAIVED: { label: 'Waived', cls: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300' },
  OPEN: { label: 'Open', cls: 'bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300' },
  VOID: { label: 'Cancelled', cls: 'bg-gray-100 text-gray-500' },
};

export function PastBills({ bills, title = 'Past bills', showNotes = true }: { bills: TermBillDto[]; title?: string; showNotes?: boolean }) {
  return (
    <section className="overflow-hidden rounded-3xl border border-light-border bg-light-card dark:border-dark-border dark:bg-dark-surface">
      <h3 className="px-6 pt-6 font-bold text-light-text-primary dark:text-dark-text-primary md:px-8" style={body}>{title}</h3>
      <div className="overflow-x-auto">
        <table className="mt-3 w-full text-left" style={small}>
          <thead className="text-light-text-muted dark:text-dark-text-muted">
            <tr className="border-b border-light-border dark:border-dark-border">
              <th className="px-6 py-2 font-medium md:px-8">Bill</th>
              <th className="px-3 py-2 font-medium">Plan</th>
              <th className="px-3 py-2 text-right font-medium">Students</th>
              <th className="px-3 py-2 text-right font-medium">Amount</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-6 py-2 font-medium md:px-8">Settled</th>
            </tr>
          </thead>
          <tbody>
            {bills.map((b) => (
              <tr key={b.id} className="border-b border-light-border/60 last:border-0 dark:border-dark-border/60">
                <td className="px-6 py-3 font-medium text-light-text-primary dark:text-dark-text-primary md:px-8">
                  {b.label}
                  {b.coversTerms > 1 && <span className="block text-light-text-muted" style={{ fontSize: 'var(--text-tiny)' }}>paid the year ({b.coversTerms} terms)</span>}
                  {showNotes && b.note && <span className="block text-light-text-muted" style={{ fontSize: 'var(--text-tiny)' }}>{b.note}</span>}
                </td>
                <td className="px-3 py-3">{TIER_LABEL[b.tier]}</td>
                <td className="tabular-money px-3 py-3 text-right">{b.students}</td>
                <td className={cn('tabular-money px-3 py-3 text-right font-semibold', (b.status === 'WAIVED' || b.status === 'VOID') && 'text-light-text-muted line-through')}>
                  {money(b.status === 'PAID' ? (b.amountPaid ?? b.amountDue) : b.amountDue, b.currency)}
                  {b.credit > 0 && (
                    <span className="block font-normal text-light-text-muted" style={{ fontSize: 'var(--text-tiny)' }}>
                      + {money(b.credit, b.currency)} from families
                    </span>
                  )}
                </td>
                <td className="px-3 py-3">
                  {(() => {
                    const st = b.status === 'PAID' && b.paidVia === 'FEES' ? STATUS.FEES : STATUS[b.status];
                    return (
                      <span className={cn('rounded-full px-2 py-0.5 font-semibold', st?.cls)} style={{ fontSize: 'var(--text-tiny)' }}>
                        {st?.label ?? b.status}
                      </span>
                    );
                  })()}
                </td>
                <td className="px-6 py-3 text-light-text-secondary md:px-8">{b.paidAt ? dateLabel(b.paidAt) : `due ${dateLabel(b.dueDate)}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
