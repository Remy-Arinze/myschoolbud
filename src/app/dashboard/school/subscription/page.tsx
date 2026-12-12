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

export default function SubscriptionPage() {
  const { isPrincipal, isLoading: isLoadingAuth } = useCurrentAdminPermissions();
  const { subscription, summary, isLoading: isLoadingSub } = useSubscription();
  const { aiCredits, accessibleTools } = useToolAccess();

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
    [SubscriptionTier.PRO]: {
      name: 'Pro',
      color: 'text-blue-600 dark:text-blue-400',
      bgClass: 'bg-blue-50 dark:bg-blue-900/20',
    },
    [SubscriptionTier.PRO_PLUS]: {
      name: 'Pro+',
      color: 'text-amber-600 dark:text-amber-400',
      bgClass: 'bg-amber-50 dark:bg-amber-900/20',
    },
    [SubscriptionTier.CUSTOM]: {
      name: 'Custom',
      color: 'text-purple-600 dark:text-purple-400',
      bgClass: 'bg-purple-50 dark:bg-purple-900/20',
    },
  };

  const currentTierInfo = tierInfo[tier];

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-12">
      {/* Header section */}
      <FadeInUp from={{ opacity: 0, y: 20 }} to={{ opacity: 1, y: 0 }} duration={0.6}>
        <div className="relative overflow-hidden rounded-3xl bg-light-card dark:bg-dark-surface border border-light-border dark:border-dark-border">
          <div className="relative p-8 md:p-12">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">

              <div className="max-w-xl space-y-4">
                {(() => {
                  const phase = summary?.billing?.phase;
                  const isExpired = phase === 'ADMIN_ACTION_REQUIRED';
                  const isGrace = phase === 'GRACE_PERIOD';
                  return (
                    <div className={cn(
                      'inline-flex items-center gap-2 rounded-full border px-3 py-1.5',
                      isExpired
                        ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/30 dark:text-red-400'
                        : isGrace
                          ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300'
                          : 'border-light-border bg-light-bg text-light-text-secondary dark:border-dark-border dark:bg-dark-bg dark:text-dark-text-secondary',
                    )} style={{ fontSize: 'var(--text-small)' }}>
                      <span className={cn('h-2 w-2 rounded-full', isExpired ? 'bg-red-500' : isGrace ? 'bg-amber-500' : 'bg-emerald-500')} />
                      {isExpired ? 'Plan ended' : isGrace ? 'Plan ended · grace time running' : tier === SubscriptionTier.FREE ? 'Free plan' : 'Plan active'}
                    </div>
                  );
                })()}
                <div className="flex items-center gap-2">
                  <h1 className="font-extrabold tracking-tight text-light-text-primary dark:text-dark-text-primary" style={{ fontSize: 'var(--text-page-title)' }}>
                    Plan & billing
                  </h1>
                  <HelpVideoButton tutorial="subscription" />
                </div>
                <p className="text-light-text-secondary dark:text-dark-text-secondary leading-relaxed" style={{ fontSize: 'var(--text-body)' }}>
                  {summary?.billing?.phase === 'ADMIN_ACTION_REQUIRED'
                    ? 'Your paid plan has ended and the dashboard is paused. Renew to carry on as you were, or move to the Free plan.'
                    : summary?.billing?.phase === 'GRACE_PERIOD'
                      ? `Your paid plan has ended. Everything keeps working until ${whenLabel(summary?.billing?.graceEndsAt)}; renew before then to avoid any pause.`
                      : 'Your plan, the seats it gives you, and how your school uses Schoolbud AI.'}
                </p>
              </div>

              {/* Current Plan Overview Card inside header */}
              <div className={`shrink-0 w-full md:w-80 p-6 rounded-2xl ${currentTierInfo.bgClass} border border-light-border dark:border-dark-border`}>
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <p className="uppercase tracking-widest text-light-text-muted dark:text-dark-text-muted mb-1" style={{ fontSize: 'var(--text-small)' }}>
                      Current Plan
                    </p>
                    <h2 className={`font-black ${currentTierInfo.color}`} style={{ fontSize: 'var(--text-card-title)' }}>
                      {currentTierInfo.name}
                    </h2>
                  </div>
                </div>

                {subscription?.endDate && tier !== SubscriptionTier.FREE && (() => {
                  const ended = new Date(subscription.endDate).getTime() < Date.now();
                  const isRecurring = summary?.billing?.autoRenew;
                  return (
                    <div className="space-y-2 mb-6">
                      <p className="font-medium text-light-text-secondary dark:text-dark-text-secondary" style={{ fontSize: 'var(--text-small)' }}>
                        {ended ? (
                          <span className="font-semibold text-red-600 dark:text-red-400">Ended {whenLabel(subscription.endDate)}</span>
                        ) : (
                          <>
                            {isRecurring ? 'Next charge' : 'Paid until'}{' '}
                            <span className="font-bold">{whenLabel(subscription.endDate)}</span>
                          </>
                        )}
                      </p>
                    </div>
                  );
                })()}

                {tier !== SubscriptionTier.FREE && <AutoRenewPanel billing={summary?.billing} />}

                <div className="space-y-3 pt-4 border-t border-light-border dark:border-dark-border">
                  <div className="flex justify-between items-center" style={{ fontSize: 'var(--text-body)' }}>
                    <span className="text-light-text-secondary dark:text-dark-text-secondary font-medium">Student seats</span>
                    <span className={cn(
                      'font-bold tabular-nums',
                      isAtSeatCap(summary?.usage?.students, summary?.limits.maxStudents)
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-light-text-primary dark:text-dark-text-primary',
                    )}>
                      {formatSeatUse(summary?.usage?.students, summary?.limits.maxStudents)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center" style={{ fontSize: 'var(--text-body)' }}>
                    <span className="text-light-text-secondary dark:text-dark-text-secondary font-medium">Teacher seats</span>
                    <span className={cn(
                      'font-bold tabular-nums',
                      isAtSeatCap(summary?.usage?.teachers, summary?.limits.maxTeachers)
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-light-text-primary dark:text-dark-text-primary',
                    )}>
                      {formatSeatUse(summary?.usage?.teachers, summary?.limits.maxTeachers)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center" style={{ fontSize: 'var(--text-body)' }}>
                    <span className="text-light-text-secondary dark:text-dark-text-secondary font-medium">Admin seats</span>
                    <span className={cn(
                      'font-bold tabular-nums',
                      isAtSeatCap(summary?.usage?.admins, summary?.limits.maxAdmins)
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-light-text-primary dark:text-dark-text-primary',
                    )}>
                      {formatSeatUse(summary?.usage?.admins, summary?.limits.maxAdmins)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center" style={{ fontSize: 'var(--text-body)' }}>
                    <span className="text-light-text-secondary dark:text-dark-text-secondary font-medium">Schoolbud AI credits</span>
                    <span className="font-bold tabular-nums text-light-text-primary dark:text-dark-text-primary">
                      {aiCredits.remaining === -1 ? 'Unlimited' : `${aiCredits.remaining.toLocaleString()}`}
                      {aiCredits.total > 0 && aiCredits.total !== -1 && (
                        <span className="text-light-text-muted dark:text-dark-text-muted font-medium"> / {aiCredits.total.toLocaleString()}</span>
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </FadeInUp>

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

      {/* Pricing Section */}
      <div id="pricing-plans" />
      <FadeInUp from={{ opacity: 0, scale: 0.95 }} to={{ opacity: 1, scale: 1 }} duration={0.6} delay={0.1}>
        <div className="text-center mb-10 mt-16">
          <h2 className="font-extrabold text-light-text-primary dark:text-dark-text-primary mb-4 text-lg">
            {tier === SubscriptionTier.FREE ? 'Choose a plan' : 'Your plan and the others'}
          </h2>
          <p className="text-light-text-secondary dark:text-dark-text-secondary max-w-2xl mx-auto" style={{ fontSize: 'var(--text-body)' }}>
            Every plan keeps all your records. Paid plans add more seats and Schoolbud AI for lesson notes, questions and marking.
          </p>
        </div>

        <PricingTable />
      </FadeInUp>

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
                  Everything you need to know about billing, AI credits, and upgrading.
                </p>
                <div className="mt-8">
                  <a href="mailto:support@myschoolbud.com" className="inline-flex items-center gap-2 font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 transition-colors" style={{ fontSize: 'var(--text-body)' }}>
                    Get in touch
                  </a>
                </div>
              </div>
            </div>

            <div className="md:w-2/3 space-y-6">
              {[
                {
                  q: 'What happens when I upgrade?',
                  a: 'Your new plan starts straight away, with its seats and AI credits. The time left on your old plan comes off the price, and your unused credits carry over.'
                },
                {
                  q: 'How do AI Credits work?',
                  a: 'Every time a teacher generates a lesson plan, quiz, or grades an essay, Schoolbud credits are consumed based on model usage. Higher tiers include larger monthly credit pools (e.g., 25,000 on Pro+).'
                },
                {
                  q: 'What if we run out of credits before the period ends?',
                  a: 'Credits refill when you renew, and unused credits carry over. If you run out early, get in touch and we will top you up.'
                },
                {
                  q: 'How does auto-renew work?',
                  a: 'When you pay by card with "Renew automatically" ticked, we keep a secure token from Paystack (never your card number) and charge it when your plan ends. We email you a few days before each charge and send a receipt after. Turn it off or remove the card any time on this page.'
                },
                {
                  q: 'What happens when our plan ends?',
                  a: 'Everything keeps working for a short grace time. After that the dashboard pauses until you renew or move to the Free plan. Nothing is deleted either way.'
                },
                {
                  q: 'Can we move to a smaller plan?',
                  a: 'Yes, when your current paid period ends. Until then you keep everything you paid for. Moving to Free keeps all your records; if you have more students than Free allows, you choose who stays active and the rest wait until you upgrade again.'
                }
              ].map((faq, i) => (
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
