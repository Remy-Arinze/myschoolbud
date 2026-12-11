'use client';

import { useMemo } from 'react';
import { ArrowRight, Check, Loader2, Plus, UserX } from 'lucide-react';
import type { Class, TimetablePeriod } from '@/lib/store/api/schoolAdminApi';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export interface ClassTimetableStatus {
  /** Lesson slots in the week (free or filled). */
  slots: number;
  /** Lessons with a subject or course. */
  placed: number;
  /** Placed lessons with nobody to teach them. */
  noTeacher: number;
}

/** What a class's week looks like, from its saved periods. */
export function timetableStatus(periods: TimetablePeriod[] | undefined): ClassTimetableStatus | null {
  if (!periods || periods.length === 0) return null;
  let slots = 0;
  let placed = 0;
  let noTeacher = 0;
  for (const p of periods) {
    if (p.type !== 'LESSON') continue;
    slots += 1;
    if (p.optionBlockId) {
      placed += 1; // an option block: its groups carry their own teachers
    } else if (p.subjectId || p.courseId) {
      placed += 1;
      if (!p.teacherId) noTeacher += 1;
    }
  }
  return { slots, placed, noTeacher };
}

interface Props {
  classes: Class[];
  timetablesByClass: Record<string, TimetablePeriod[]>;
  /** Lessons a week each level should have, from the weekly plan (by classLevelId). */
  weeklyTargetByLevel?: Map<string, number>;
  showTeachers: boolean;
  canWrite: boolean;
  startingId: string | null;
  highlightId?: string | null;
  onOpen: (classId: string) => void;
  onStart: (classId: string) => void;
  view?: 'list' | 'grid';
  /** Shown at the right of the summary line (e.g. the list/grid switch) */
  toolbar?: React.ReactNode;
}

/**
 * Every class this term, with how far its timetable has come. Classes without one
 * are listed too, so it is clear what is left to do.
 */
export function TimetableClassList({
  classes,
  timetablesByClass,
  weeklyTargetByLevel,
  showTeachers,
  canWrite,
  startingId,
  highlightId,
  onOpen,
  onStart,
  view = 'list',
  toolbar,
}: Props) {
  const rows = useMemo(
    () =>
      [...classes]
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
        .map((cls) => ({ cls, status: timetableStatus(timetablesByClass[cls.id]) })),
    [classes, timetablesByClass],
  );

  const started = rows.filter((r) => r.status).length;
  const complete = rows.filter((r) => r.status && r.status.slots > 0 && r.status.placed >= r.status.slots).length;

  if (rows.length === 0) return null;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
          {started === 0
            ? `None of your ${rows.length} classes has a timetable yet.`
            : `${complete} of ${rows.length} classes have a full week · ${rows.length - started} not started`}
        </p>
        {toolbar}
      </div>
      {view === 'grid' ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rows.map(({ cls, status }) => {
            const total = status ? status.slots : 0;
            const pct = status && total > 0 ? Math.min(100, Math.round((status.placed / total) * 100)) : 0;
            const full = !!status && total > 0 && status.placed >= total;
            return (
              <li
                key={cls.id}
                onClick={status ? () => onOpen(cls.id) : undefined}
                className={cn(
                  'flex flex-col rounded-2xl border border-[var(--light-border)] bg-white p-4 transition-colors dark:border-white/10 dark:bg-white/[0.03]',
                  status && 'cursor-pointer hover:border-black/15 dark:hover:border-white/20',
                  highlightId === cls.id && 'border-[var(--agora-blue)]/40',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[var(--light-text-primary)] dark:text-white" style={{ fontSize: 'var(--text-body)' }}>{cls.name}</p>
                    {typeof cls.studentsCount === 'number' && (
                      <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                        {cls.studentsCount} student{cls.studentsCount === 1 ? '' : 's'}
                      </p>
                    )}
                  </div>
                  {full && <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Full week" />}
                </div>
                <div className="mt-4 flex-1">
                  {status ? (
                    <>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10">
                        <div className={cn('h-full rounded-full', full ? 'bg-emerald-500' : 'bg-[var(--agora-blue)]')} style={{ width: `${pct}%` }} />
                      </div>
                      <p className="mt-1.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                        {status.placed} of {total} lessons placed
                      </p>
                      {showTeachers && status.noTeacher > 0 && (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-amber-700 dark:text-amber-400" style={{ fontSize: 'var(--text-small)' }}>
                          <UserX className="h-3.5 w-3.5" />
                          {status.noTeacher} without a teacher
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>No timetable yet</p>
                  )}
                </div>
                <div className="mt-4">
                  {status ? (
                    <Button variant="ghost" size="sm" className="-ml-2" onClick={(e) => { e.stopPropagation(); onOpen(cls.id); }}>
                      Open
                      <ArrowRight className="ml-1.5 h-4 w-4" />
                    </Button>
                  ) : canWrite ? (
                    <Button variant="secondary" size="sm" className="w-full" disabled={!!startingId} onClick={() => onStart(cls.id)}>
                      {startingId === cls.id ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Plus className="mr-1.5 h-4 w-4" />}
                      Start timetable
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
      <ul className="divide-y divide-[var(--light-border)] overflow-hidden rounded-2xl border border-[var(--light-border)] bg-white dark:divide-white/10 dark:border-white/10 dark:bg-white/[0.03]">
        {rows.map(({ cls, status }) => {
          const target = cls.classLevelId ? weeklyTargetByLevel?.get(cls.classLevelId) : undefined;
          const total = status ? status.slots : 0;
          const pct = status && total > 0 ? Math.min(100, Math.round((status.placed / total) * 100)) : 0;
          const full = !!status && total > 0 && status.placed >= total;
          return (
            <li
              key={cls.id}
              className={cn(
                'flex flex-col gap-3 px-4 py-3.5 transition-colors sm:flex-row sm:items-center',
                status && 'cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.03]',
                highlightId === cls.id && 'bg-[var(--agora-blue)]/[0.05]',
              )}
              onClick={status ? () => onOpen(cls.id) : undefined}
            >
              <div className="min-w-0 sm:w-44">
                <p className="truncate font-semibold text-[var(--light-text-primary)] dark:text-white" style={{ fontSize: 'var(--text-body)' }}>
                  {cls.name}
                </p>
                {typeof cls.studentsCount === 'number' && (
                  <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                    {cls.studentsCount} student{cls.studentsCount === 1 ? '' : 's'}
                  </p>
                )}
              </div>

              <div className="min-w-0 flex-1">
                {status ? (
                  <>
                    <div className="flex items-center gap-3">
                      <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10">
                        <div
                          className={cn('h-full rounded-full', full ? 'bg-emerald-500' : 'bg-[var(--agora-blue)]')}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {full && <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Full week" />}
                    </div>
                    <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                      {status.placed} of {total} lessons placed
                      {target && target !== total ? ` · plan asks for ${target}` : ''}
                      {showTeachers && status.noTeacher > 0 && (
                        <span className="ml-2 inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                          <UserX className="h-3.5 w-3.5" />
                          {status.noTeacher} without a teacher
                        </span>
                      )}
                    </p>
                  </>
                ) : (
                  <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                    No timetable yet
                  </p>
                )}
              </div>

              <div className="shrink-0">
                {status ? (
                  <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); onOpen(cls.id); }}>
                    Open
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Button>
                ) : canWrite ? (
                  <Button variant="secondary" size="sm" disabled={!!startingId} onClick={() => onStart(cls.id)}>
                    {startingId === cls.id ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Plus className="mr-1.5 h-4 w-4" />}
                    Start timetable
                  </Button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      )}
    </div>
  );
}
