'use client';

import { useCurrentAdminPermissions } from '@/hooks/usePermissions';

import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { usePathname } from 'next/navigation';
import { RootState } from '@/lib/store/store';
import {
  useGetSubscriptionSummaryQuery,
  useGetBillingUiFlagsQuery,
  useGetAdminBillingStateQuery,
} from '@/lib/store/api/subscriptionsApi';
import { X } from 'lucide-react';

// Pages where the blocking modal must not appear so the user can act on their subscription
const SUBSCRIPTION_ROUTES = [
  '/dashboard/school/subscription',
  '/dashboard/school/subscription/downgrade',
  '/dashboard/school/subscription/callback',
];

// Dismissing hides this grace period only; a later one shows again
const graceDismissKey = (schoolId: string, graceEndsAt: string) => `msb_billing_grace_dismissed_${schoolId}_${graceEndsAt}`;

export function SchoolBillingShell() {
  const user = useSelector((s: RootState) => s.auth.user);
  const tenantId = useSelector((s: RootState) => s.auth.tenantId);
  const schoolId = tenantId;
  const pathname = usePathname();
  // The school's own record of who is principal, like the rest of the dashboard (not only the session's hint)
  const { isPrincipal } = useCurrentAdminPermissions();
  const isPrincipalAdmin = user?.role === 'SCHOOL_ADMIN' && isPrincipal;

  const onSubscriptionPage = SUBSCRIPTION_ROUTES.some((route) =>
    pathname?.startsWith(route),
  );

  const { data: summaryRes } = useGetSubscriptionSummaryQuery(undefined, {
    skip: !isPrincipalAdmin || !schoolId,
  });
  // Check often only when it matters: while in grace or blocked, every 30 s so the block lifts
  // soon after a payment without a refresh; otherwise every 5 min (each check is several DB reads).
  const [billingNeedsWatching, setBillingNeedsWatching] = useState(false);
  const { data: flagsRes } = useGetBillingUiFlagsQuery(undefined, {
    skip: !isPrincipalAdmin || !schoolId,
    pollingInterval: billingNeedsWatching ? 30_000 : 300_000,
  });

  const flags = flagsRes?.data;
  const watchNow = !!(flags?.blockAdminDashboard || flags?.showGraceBanner);
  if (watchNow !== billingNeedsWatching) setBillingNeedsWatching(watchNow);

  const [graceDismissed, setGraceDismissed] = useState(false);
  const graceEndsAt = summaryRes?.data?.billing?.graceEndsAt ?? '';
  // The Free plan's real student cap, for the blocking screen
  const { data: stateRes } = useGetAdminBillingStateQuery(undefined, {
    skip: !isPrincipalAdmin || !schoolId || !flags?.blockAdminDashboard,
  });
  const billingState = stateRes?.data;

  const readGraceDismissed = useCallback(() => {
    if (!schoolId || !graceEndsAt || typeof window === 'undefined') return false;
    return localStorage.getItem(graceDismissKey(schoolId, graceEndsAt)) === '1';
  }, [schoolId, graceEndsAt]);

  const showGrace =
    isPrincipalAdmin &&
    (flags?.showGraceBanner ?? false) &&
    !graceDismissed &&
    !readGraceDismissed();

  const blockAdmin = isPrincipalAdmin && (flags?.blockAdminDashboard ?? false) && !onSubscriptionPage;

  const dismissGrace = () => {
    if (schoolId && graceEndsAt) localStorage.setItem(graceDismissKey(schoolId, graceEndsAt), '1');
    setGraceDismissed(true);
  };

  const movesLabel = billingState?.movesToFreeAt
    ? new Date(billingState.movesToFreeAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
    : '';

  const graceEndsLabel = useMemo(() => {
    if (!graceEndsAt) return '';
    const d = new Date(graceEndsAt);
    // Within a day the time matters more than the date
    const soon = d.getTime() - Date.now() < 86_400_000;
    return soon
      ? d.toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  }, [graceEndsAt]);

  if (!isPrincipalAdmin) return null;

  return (
    <>
      {showGrace && (
        <div className="sticky top-0 z-[60] border-b border-amber-200 bg-amber-50 px-4 py-3 text-amber-950 dark:border-amber-800/50 dark:bg-amber-950 dark:text-amber-100">
          <div className="mx-auto flex max-w-5xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="pr-8 text-sm">
              <span className="font-semibold">Your paid plan has ended.</span> Everything keeps working, Lois included,
              {graceEndsLabel ? ` until ${graceEndsLabel}` : ' for a short while'}. Renew before then to keep Lois and your
              paid extras.
            </p>
            <div className="flex shrink-0 items-center gap-2">
              <Link
                href="/dashboard/school/subscription#pricing-plans"
                className="inline-flex items-center justify-center rounded-lg bg-amber-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-800"
              >
                Renew now
              </Link>
              <button
                type="button"
                aria-label="Hide until the next reminder"
                onClick={dismissGrace}
                className="rounded-lg p-1.5 hover:bg-amber-200/60 dark:hover:bg-amber-900/50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {blockAdmin && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="billing-block-title" className="w-full max-w-lg rounded-2xl border border-light-border bg-light-card p-6 dark:border-dark-border dark:bg-dark-surface">
            <h2 id="billing-block-title" className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">
              Your paid plan has ended
            </h2>
            <p className="mt-2 text-sm text-light-text-secondary dark:text-dark-text-secondary">
              Lois, Insights, auto-arrange and Bursary&apos;s extras are paused. Your staff and students can still sign in and
              work as normal, and nothing has been deleted.
              {movesLabel ? ` If you don't choose by ${movesLabel}, your school moves to Free by itself.` : ''}
            </p>
            <ul className="mt-4 space-y-2 text-sm text-light-text-secondary dark:text-dark-text-secondary">
              <li>
                <span className="font-medium text-light-text-primary dark:text-dark-text-primary">Renew</span> and carry on exactly as before.
              </li>
              <li>
                <span className="font-medium text-light-text-primary dark:text-dark-text-primary">Move to Free</span>
                {billingState
                  ? billingState.operationalStudentCount > billingState.freeTierStudentCap
                    ? ` — everyone keeps signing in. Free covers ${billingState.freeTierStudentCap} students and you have ${billingState.operationalStudentCount}, so new students, staff and terms wait until you renew.`
                    : ` — your ${billingState.operationalStudentCount} students all fit in Free (up to ${billingState.freeTierStudentCap}). Lois and the paid extras stay off.`
                  : ' — everyone keeps signing in; Lois and the paid extras stay off.'}
              </li>
            </ul>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <Link
                href="/dashboard/school/subscription#pricing-plans"
                className="inline-flex flex-1 items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-blue-700"
              >
                Renew
              </Link>
              <Link
                href="/dashboard/school/subscription/downgrade"
                className="inline-flex flex-1 items-center justify-center rounded-lg border border-light-border px-4 py-2.5 text-center text-sm font-medium text-light-text-primary hover:bg-light-bg dark:border-dark-border dark:text-dark-text-primary dark:hover:bg-dark-bg"
              >
                Move to Free
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
