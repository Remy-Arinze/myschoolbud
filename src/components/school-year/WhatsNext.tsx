'use client';

import { motion } from 'framer-motion';
import { ArrowRight, Check, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { TransitionLink } from '@/components/ui/PageTransition';
import { useSchoolSetupProgress } from '@/hooks/useSchoolSetupProgress';
import { DrawCheck } from '@/components/ui/motion/DrawCheck';

const EASE = [0.22, 1, 0.36, 1] as const;

type Item = { id: string; title: string; body: string; href: string; done?: boolean };

/** Plain-words version of each setup step, for the moment right after the year starts. */
const FIRST_YEAR_COPY: Record<string, string> = {
  classes: 'Generate every level and arm in one go.',
  subjects: 'Start from the standard list, then adjust.',
  staff: 'Invite your teachers. Each gets an email to sign in.',
  students: 'Add them one at a time or import a spreadsheet.',
  timetable: 'Build the week once classes, subjects and teachers are in.',
};
const FIRST_YEAR_ORDER = ['classes', 'subjects', 'staff', 'students', 'timetable'];

const RETURNING: Item[] = [
  { id: 'timetable', title: 'Check this term’s timetables', body: 'Carry last term’s over or build fresh ones.', href: '/dashboard/school/timetables' },
  { id: 'classes', title: 'Review classes and class teachers', body: 'New arms, moved teachers, anyone repeating.', href: '/dashboard/school/courses' },
  { id: 'fees', title: 'Bill the new year', body: 'Fee plans and the first term’s invoices.', href: '/dashboard/school/bursary/plans' },
];

/**
 * Shown the moment a school year starts. A school's first year gets its setup path
 * (live progress, one clear next step); a returning school gets the usual start-of-year checks.
 */
export function WhatsNext({ name, summary, firstYear }: { name: string; summary: string; firstYear: boolean }) {
  const { steps } = useSchoolSetupProgress();

  const items: Item[] = firstYear
    ? FIRST_YEAR_ORDER.map((id) => steps.find((s) => s.id === id))
        .filter((s): s is NonNullable<typeof s> => !!s)
        .map((s) => ({ id: s.id, title: s.title, body: FIRST_YEAR_COPY[s.id] ?? s.description, href: s.href, done: s.done }))
    : RETURNING;

  const current = items.find((i) => !i.done) ?? null;
  const doneCount = items.filter((i) => i.done).length;

  return (
    <motion.div
      key="done"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE }}
      className="mx-auto max-w-xl pt-6"
    >
      <div className="text-center">
        <DrawCheck size={52} className="mx-auto" />
        <motion.h1
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.4, ease: EASE }}
          className="mt-4 text-3xl font-semibold tracking-tight"
          style={{ fontFamily: 'var(--font-heading)' }}
        >
          {name} has started
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.35, duration: 0.4 }}
          className="mt-1 text-[var(--light-text-muted)]"
          style={{ fontSize: 'var(--text-body)' }}
        >
          {summary}
        </motion.p>
      </div>

      <div className="mt-8 flex items-baseline justify-between px-1">
        <h2 className="font-semibold" style={{ fontSize: 'var(--text-card-title)' }}>
          {firstYear ? 'Get your school running' : 'Before lessons pick up'}
        </h2>
        {firstYear && (
          <span className="tabular-nums text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            {doneCount} of {items.length} done
          </span>
        )}
      </div>

      <ol className="mt-2 overflow-hidden rounded-3xl border border-[var(--light-border)] bg-white">
        {items.map((item, i) => {
          const isCurrent = firstYear && current?.id === item.id;
          return (
            <motion.li
              key={item.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.45 + i * 0.06, duration: 0.35, ease: EASE }}
              className={cn(i > 0 && 'border-t border-[var(--light-border)]')}
            >
              <TransitionLink
                href={item.href}
                className={cn(
                  'group flex items-center gap-4 px-5 py-4 transition-colors',
                  isCurrent ? 'bg-[color-mix(in_srgb,var(--agora-blue)_6%,white)]' : 'hover:bg-[var(--light-surface)]',
                )}
              >
                <span
                  className={cn(
                    'grid h-8 w-8 shrink-0 place-items-center rounded-full tabular-nums',
                    item.done
                      ? 'bg-emerald-50 text-emerald-600'
                      : isCurrent
                        ? 'bg-[var(--agora-blue)] text-white'
                        : 'border border-[var(--light-border)] text-[var(--light-text-muted)]',
                  )}
                  style={{ fontSize: 'var(--text-small)' }}
                >
                  {item.done ? <Check className="h-4 w-4" /> : firstYear ? i + 1 : <ArrowRight className="h-4 w-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cn('block font-medium', item.done ? 'text-[var(--light-text-muted)]' : 'text-[var(--light-text-primary)]')}
                    style={{ fontSize: 'var(--text-body)' }}
                  >
                    {item.title}
                  </span>
                  <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                    {item.done ? 'Done' : item.body}
                  </span>
                </span>
                <ChevronRight
                  className={cn(
                    'h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5',
                    isCurrent ? 'text-[var(--agora-blue)]' : 'text-[var(--light-text-muted)]',
                  )}
                />
              </TransitionLink>
            </motion.li>
          );
        })}
      </ol>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        {firstYear && current && (
          <TransitionLink href={current.href}>
            <Button variant="primary">
              {current.title} <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </TransitionLink>
        )}
        <TransitionLink href={firstYear ? '/dashboard/school/overview' : '/dashboard/school/calendar'}>
          <Button variant="ghost">{firstYear ? 'Go to Overview' : 'Back to Calendar'}</Button>
        </TransitionLink>
      </div>
      {firstYear && (
        <p className="mt-3 text-center text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          Stop whenever you like. The Overview keeps your place.
        </p>
      )}
    </motion.div>
  );
}
