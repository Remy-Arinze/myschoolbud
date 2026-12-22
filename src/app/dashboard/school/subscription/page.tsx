'use client';

import { HelpVideoButton } from '@/components/ui/HelpVideoButton';
import { useSubscription, SubscriptionTier } from '@/hooks/useSubscription';
import { useToolAccess } from '@/hooks/useToolAccess';
import { PricingTable } from '@/components/subscriptions/PricingTable';
import { FadeInUp } from '@/components/ui/FadeInUp';
import { Zap, ShieldCheck, ChevronDown, Coins } from 'lucide-react';

import { useCurrentAdminPermissions } from '@/hooks/usePermissions';
import { AiUsageHistory } from '@/components/subscriptions/AiUsageHistory';
import { AutoRenewPanel } from '@/components/subscriptions/AutoRenewPanel';
import { cn } from '@/lib/utils';
import { TermBillingPanel } from '@/components/subscriptions/TermBillingPanel';
import { useGetTermBillingOverviewQuery } from '@/lib/store/api/termBillingApi';

function formatSeatUse(used: number | undefined, max: number | undefined) {
  const current = used ?? 0;
  if (max == null) return current.toLocaleString();
  if (max === -1) return `${current.toLocaleString()} / Unlimited`;
  return `${current.toLocaleString()} / ${max.toLocaleString()}`;
}

