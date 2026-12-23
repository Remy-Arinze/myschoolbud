'use client';

import Link from 'next/link';
import { cn } from '@/lib/utils';
import type { TeacherHub } from '@/lib/store/api/studentHubApi';

const tiny = { fontSize: 'var(--text-tiny)' } as const;
const small = { fontSize: 'var(--text-small)' } as const;

const SHEET: Record<string, { label: string; cls: string }> = {
  NONE: { label: 'Not started', cls: 'bg-[var(--light-card)] text-[var(--light-text-muted)]' },
  OPEN: { label: 'Collecting scores', cls: 'bg-blue-50 text-blue-700' },
  SUBMITTED: { label: 'Submitted', cls: 'bg-emerald-50 text-emerald-700' },
  RETURNED: { label: 'Sent back', cls: 'bg-rose-50 text-rose-700' },
};

/** Each class and subject the teacher has on the timetable, with its score sheet and scheme progress. */
export function TeachingThisTerm({ hub }: { hub: TeacherHub }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full" style={small}>
        <thead>
          <tr className="text-left text-[var(--light-text-muted)]" style={tiny}>
            <th className="px-5 py-2 font-medium">Class</th>
            <th className="px-3 py-2 font-medium">Subject</th>
            <th className="px-3 py-2 text-right font-medium">Lessons a week</th>
            <th className="px-3 py-2 font-medium">Score sheet</th>
            <th className="px-5 py-2 font-medium">Scheme of work</th>
          </tr>
        </thead>
        <tbody>
          {hub.classes.map((c, i) => {
            const sheet = SHEET[c.sheet?.status ?? 'NONE'];
            const behind = c.scheme && c.scheme.delivered < c.scheme.expected;
            return (
              <tr key={`${c.armId}:${c.subjectId}`} className={cn(i > 0 && 'border-t border-[var(--light-border)]')}>
                <td className="px-5 py-2.5 font-medium">
                  <Link href={`/dashboard/school/courses/${c.armId}`} className="hover:underline">
                    {c.className}
                  </Link>
                </td>
                <td className="px-3 py-2.5">{c.subject}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{c.lessonsPerWeek}</td>
                <td className="px-3 py-2.5">
                  <Link
                    href={`/dashboard/school/results?term=${c.termId}&arm=${c.armId}&subject=${c.subjectId}`}
                    title={c.sheet?.returnReason ?? undefined}
                    className={cn('inline-block rounded-full px-2.5 py-0.5 hover:opacity-80', sheet.cls)}
                    style={tiny}
                  >
                    {sheet.label}
                  </Link>
                </td>
                <td className="px-5 py-2.5">
                  {!c.scheme ? (
                    <span className="text-[var(--light-text-muted)]">No scheme published</span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[var(--light-card)]">
                        <div
                          className={cn('h-full rounded-full', behind ? 'bg-amber-400' : 'bg-emerald-500')}
                          style={{ width: `${c.scheme.weeks ? Math.min(100, (c.scheme.delivered / c.scheme.weeks) * 100) : 0}%` }}
                        />
                      </div>
                      <span className={cn('tabular-nums', behind && 'text-amber-700')}>
                        {c.scheme.delivered} of {c.scheme.weeks} weeks
                        {behind && <> · {c.scheme.expected - c.scheme.delivered} behind</>}
                      </span>
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const DAY_LABEL: Record<string, string> = {
  MONDAY: 'Mon',
  TUESDAY: 'Tue',
  WEDNESDAY: 'Wed',
  THURSDAY: 'Thu',
  FRIDAY: 'Fri',
  SATURDAY: 'Sat',
  SUNDAY: 'Sun',
};

/** The teacher's week on the timetable, one column a day. */
export function TeacherWeek({ hub }: { hub: TeacherHub }) {
  const days = hub.timetable.days;
  return (
    <div className="grid gap-px bg-[var(--light-border)]" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
      {days.map((d) => (
        <div key={d.day} className="bg-white">
          <div className="flex items-baseline justify-between px-3 py-2">
            <span className="font-medium" style={small}>
              {DAY_LABEL[d.day] ?? d.day}
            </span>
            <span className="tabular-nums text-[var(--light-text-muted)]" style={tiny}>
              {d.lessons.length}
            </span>
          </div>
          <ul className="space-y-1 px-2 pb-3">
            {d.lessons.map((l, i) => (
              <li key={i} className="rounded-lg bg-[var(--light-surface)] px-2 py-1.5" style={tiny}>
                <div className="tabular-nums text-[var(--light-text-muted)]">
                  {l.start}–{l.end}
                </div>
                <div className="truncate font-medium text-[var(--light-text-primary)]">{l.subject}</div>
                <div className="truncate text-[var(--light-text-secondary)]">{l.className}</div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** One line on a form class: how its registers are going this term. */
export function formClassRegisters(f: TeacherHub['formClasses'][number] | undefined): string | null {
  if (!f) return null;
  if (!f.termRunning) return 'Term not in session';
  const today = f.schoolDay ? (f.todayTaken ? "Today's register taken" : "Today's register not taken") : null;
  const sofar = `${f.registersTaken} of ${f.schoolDaysSoFar} registers`;
  return today ? `${today} · ${sofar}` : sofar;
}
