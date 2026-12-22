'use client';

import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Info, X } from 'lucide-react';
import { RootState } from '@/lib/store/store';
import { useGetBillingUiFlagsQuery, useRemindPrincipalMutation } from '@/lib/store/api/subscriptionsApi';

const WEEK_MS = 7 * 86_400_000;
const dismissKey = (kind: string) => `sb.planNotice.${kind}`;

/**
 * A calm note for teachers and admins who aren't the principal, when the school's plan has ended
 * or it moved to Free: everyone keeps working, so this only explains why Lois or an extra is
 * missing and lets admins nudge whoever pays. Students never see it. Hidden for a week when closed.
 */
export function StaffPlanNotice() {
  const user = useSelector((s: RootState) => s.auth.user);
  const role = user?.role;
  const skip = role !== 'TEACHER' && role !== 'SCHOOL_ADMIN';
  const { data } = useGetBillingUiFlagsQuery(undefined, { skip, pollingInterval: 600_000 });
  const [remind, { isLoading: reminding }] = useRemindPrincipalMutation();
  const [hidden, setHidden] = useState(false);

  const notice = data?.data?.staffNotice;
  const kind = notice?.kind;
  const viewOnly = !!notice?.viewOnly;
  // Closed within the last week? View-only admins always see it: it explains why changes are refused.
  useEffect(() => {
    if (!kind || viewOnly) return;
    const at = Number(localStorage.getItem(dismissKey(kind)) || 0);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the browser's saved choice
    setHidden(!!at && Date.now() - at < WEEK_MS);
  }, [kind, viewOnly]);

  if (skip || !notice || hidden) return null;

  const close = () => {
    localStorage.setItem(dismissKey(notice.kind), String(new Date().getTime()));
    setHidden(true);
  };
  const nudge = async () => {
    try {
      const res = await remind().unwrap();
      toast.success(res.data?.alreadyToday ? 'You already reminded them today.' : 'We’ve let your principal know.');
    } catch {
      toast.error('Couldn’t send that. Please try again.');
    }
  };

  const message = notice.viewOnly
    ? 'Your school is on the Free plan, which has two admin seats, so you can look things up but not make changes until it renews.'
    : notice.kind === 'PLAN_ENDED'
      ? 'Your school’s Schoolbud plan has ended, so Lois and a few extras are paused until it renews. Everything else works as normal.'
      : notice.overFreeLimits
        ? 'Your school is on the Free plan. Lois and a few extras are off, and new students, staff and terms wait until it renews.'
        : 'Your school is on the Free plan, so Lois and a few extras are off. Everything else works as normal.';

  return (
    <div className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
      <div className="mx-auto flex max-w-5xl items-start gap-2 text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
        <p className="flex-1">
          {message}
          {notice.canRemind && (
            <>
              {' '}
              <button
                type="button"
                onClick={nudge}
                disabled={reminding}
                className="font-medium text-[var(--agora-blue)] underline underline-offset-2 hover:no-underline disabled:opacity-60"
              >
                Remind the principal
              </button>
            </>
          )}
        </p>
        {!notice.viewOnly && (
          <button type="button" aria-label="Hide for a week" onClick={close} className="rounded p-0.5 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

/** The teacher dashboard's header slot. */
export const TeacherBillingStrip = StaffPlanNotice;
