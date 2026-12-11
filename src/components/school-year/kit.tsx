'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';
import type { AcademicSession, Term } from '@/lib/store/api/schoolAdminApi';
import { formatDateISO, parseLocalDate, suggestSessionEndDate } from '@/lib/academic/termSession';

export const EASE = [0.22, 1, 0.36, 1] as const;

export type Section = 'PRIMARY' | 'SECONDARY' | 'TERTIARY';

export const SECTION_LABEL: Record<Section, string> = {
  PRIMARY: 'Primary',
  SECONDARY: 'Secondary',
  TERTIARY: 'Tertiary',
};

export const termWord = (s: Section) => (s === 'TERTIARY' ? 'semester' : 'term');
export const TermWord = (s: Section) => (s === 'TERTIARY' ? 'Semester' : 'Term');
export const termCountFor = (s: Section) => (s === 'TERTIARY' ? 2 : 3);
export const ordinal = (n: number) => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);

// ------------------------------------------------------------------ dates

const DAY = 86_400_000;

export function day(d: string | Date) {
  return typeof d === 'string' ? d.slice(0, 10) : formatDateISO(d);
}

export function todayIso() {
  return formatDateISO(new Date());
}

export function daysBetween(a: string, b: string) {
  return Math.round((parseLocalDate(day(b)).getTime() - parseLocalDate(day(a)).getTime()) / DAY);
}

export function addDaysIso(d: string, n: number) {
  const x = parseLocalDate(day(d));
  x.setDate(x.getDate() + n);
  return formatDateISO(x);
}

export function shortDate(d: string | Date, withYear = false) {
  return parseLocalDate(day(d)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(withYear ? { year: 'numeric' } : {}),
  });
}

export function dateRange(a: string, b: string) {
  const sameYear = day(a).slice(0, 4) === day(b).slice(0, 4);
  return `${shortDate(a, !sameYear)} – ${shortDate(b, true)}`;
}

export function weeks(a: string, b: string) {
  return Math.max(1, Math.round(daysBetween(a, b) / 7));
}

/** The Monday on or after a date. */
function mondayOnOrAfter(d: Date) {
  const x = new Date(d);
  while (x.getDay() !== 1) x.setDate(x.getDate() + 1);
  return x;
}

/** "2026/2027" → "2027/2028"; anything else → a name from the start date. */
export function nextSessionName(previous: string | null | undefined, start: string) {
  const m = previous?.match(/^(\d{4})\/(\d{4})$/);
  if (m) return `${Number(m[1]) + 1}/${Number(m[2]) + 1}`;
  const y = parseLocalDate(start).getFullYear();
  return `${y}/${y + 1}`;
}

/** A typical start for the next session: the second Monday of September after the last one. */
export function suggestNextStart(previous: AcademicSession | null | undefined) {
  let year: number;
  if (previous) {
    year = parseLocalDate(day(previous.endDate)).getFullYear();
    if (parseLocalDate(day(previous.endDate)).getMonth() >= 8) year += 1;
  } else {
    const now = new Date();
    year = now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1;
  }
  const firstMonday = mondayOnOrAfter(new Date(year, 8, 1));
  firstMonday.setDate(firstMonday.getDate() + 7);
  const start = formatDateISO(firstMonday);
  return { start, end: suggestSessionEndDate(start) };
}

export type TermDates = { number: number; startDate: string; endDate: string };

/**
 * A typical Nigerian calendar inside the session: Christmas and Easter breaks for three terms,
 * a February break for two semesters. Always inside the session and in order.
 */