/** A date people can act on: with the time when it's close (short test periods, the last day). */
function whenLabel(raw: string | null | undefined) {
  if (!raw) return '';
  const d = new Date(raw);
  const soon = Math.abs(d.getTime() - Date.now()) < 2 * 86_400_000;
  return d.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(soon ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

function isAtSeatCap(used: number | undefined, max: number | undefined) {
  if (max == null || max === -1) return false;
  return (used ?? 0) >= max;
}

const TERM_FAQ = [
  {
    q: 'How does paying per student each term work?',
    a: 'A few weeks into each term we count the students with an active place in your school and send one bill for the term. Primary and secondary share one bill. A tertiary semester is billed on its own, at one and a half terms. You never pay for the holidays.',
  },
  {
    q: 'When is the bill due, and how do we pay?',
    a: 'Two weeks after the count. Pay by card, bank transfer or USSD through Paystack. If you save a card, we charge it on the due date and email you three days before. A receipt is emailed once it clears.',
  },
  {
    q: 'What about students who join or leave during the term?',
    a: 'Students who join after the count are free until next term. Students who leave stop counting from the next term’s count.',
  },
  {
    q: 'Can we pay for the whole year?',
    a: 'Yes. When a term bill is open you can pay for the rest of the school year and save 15%. If your school grows by more than 10% during the year, we bill only the extra students, at the same discount.',
  },
  {
    q: 'What if we move between Core and Pro?',
    a: 'Moving up starts straight away: you pay the difference for what is left of the term. Moving down starts at the next term’s count, so you keep what you paid for until then.',
  },
  {
    q: 'How do Schoolbud AI credits work?',
    a: 'Pro comes with AI credits for every student, each term, for lesson notes, questions and marking. Unused credits carry over. If you run out early, get in touch and we will top you up.',
  },
  {
    q: 'What happens if a bill is not paid?',
    a: 'Everything keeps working for a short grace time after the due date. After that the dashboard pauses until the bill is paid or you move to the Free plan. Nothing is ever deleted.',
  },
  {
    q: 'Can we move to the Free plan?',
    a: 'Yes. Free keeps all your records. If you have more students than Free allows, you choose who stays active and the rest wait until you choose a paid plan again.',
  },
];

const FLAT_FAQ = [
  {
    q: 'What happens when I upgrade?',
    a: 'Your new plan starts straight away, with its seats and AI credits. The time left on your old plan comes off the price, and your unused credits carry over.',
  },
  {
    q: 'How do AI credits work?',
    a: 'Every time a teacher generates a lesson plan or quiz, or marks an essay, Schoolbud AI credits are used. Bigger plans come with more credits.',
  },
  {
    q: 'What if we run out of credits before the period ends?',
    a: 'Credits refill when you renew, and unused credits carry over. If you run out early, get in touch and we will top you up.',
  },
  {
    q: 'How does auto-renew work?',
    a: 'When you pay by card with "Renew automatically" ticked, we keep a secure token from Paystack (never your card number) and charge it when your plan ends. We email you a few days before each charge and send a receipt after. Turn it off or remove the card any time on this page.',
  },
  {
    q: 'What happens when our plan ends?',
    a: 'Everything keeps working for a short grace time. After that the dashboard pauses until you renew or move to the Free plan. Nothing is deleted either way.',
  },
  {
    q: 'Can we move to a smaller plan?',
    a: 'Yes, when your current paid period ends. Until then you keep everything you paid for. Moving to Free keeps all your records; if you have more students than Free allows, you choose who stays active and the rest wait until you upgrade again.',
  },
];

export default function SubscriptionPage() {
  const { isPrincipal, isLoading: isLoadingAuth } = useCurrentAdminPermissions();
  const { subscription, summary, isLoading: isLoadingSub } = useSubscription();
  const { aiCredits, accessibleTools } = useToolAccess();
  const { data: termRes } = useGetTermBillingOverviewQuery(undefined, { skip: !isPrincipal });
  const term = termRes?.data;
  const onTerm = term?.billingModel === 'PER_STUDENT_TERM' && term.tier !== 'FREE';
  // Term billing is offered once a plan has a per-student price for the school's country
  const termOffered = !!term && (['CORE', 'PRO'] as const).some((t) => term.estimates[t]?.pricingModel === 'PER_STUDENT_TERM');
  // Once every self-serve plan is sold per term the monthly table has nothing left to sell
  const allTerm = !!term && (['CORE', 'PRO'] as const).every((t) => term.estimates[t]?.pricingModel === 'PER_STUDENT_TERM');
  const openBill = term?.openBills.find((b) => !b.startsTermBilling);

  const isLoading = isLoadingAuth || isLoadingSub;

  if (isLoading) {
    return (
      <div className="p-8 max-w-7xl mx-auto space-y-8 animate-pulse">
        <div className="h-12 w-64 bg-light-card dark:bg-dark-surface rounded-lg"></div>
        <div className="h-[250px] w-full bg-light-card dark:bg-dark-surface rounded-3xl"></div>
        <div className="h-[600px] w-full bg-light-card dark:bg-dark-surface rounded-3xl"></div>
      </div>
    );
  }

  // Final check: Only Principals (Owners, Heads) can access this page
  if (!isPrincipal) {
    return (
      <div className="p-8 max-w-7xl mx-auto text-center py-20">
        <div className="bg-light-card dark:bg-dark-surface rounded-3xl border border-light-border dark:border-dark-border p-12">
          <ShieldCheck className="w-16 h-16 text-light-text-muted dark:text-dark-text-muted mx-auto mb-6 opacity-20" />
          <h1 className="text-2xl font-bold text-light-text-primary dark:text-dark-text-primary mb-4">
            Access Restricted
          </h1>
          <p className="text-light-text-secondary dark:text-dark-text-secondary max-w-md mx-auto">
            Only designated school leaders (School Owner, Principal, or Head Teacher) are authorized to access billing and subscription management.
          </p>
        </div>
      </div>
    );
  }

  const tier = summary?.tier || SubscriptionTier.FREE;

  const tierInfo: Record<string, { name: string; color: string; bgClass: string }> = {
    [SubscriptionTier.FREE]: {
      name: 'Free Plan',
      color: 'text-light-text-primary dark:text-dark-text-primary',
      bgClass: 'bg-gray-50 dark:bg-gray-900/40',
    },
    [SubscriptionTier.CORE]: {
      name: 'Core',
      color: 'text-teal-700 dark:text-teal-400',
      bgClass: 'bg-teal-50 dark:bg-teal-900/20',
    },
    [SubscriptionTier.PRO]: {
      name: 'Pro',
      color: 'text-blue-600 dark:text-blue-400',
      bgClass: 'bg-blue-50 dark:bg-blue-900/20',
    },
    [SubscriptionTier.PRO_PLUS]: {
      name: 'Enterprise',
      color: 'text-amber-600 dark:text-amber-400',
      bgClass: 'bg-amber-50 dark:bg-amber-900/20',
    },
    [SubscriptionTier.CUSTOM]: {
      name: 'Custom',
      color: 'text-purple-600 dark:text-purple-400',
      bgClass: 'bg-purple-50 dark:bg-purple-900/20',
    },
  };

  const currentTierInfo = tierInfo[tier] ?? tierInfo[SubscriptionTier.FREE];

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-8">
      {/* Header: one compact band — title and status on the left, the plan and its seats on the right */}
      <FadeInUp from={{ opacity: 0, y: 12 }} to={{ opacity: 1, y: 0 }} duration={0.4}>
        {(() => {
          const phase = summary?.billing?.phase;
          const isExpired = phase === 'ADMIN_ACTION_REQUIRED';
          const isGrace = phase === 'GRACE_PERIOD';
          const ended = !!subscription?.endDate && new Date(subscription.endDate).getTime() < Date.now();
          const seats = [
            { label: 'Students', used: summary?.usage?.students, max: summary?.limits.maxStudents },
            { label: 'Teachers', used: summary?.usage?.teachers, max: summary?.limits.maxTeachers },
            { label: 'Admins', used: summary?.usage?.admins, max: summary?.limits.maxAdmins },
          ];
          return (
            <section className="rounded-2xl border border-light-border bg-light-card p-5 dark:border-dark-border dark:bg-dark-surface md:p-6">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-extrabold tracking-tight text-light-text-primary dark:text-dark-text-primary" style={{ fontSize: 'var(--text-page-title)' }}>
                      Plan & billing
                    </h1>
                    <HelpVideoButton tutorial="subscription" />
                    <span className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1',
                      isExpired
                        ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/30 dark:text-red-400'
                        : isGrace
                          ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300'
                          : 'border-light-border bg-light-bg text-light-text-secondary dark:border-dark-border dark:bg-dark-bg dark:text-dark-text-secondary',
                    )} style={{ fontSize: 'var(--text-tiny)' }}>
                      <span className={cn('h-1.5 w-1.5 rounded-full', isExpired ? 'bg-red-500' : isGrace ? 'bg-amber-500' : 'bg-emerald-500')} />
                      {isExpired ? (onTerm ? 'Bill unpaid' : 'Plan ended') : isGrace ? 'Grace time running' : tier === SubscriptionTier.FREE ? 'Free plan' : 'Active'}
                    </span>
                  </div>
                  <p className="max-w-xl text-light-text-secondary dark:text-dark-text-secondary" style={{ fontSize: 'var(--text-small)' }}>
                    {isExpired
                      ? onTerm
                        ? 'Your term bill is unpaid and the dashboard is paused. Pay it below to carry on, or move to the Free plan.'
                        : 'Your paid plan has ended and the dashboard is paused. Renew to carry on, or move to the Free plan.'
                      : isGrace
                        ? `${onTerm ? 'Your term bill is past its due date' : 'Your paid plan has ended'}. Everything keeps working until ${whenLabel(summary?.billing?.graceEndsAt)}; pay before then to avoid a pause.`
                        : onTerm
                          ? 'You pay per student, each term, for the students on count day.'
                          : 'Your plan, its seats, and how your school uses Schoolbud AI.'}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col gap-3 lg:items-end">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 lg:justify-end">
                    <span className={cn('font-black', currentTierInfo.color)} style={{ fontSize: 'var(--text-card-title)' }}>
                      {currentTierInfo.name}
                    </span>
                    {subscription?.endDate && tier !== SubscriptionTier.FREE && (
                      <span className="text-light-text-secondary dark:text-dark-text-secondary" style={{ fontSize: 'var(--text-small)' }}>
                        {ended ? (
                          <span className="font-semibold text-red-600 dark:text-red-400">Ended {whenLabel(subscription.endDate)}</span>
                        ) : (
                          <>
                            {onTerm && openBill ? 'Bill due' : onTerm || term?.move ? 'Paid through' : summary?.billing?.autoRenew ? 'Next charge' : 'Paid until'}{' '}
                            <span className="font-semibold text-light-text-primary dark:text-dark-text-primary">{whenLabel(onTerm && openBill ? openBill.dueDate : subscription.endDate)}</span>
                          </>
                        )}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 lg:justify-end">
                    {seats.map((s) => (
                      <span
                        key={s.label}
                        className={cn(
                          'rounded-lg bg-light-bg px-2.5 py-1 tabular-nums dark:bg-dark-bg',
                          isAtSeatCap(s.used, s.max) ? 'text-amber-700 dark:text-amber-400' : 'text-light-text-secondary dark:text-dark-text-secondary',
                        )}
                        style={{ fontSize: 'var(--text-small)' }}
                      >
                        {s.label} <span className="font-semibold">{formatSeatUse(s.used, s.max)}</span>
                      </span>
                    ))}
                    <span className="rounded-lg bg-light-bg px-2.5 py-1 tabular-nums text-light-text-secondary dark:bg-dark-bg dark:text-dark-text-secondary" style={{ fontSize: 'var(--text-small)' }}>
                      AI credits{' '}
                      <span className="font-semibold">
                        {aiCredits.remaining === -1 ? 'Unlimited' : aiCredits.remaining.toLocaleString()}
                        {aiCredits.total > 0 && aiCredits.total !== -1 ? ` / ${aiCredits.total.toLocaleString()}` : ''}
                      </span>
                    </span>
                  </div>
                  {tier !== SubscriptionTier.FREE && (
                    <div className="w-full lg:w-auto lg:max-w-md lg:text-right [&>div]:mb-0">
                      <AutoRenewPanel billing={summary?.billing} perTerm={onTerm || !!term?.move} compact />
                    </div>
                  )}
                </div>
              </div>
            </section>
          );
        })()}
      </FadeInUp>

      {termOffered && term && (
        <FadeInUp from={{ opacity: 0, y: 24 }} to={{ opacity: 1, y: 0 }} duration={0.5} delay={0.05}>
          <TermBillingPanel overview={term} />
        </FadeInUp>
      )}

      {/* AI Usage & Metrics Section */}
      <FadeInUp from={{ opacity: 0, y: 30 }} to={{ opacity: 1, y: 0 }} duration={0.6} delay={0.1}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          {/* Main Log Table */}
          <div className="lg:col-span-2">
            <AiUsageHistory />
          </div>

          {/* Sidebar Metrics/Info */}
          <div className="space-y-6">
            <div className="bg-light-card dark:bg-dark-surface rounded-3xl border border-light-border dark:border-dark-border p-8">
              <h4 className="font-bold text-light-text-primary dark:text-dark-text-primary mb-6 flex items-center gap-2">
                <Coins className="w-4 h-4 text-amber-500" />
                What AI work costs
              </h4>
              <div className="space-y-4">
                {[
                  { label: 'Short Quiz', cost: '5 credits' },
                  { label: 'Lesson Plan', cost: '10 credits' },
                  { label: 'Full Assessment', cost: '15 credits' },
                  { label: 'Essay Grading', cost: '3 credits' },
                  { label: 'Study Summary', cost: '2 credits' },
                ].map((item, idx) => (
                  <div key={idx} className="flex justify-between items-center py-2.5 border-b border-light-border/40 dark:border-dark-border/40 last:border-0 hover:bg-light-bg/50 dark:hover:bg-dark-bg/50 transition-colors px-1 rounded-lg">
                    <span className="text-light-text-secondary dark:text-dark-text-secondary font-medium" style={{ fontSize: 'var(--text-small)' }}>{item.label}</span>
                    <span className="font-bold text-light-text-primary dark:text-dark-text-primary" style={{ fontSize: 'var(--text-small)' }}>{item.cost}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </FadeInUp>

      {/* Monthly plans: only for schools not on term billing, while a plan is still sold monthly */}
      <div id="pricing-plans" />
      {!onTerm && !allTerm && (
      <FadeInUp from={{ opacity: 0, scale: 0.95 }} to={{ opacity: 1, scale: 1 }} duration={0.6} delay={0.1}>
        <div className="text-center mb-10 mt-16">
          <h2 className="font-extrabold text-light-text-primary dark:text-dark-text-primary mb-4 text-lg">
            {termOffered ? 'Monthly plans' : tier === SubscriptionTier.FREE ? 'Choose a plan' : 'Your plan and the others'}
          </h2>
          <p className="text-light-text-secondary dark:text-dark-text-secondary max-w-2xl mx-auto" style={{ fontSize: 'var(--text-body)' }}>
            Every plan keeps all your records. Paid plans add more seats and Schoolbud AI for lesson notes, questions and marking.
          </p>
        </div>

        <PricingTable />
      </FadeInUp>
      )}

      {/* Modern FAQ */}
      <FadeInUp from={{ opacity: 0, y: 30 }} to={{ opacity: 1, y: 0 }} duration={0.6} delay={0.2} className="pt-20">
        <div className="bg-light-card dark:bg-dark-surface rounded-3xl border border-light-border dark:border-dark-border p-8 md:p-12">
          <div className="flex flex-col md:flex-row gap-12">
            <div className="md:w-1/3">
              <div className="sticky top-8">
                <h3 className="font-bold text-light-text-primary dark:text-dark-text-primary mb-4" style={{ fontSize: 'var(--text-section-title)' }}>
                  Common questions
                </h3>
                <p className="text-light-text-secondary dark:text-dark-text-secondary" style={{ fontSize: 'var(--text-body)' }}>
                  How billing, AI credits and changing plans work.
                </p>
                <div className="mt-8">
                  <a href="mailto:support@myschoolbud.com" className="inline-flex items-center gap-2 font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 transition-colors" style={{ fontSize: 'var(--text-body)' }}>
                    Get in touch
                  </a>
                </div>
              </div>
            </div>

            <div className="md:w-2/3 space-y-6">
              {(termOffered ? TERM_FAQ : FLAT_FAQ).map((faq, i) => (
                <details key={i} className="group overflow-hidden rounded-2xl bg-light-bg dark:bg-dark-bg border border-light-border dark:border-dark-border">
                  <summary className="flex justify-between items-center cursor-pointer p-6 list-none font-semibold text-light-text-primary dark:text-dark-text-primary transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/50" style={{ fontSize: 'var(--text-body)' }}>
                    {faq.q}
                    <ChevronDown className="w-5 h-5 text-light-text-muted dark:text-dark-text-muted group-open:-rotate-180 transition-transform duration-300" />
                  </summary>
                  <div className="px-6 pb-6 text-light-text-secondary dark:text-dark-text-secondary leading-relaxed" style={{ fontSize: 'var(--text-body)' }}>
                    {faq.a}
                  </div>
                </details>
              ))}
            </div>
          </div>
        </div>
      </FadeInUp>
    </div>
  );
}
