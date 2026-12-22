'use client';

import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  Grid3x3,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useGetOverviewTodoQuery, type TodoArea, type TodoItem } from '@/lib/store/api/overviewApi';
import type { YearSection } from '@/lib/store/api/schoolAdminApi';
import { daysBetween, sectionMoment, todayIso } from '@/components/school-year/kit';

const AREA_ICON: Record<TodoArea, typeof Users> = {
  teaching: Users,
  results: ClipboardList,
  timetable: Grid3x3,
  scheme: BookOpen,
  bursary: Wallet,
  admissions: UserPlus,
  calendar: CalendarDays,
  billing: CreditCard,
  attendance: ClipboardCheck,
};

const TONE_CHIP: Record<TodoItem['tone'], string> = {
  urgent: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300',
  normal: 'bg-[var(--agora-blue)]/10 text-[var(--agora-blue)]',
  info: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
};

const SECTION_LABEL = { PRIMARY: 'Primary', SECONDARY: 'Secondary' } as const;

/** The admin's to-do list: each line is a job with a link straight to where it is done. */
export function TodoCard({ schoolId }: { schoolId: string }) {
  const { data, isLoading, isError, refetch } = useGetOverviewTodoQuery({ schoolId }, { refetchOnMountOrArgChange: 60 });
  const items = data?.data?.items ?? [];
  const sections = new Set(items.map((i) => i.section).filter(Boolean));

  return (
    <section className="rounded-3xl bg-white p-5 dark:bg-white/5" aria-labelledby="todo-title">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="todo-title" className="text-base font-semibold text-[var(--light-text-primary)] dark:text-white">
          To do
          {items.length > 0 && <span className="ml-2 text-sm font-normal text-[var(--light-text-secondary)] tabular-nums">{items.length}</span>}
        </h2>
        <p className="text-xs text-[var(--light-text-secondary)]">Jobs across the school that need someone</p>
      </div>

      {isLoading ? (
        <ul className="space-y-2" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="h-14 animate-pulse rounded-2xl bg-slate-100 dark:bg-white/5" />
          ))}
        </ul>
      ) : isError ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm dark:bg-white/5">
          <span className="flex items-center gap-2 text-[var(--light-text-secondary)]">
            <AlertCircle className="h-4 w-4" /> Couldn&apos;t load your to-do list.
          </span>
          <button type="button" onClick={() => refetch()} className="text-sm font-medium text-[var(--agora-blue)] hover:underline">
            Try again
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-4 dark:bg-white/5">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <div>
            <p className="text-sm font-medium text-[var(--light-text-primary)] dark:text-white">Nothing needs you right now</p>
            <p className="text-xs text-[var(--light-text-secondary)]">New jobs show up here as the term moves on.</p>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-white/5">
          {items.map((item) => {
            const Icon = AREA_ICON[item.area] ?? ClipboardList;
            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  className="group flex items-center gap-3 rounded-2xl px-2 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-white/5"
                >
                  <span className={cn('flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full', TONE_CHIP[item.tone])}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 text-sm font-medium text-[var(--light-text-primary)] dark:text-white">
                      {item.title}
                      {item.section && sections.size > 1 && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">
                          {SECTION_LABEL[item.section]}
                        </span>
                      )}
                    </span>
                    {item.detail && <span className="mt-0.5 block truncate text-xs text-[var(--light-text-secondary)]">{item.detail}</span>}
                  </span>
                  <ArrowRight className="h-4 w-4 flex-shrink-0 text-[var(--light-text-secondary)] transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** One line per section (Primary, Secondary): where each one is in its year right now. */
export function SectionsGlance({ sections }: { sections: YearSection[] }) {
  const shown = sections.filter((s) => s.schoolType !== 'TERTIARY' && s.current);
  if (shown.length < 2) return null;
  const today = todayIso();

  return (
    <div className="grid gap-3 sm:grid-cols-2" aria-label="Both sections at a glance">
      {shown.map((s) => {
        const m = sectionMoment(s.current);
        const label = SECTION_LABEL[s.schoolType as 'PRIMARY' | 'SECONDARY'];
        let headline = 'No term set up';
        let sub = 'Set up the school year on the Calendar.';
        if (m.kind === 'running') {
          const total = Math.max(1, Math.ceil((daysBetween(m.term.startDate, m.term.endDate) + 1) / 7));
          const week = Math.min(total, Math.max(1, Math.floor(daysBetween(m.term.startDate, today) / 7) + 1));
          const left = daysBetween(today, m.term.endDate);
          headline = `${m.term.name} · Week ${week} of ${total}`;
          sub = left > 0 ? `Ends in ${left} day${left === 1 ? '' : 's'}` : left === 0 ? 'Ends today' : 'Past its end date';
        } else if (m.kind === 'break') {
          headline = 'On break';
          sub = `${m.next.name} starts in ${m.daysToNext} day${m.daysToNext === 1 ? '' : 's'}`;
        } else if (m.kind === 'yearEnd') {
          headline = 'Year finished';
          sub = 'Start the next school year on the Calendar.';
        }
        return (
          <Link
            key={s.schoolType}
            href="/dashboard/school/calendar"
            className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 transition-colors hover:bg-slate-50 dark:bg-white/5 dark:hover:bg-white/10"
          >
            <span className="min-w-0">
              <span className="block text-xs text-[var(--light-text-secondary)]">{label}</span>
              <span className="block truncate text-sm font-semibold text-[var(--light-text-primary)] dark:text-white">{headline}</span>
            </span>
            <span className="flex-shrink-0 text-right text-xs text-[var(--light-text-secondary)]">{sub}</span>
          </Link>
        );
      })}
    </div>
  );
}