export function suggestTermDates(start: string, end: string, count: number): TermDates[] {
  const s = parseLocalDate(start);
  const y0 = s.getFullYear();
  const y1 = y0 + 1;
  const clamp = (d: Date) => {
    const iso = formatDateISO(d);
    return iso < start ? start : iso > end ? end : iso;
  };
  let plan: TermDates[];
  if (count === 2) {
    plan = [
      { number: 1, startDate: start, endDate: clamp(new Date(y1, 1, 13)) },
      { number: 2, startDate: clamp(mondayOnOrAfter(new Date(y1, 2, 2))), endDate: end },
    ];
  } else {
    plan = [
      { number: 1, startDate: start, endDate: clamp(new Date(y0, 11, 18)) },
      { number: 2, startDate: clamp(mondayOnOrAfter(new Date(y1, 0, 5))), endDate: clamp(new Date(y1, 3, 2)) },
      { number: 3, startDate: clamp(mondayOnOrAfter(new Date(y1, 3, 20))), endDate: end },
    ];
  }
  // If the session is unusual, fall back to equal parts so the plan always makes sense.
  const ordered = plan.every((t, i) => t.startDate < t.endDate && (i === 0 || plan[i - 1].endDate < t.startDate));
  if (ordered) return plan;
  const total = daysBetween(start, end);
  return Array.from({ length: count }, (_, i) => ({
    number: i + 1,
    startDate: i === 0 ? start : addDaysIso(start, Math.round((total * i) / count) + 1),
    endDate: i === count - 1 ? end : addDaysIso(start, Math.round((total * (i + 1)) / count)),
  }));
}

export function termDatesProblem(terms: TermDates[], start: string, end: string, word: string): string | null {
  for (let i = 0; i < terms.length; i++) {
    const t = terms[i];
    const label = `${ordinal(t.number)} ${word}`;
    if (!t.startDate || !t.endDate) return `${label}: pick both dates.`;
    if (t.startDate >= t.endDate) return `${label} must end after it starts.`;
    if (t.startDate < start || t.endDate > end) return `${label} must fall inside the session.`;
    if (i > 0 && terms[i - 1].endDate >= t.startDate) return `${label} must start after the ${ordinal(terms[i - 1].number)} ends.`;
  }
  return null;
}

// ------------------------------------------------------------------ term states

export type TermState = 'done' | 'running' | 'paused' | 'next' | 'later';

/** How a term reads on the page: finished, running, ended early (can continue), next, later. */
export function termStates(session: AcademicSession | null | undefined): Map<string, TermState> {
  const map = new Map<string, TermState>();
  if (!session) return map;
  const today = todayIso();
  let nextGiven = false;
  for (const t of [...session.terms].sort((a, b) => a.number - b.number)) {
    if (t.status === 'ACTIVE') map.set(t.id, 'running');
    else if (t.status === 'COMPLETED') map.set(t.id, day(t.endDate) > today ? 'paused' : 'done');
    else {
      map.set(t.id, nextGiven ? 'later' : 'next');
      nextGiven = true;
    }
  }
  return map;
}

export type SectionMoment =
  | { kind: 'empty' }
  | { kind: 'running'; term: Term }
  | { kind: 'break'; next: Term; daysToNext: number; paused?: Term }
  | { kind: 'yearEnd'; paused?: Term };

/** Where a section is right now, which decides the one action the page offers. */
export function sectionMoment(session: AcademicSession | null | undefined): SectionMoment {
  if (!session || !session.terms?.length) return { kind: 'empty' };
  const states = termStates(session);
  const terms = [...session.terms].sort((a, b) => a.number - b.number);
  const running = terms.find((t) => states.get(t.id) === 'running');
  if (running) return { kind: 'running', term: running };
  const paused = terms.filter((t) => states.get(t.id) === 'paused').pop();
  const next = terms.find((t) => states.get(t.id) === 'next');
  if (next) return { kind: 'break', next, daysToNext: daysBetween(todayIso(), next.startDate), paused };
  return { kind: 'yearEnd', paused };
}

// ------------------------------------------------------------------ the term track

const STATE_STYLE: Record<TermState, string> = {
  done: 'bg-slate-300',
  running: 'bg-[color-mix(in_srgb,var(--agora-blue)_18%,white)]',
  paused: 'bg-amber-200',
  next: 'border border-dashed border-[color-mix(in_srgb,var(--agora-blue)_45%,white)] bg-[color-mix(in_srgb,var(--agora-blue)_5%,white)]',
  later: 'border border-dashed border-slate-300 bg-white',
};

/**
 * The year at a glance: one bar per term, sized by its length, with the running term filling up
 * to today. Breaks between terms show as gaps.
 */
