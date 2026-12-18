'use client';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Lock, ShieldCheck } from 'lucide-react';
import { RootState } from '@/lib/store/store';
import { useGetMySchoolQuery } from '@/lib/store/api/schoolAdminApi';
import { cn } from '@/lib/utils';

/** Mirrors the server's limits while a school is under review (backend `REVIEW_CAPS`). */
export const REVIEW_CAPS = { staff: 10, students: 50 };

/** What waits for verification, in the words the server uses. */
export const REVIEW_LOCKED = [
  'Your public school page and admissions',
  'Bursary and online fee payments',
  'Bulk imports of staff and students',
  'Student transfers to and from other schools',
  'A custom domain',
];

/** True while the signed-in admin's school is still being reviewed by Schoolbud. */
export function useSchoolUnderReview() {
  const role = useSelector((s: RootState) => s.auth.user?.role);
  const { data } = useGetMySchoolQuery(undefined, { skip: role !== 'SCHOOL_ADMIN' });
  return data?.data?.registrationStatus === 'UNAPPROVED';
}

/** A slim strip on every school admin page while the school is under review. */
export function UnderReviewBanner() {
  const underReview = useSchoolUnderReview();
  const [open, setOpen] = useState(false);
  if (!underReview) return null;
  return (
    <div className="border-b border-sky-200 bg-sky-50 px-4 py-2.5 text-sky-950 dark:border-sky-900/60 dark:bg-sky-950 dark:text-sky-100">
      <div className="mx-auto max-w-5xl text-sm">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <ShieldCheck className="h-4 w-4 shrink-0 text-sky-700 dark:text-sky-300" />
          <span className="font-semibold">Your school is under review.</span>
          <span>
            Set up freely in the meantime: up to {REVIEW_CAPS.staff} staff and {REVIEW_CAPS.students} students. We&apos;ll email you when it&apos;s verified.
          </span>
          <button type="button" onClick={() => setOpen((v) => !v)} className="font-medium underline underline-offset-2 hover:no-underline">
            {open ? 'Hide' : 'What opens after?'}
          </button>
        </div>
        {open && (
          <ul className="mt-2 grid gap-1 pl-6 sm:grid-cols-2">
            {REVIEW_LOCKED.map((x) => (
              <li key={x} className="flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 shrink-0 opacity-70" />
                {x}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Stands in for a whole page or panel that waits for verification. */
export function ReviewLockPanel({ title, message, className }: { title: string; message: string; className?: string }) {
  return (
    <div className={cn('rounded-2xl border border-light-border bg-light-card p-8 text-center dark:border-dark-border dark:bg-dark-card', className)}>
      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-sky-100 dark:bg-sky-900/40">
        <Lock className="h-5 w-5 text-sky-700 dark:text-sky-300" />
      </div>
      <h2 className="text-base font-semibold text-light-text-primary dark:text-dark-text-primary">{title}</h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-light-text-secondary dark:text-dark-text-secondary">{message}</p>
    </div>
  );
}

/** One line under a locked button. */
export function ReviewLockNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-1.5 text-xs text-sky-800 dark:text-sky-300">
      <Lock className="h-3.5 w-3.5 shrink-0" />
      {children}
    </p>
  );
}
