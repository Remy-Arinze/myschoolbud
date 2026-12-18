'use client';

import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { MyResultClass } from '@/lib/store/api/resultsApi';

type Subject = MyResultClass['subjects'][number];

const STATUS: Record<Subject['status'], { label: string; cls: string } | null> = {
  OPEN: null,
  RETURNED: { label: 'Returned', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' },
  SUBMITTED: { label: 'Submitted', cls: 'bg-green-50 text-green-700 dark:bg-green-900/40 dark:text-green-300' },
  RELEASED: { label: 'Released', cls: 'bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' },
};

function hintFor(s: Subject) {
  if (s.status === 'RELEASED') return 'Released to students';
  if (s.status === 'SUBMITTED') return 'With the form teacher';
  if (s.status === 'RETURNED') return s.returnReason ? `Returned: ${s.returnReason}` : 'Returned for a change';
  if (s.students === 0) return 'No students yet';
  if (s.entered === 0) return `Not started · ${s.students} students`;
  return `${s.entered} of ${s.students} have scores`;
}

/** One score sheet as a tile, styled like the class tiles on the admin Classes page. */
export function SheetTile({ subject, prefix, onOpen, className }: { subject: Subject; prefix?: string; onOpen: () => void; className?: string }) {
  const pct = subject.students ? Math.round((subject.entered / subject.students) * 100) : 0;
  const finished = subject.status === 'SUBMITTED' || subject.status === 'RELEASED';
  const chip = STATUS[subject.status];
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'group flex w-full flex-col gap-2 rounded-2xl border bg-[var(--light-surface)] px-4 py-3 text-left transition-colors hover:border-[var(--agora-blue)] focus-visible:border-[var(--agora-blue)] focus-visible:outline-none dark:bg-dark-bg',
        subject.status === 'RETURNED' ? 'border-amber-300 dark:border-amber-800' : 'border-[var(--light-border)] dark:border-dark-border',
        className,
      )}
    >
      <div className="flex w-full items-start justify-between gap-2">
        <div className="min-w-0">
          {prefix && (
            <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
              {prefix}
            </p>
          )}
          <p className="truncate font-medium text-[var(--light-text-primary)] dark:text-white" style={{ fontSize: 'var(--text-body)' }}>
            {subject.name}
          </p>
        </div>
        {chip ? (
          <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium', chip.cls)}>{chip.label}</span>
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0 text-[var(--light-text-muted)] transition-transform group-hover:translate-x-0.5" />
        )}
      </div>
      {!finished && subject.students > 0 && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white dark:bg-dark-card">
          <div className={cn('h-full rounded-full', pct === 100 ? 'bg-green-600' : 'bg-[var(--agora-blue)]')} style={{ width: `${pct}%` }} />
        </div>
      )}
      <p
        className={cn('truncate', subject.status === 'RETURNED' ? 'text-amber-700 dark:text-amber-300' : 'text-[var(--light-text-muted)]')}
        style={{ fontSize: 'var(--text-tiny)' }}
      >
        {hintFor(subject)}
      </p>
    </button>
  );
}

/** Every sheet in the order a teacher should work through them: returned first, then unfinished, then done. */
export function sheetQueue(arms: MyResultClass[]) {
  const all = arms.flatMap((a) => a.subjects.map((s) => ({ arm: a, subject: s })));
  const rank = (s: Subject) => (s.status === 'RETURNED' ? 0 : s.status === 'OPEN' ? 1 : 2);
  return all.sort((x, y) => rank(x.subject) - rank(y.subject));
}