export function TermTrack({
  terms,
  states,
  height = 10,
  delay = 0,
  className,
}: {
  terms: { id: string; startDate: string; endDate: string }[];
  states?: Map<string, TermState>;
  height?: number;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const today = todayIso();
  const total = terms.reduce((n, t) => n + Math.max(1, daysBetween(t.startDate, t.endDate)), 0) || 1;
  return (
    <div className={cn('flex w-full items-center gap-1.5', className)}>
      {terms.map((t, i) => {
        const len = Math.max(1, daysBetween(t.startDate, t.endDate));
        const state = states?.get(t.id) ?? 'next';
        const progress =
          state === 'running' ? Math.min(1, Math.max(0.02, daysBetween(t.startDate, today) / len)) : state === 'done' ? 1 : 0;
        return (
          <motion.div
            key={t.id}
            layout
            className={cn('relative rounded-full', state !== 'running' && 'overflow-hidden', STATE_STYLE[state])}
            style={{ flexGrow: len / total, flexBasis: 0, height, minWidth: 24 }}
            initial={reduce ? false : { opacity: 0, scaleX: 0.6 }}
            animate={{ opacity: 1, scaleX: 1 }}
            transition={{ duration: 0.5, delay: delay + i * 0.07, ease: EASE }}
          >
            {state === 'running' && (
              <motion.div
                className="absolute inset-y-0 left-0 rounded-full bg-[var(--agora-blue)]"
                initial={reduce ? false : { width: 0 }}
                animate={{ width: `${progress * 100}%` }}
                transition={{ duration: 1.1, delay: delay + 0.25, ease: EASE }}
              >
                <span className="absolute right-0 top-1/2 h-3.5 w-3.5 -translate-y-1/2 translate-x-1/2 rounded-full border-2 border-white bg-[var(--agora-blue)] shadow-[0_0_0_4px_color-mix(in_srgb,var(--agora-blue)_18%,transparent)]" />
              </motion.div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}

export function StateChip({ state, children }: { state: TermState; children: React.ReactNode }) {
  const tone: Record<TermState, string> = {
    done: 'bg-slate-100 text-slate-600',
    running: 'bg-[color-mix(in_srgb,var(--agora-blue)_12%,white)] text-[var(--agora-blue)]',
    paused: 'bg-amber-50 text-amber-700',
    next: 'bg-white text-[var(--agora-blue)] ring-1 ring-inset ring-[color-mix(in_srgb,var(--agora-blue)_30%,white)]',
    later: 'bg-white text-slate-500 ring-1 ring-inset ring-slate-200',
  };
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 font-medium', tone[state])} style={{ fontSize: 'var(--text-tiny)' }}>
      {state === 'running' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />}
      {children}
    </span>
  );
}

/** Ticked/unticked card used for "also do this for the other section" choices. */
export function ToggleCard({
  checked,
  disabled,
  onChange,
  title,
  detail,
  reason,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
  title: React.ReactNode;
  detail?: React.ReactNode;
  reason?: React.ReactNode;
}) {
  return (
    <motion.button
      type="button"
      layout
      disabled={disabled}
      onClick={() => onChange(!checked)}
      whileTap={disabled ? undefined : { scale: 0.99 }}
      aria-pressed={checked}
      className={cn(
        'flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors',
        disabled
          ? 'cursor-not-allowed border-[var(--light-border)] bg-[var(--light-card)] opacity-70'
          : checked
            ? 'border-[var(--agora-blue)] bg-[color-mix(in_srgb,var(--agora-blue)_5%,white)]'
            : 'border-[var(--light-border)] bg-white hover:border-slate-300',
      )}
    >
      <span
        className={cn(
          'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-colors',
          checked && !disabled ? 'border-[var(--agora-blue)] bg-[var(--agora-blue)] text-white' : 'border-slate-300 bg-white',
        )}
      >
        {checked && !disabled && (
          <motion.svg viewBox="0 0 16 16" className="h-3.5 w-3.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}>
            <motion.path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.25 }} />
          </motion.svg>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold" style={{ fontSize: 'var(--text-body)' }}>{title}</span>
        {detail && (
          <span className="mt-0.5 block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            {detail}
          </span>
        )}
        {disabled && reason && (
          <span className="mt-1 block text-amber-700" style={{ fontSize: 'var(--text-tiny)' }}>
            {reason}
          </span>
        )}
      </span>
    </motion.button>
  );
}
