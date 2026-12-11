'use client';

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, CalendarPlus, Pencil, Play, Settings2, Square } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';
import { TransitionLink } from '@/components/ui/PageTransition';
import { Drawer } from '@/components/bursary/Drawer';
import { EditSessionDatesModal, EditTermDatesModal } from '@/components/modals';
import { PermissionResource, PermissionType, useCurrentAdminPermissions } from '@/hooks/usePermissions';
import { useSchoolType } from '@/hooks/useSchoolType';
import {
  useGetYearOverviewQuery,
  type AcademicSession,
  type Term,
  type YearSection,
} from '@/lib/store/api/schoolAdminApi';
import {
  EASE,
  SECTION_LABEL,
  type Section,
  type SectionMoment,
  StateChip,
  type TermState,
  TermWord,
  dateRange,
  day,
  daysBetween,
  nextSessionName,
  sectionMoment,
  shortDate,
  suggestNextStart,
  termStates,
  termWord,
  todayIso,
} from './kit';
import { EndTermSheet, StartTermSheet, UndoEnding, lockTimeLabel } from './sheets';
import { ManageYear } from './ManageYear';

const HERO_BG =
  'repeating-linear-gradient(135deg, rgba(255,255,255,0.03) 0 2px, transparent 2px 14px), radial-gradient(70% 120% at 100% 0%, color-mix(in srgb, var(--agora-blue) 45%, transparent), transparent 60%), linear-gradient(140deg, #0a1a3f 0%, #10306f 70%)';

type Sheet = { kind: 'start' | 'end'; section: Section; term: Term } | null;

/**
 * The school year, at the top of the Calendar: where each section is, how long until the next
 * break, the whole session on one line, and the one action that fits right now.
 */
export function YearHero({ schoolId, onJumpToTerm }: { schoolId: string; onJumpToTerm?: (t: Term) => void }) {
  const { data, isLoading } = useGetYearOverviewQuery({ schoolId });
  const sections = useMemo(() => data?.data?.sections ?? [], [data]);
  const { currentType } = useSchoolType();
  const { hasPermission } = useCurrentAdminPermissions();
  const canWrite = hasPermission(PermissionResource.SESSIONS, PermissionType.WRITE);

  const [picked, setPicked] = useState<Section | null>(null);
  useEffect(() => {
    if (!sections.length) return;
    if (picked && sections.some((s) => s.schoolType === picked)) return;
    const preferred = sections.find((s) => s.schoolType === currentType) ?? sections[0];
    setPicked(preferred.schoolType);
  }, [sections, currentType, picked]);

  const [sheet, setSheet] = useState<Sheet>(null);
  const [manage, setManage] = useState(false);

  if (isLoading || !picked) return <div className="h-[268px] animate-pulse rounded-3xl bg-[var(--light-card)]" />;
  if (!sections.length) return null;
  const active = sections.find((s) => s.schoolType === picked)!;
  const nothingYet = sections.every((s) => !s.current);

  if (nothingYet) return <SetUpYear canWrite={canWrite} />;

  return (
    <>
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE }}
        className="relative overflow-hidden rounded-3xl p-5 text-white sm:p-6"
        style={{ background: HERO_BG }}
      >
        {/* Top row: section and session, the tools on the right */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {sections.length > 1 ? (
              <div className="inline-flex rounded-full bg-white/10 p-0.5">
                {sections.map((s) => (
                  <button
                    key={s.schoolType}
                    type="button"
                    onClick={() => setPicked(s.schoolType)}
                    className={cn('relative rounded-full px-3 py-1 font-medium transition-colors', picked === s.schoolType ? 'text-[#0a1a3f]' : 'text-white/70 hover:text-white')}
                    style={{ fontSize: 'var(--text-tiny)' }}
                  >
                    {picked === s.schoolType && (
                      <motion.span layoutId="year-hero-section" className="absolute inset-0 rounded-full bg-white" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />
                    )}
                    <span className="relative">{SECTION_LABEL[s.schoolType]}</span>
                  </button>
                ))}
              </div>
            ) : (
              <span className="font-semibold uppercase tracking-[0.14em] text-white/70" style={{ fontSize: 'var(--text-tiny)' }}>
                {SECTION_LABEL[active.schoolType]}
              </span>
            )}
            {active.current && (
              <span className="text-white/60" style={{ fontSize: 'var(--text-tiny)' }}>
                {active.current.name} · {dateRange(active.current.startDate, active.current.endDate)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setManage(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 font-medium text-white/90 transition hover:bg-white/20"
            style={{ fontSize: 'var(--text-tiny)' }}
          >
            <Settings2 className="h-3.5 w-3.5" /> Manage year
          </button>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={active.schoolType}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE } }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }}
          >
            <Headline
              data={active}
              schoolId={schoolId}
              canWrite={canWrite}
              onStart={(term) => setSheet({ kind: 'start', section: active.schoolType, term })}
              onEnd={(term) => setSheet({ kind: 'end', section: active.schoolType, term })}
            />
            {active.current && <SessionLine session={active.current} onJump={onJumpToTerm} />}
          </motion.div>
        </AnimatePresence>
      </motion.section>

      <StartTermSheet
        open={sheet?.kind === 'start'}
        onClose={() => setSheet(null)}
        schoolId={schoolId}
        section={sheet?.section ?? picked}
        term={sheet?.kind === 'start' ? sheet.term : null}
        sections={sections}
      />
      <EndTermSheet
        open={sheet?.kind === 'end'}
        onClose={() => setSheet(null)}
        schoolId={schoolId}
        section={sheet?.section ?? picked}
        term={sheet?.kind === 'end' ? sheet.term : null}
        sections={sections}
      />
      <ManageYear
        open={manage}
        onClose={() => setManage(false)}
        schoolId={schoolId}
        sections={sections}
        initial={picked}
        canWrite={canWrite}
        onStart={(section, term) => setSheet({ kind: 'start', section, term })}
        onEnd={(section, term) => setSheet({ kind: 'end', section, term })}
      />
    </>
  );
}

// ------------------------------------------------------------------ headline

function Headline({
  data,
  schoolId,
  canWrite,
  onStart,
  onEnd,
}: {
  data: YearSection;
  schoolId: string;
  canWrite: boolean;
  onStart: (t: Term) => void;
  onEnd: (t: Term) => void;
}) {
  const moment = sectionMoment(data.current);
  const word = termWord(data.schoolType);
  const nextYear = nextSessionName(data.current?.name, suggestNextStart(data.current).start);
  const big = headlineFor(moment, data.current, word, nextYear);

  return (
    <div className="mt-6 flex flex-wrap items-end justify-between gap-5">
      <div className="flex min-w-0 items-center gap-5">
        {big.ring !== null && <Countdown value={big.count} unit={big.unit} progress={big.ring} />}
        <div className="min-w-0">
          <p className="text-white/60" style={{ fontSize: 'var(--text-small)' }}>{big.eyebrow}</p>
          <h2 className="truncate font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)', fontSize: 'clamp(1.6rem, 2.4vw, 2.25rem)', lineHeight: 1.1 }}>
            {big.title}
          </h2>
          {big.note && <p className="mt-1 text-white/70" style={{ fontSize: 'var(--text-small)' }}>{big.note}</p>}
        </div>
      </div>
      {canWrite && (
        <div className="flex flex-wrap items-center gap-2">
          {moment.kind === 'running' && moment.term.endingAt && <UndoEnding schoolId={schoolId} term={moment.term} tone="dark" />}
          {moment.kind === 'running' && !moment.term.endingAt && (
            <HeroButton onClick={() => onEnd(moment.term)} quiet>
              <Square className="h-3.5 w-3.5" /> End {moment.term.name}
            </HeroButton>
          )}
          {moment.kind === 'break' && (
            <HeroButton onClick={() => onStart(moment.next)}>
              <Play className="h-3.5 w-3.5" /> Start {moment.next.name}
            </HeroButton>
          )}
          {(moment.kind === 'yearEnd' || moment.kind === 'empty') && (
            <TransitionLink href={`/dashboard/school/school-year/new?section=${data.schoolType}`}>
              <HeroButton>
                <CalendarPlus className="h-3.5 w-3.5" /> {moment.kind === 'empty' ? 'Set up this year' : `Start ${nextYear}`}
              </HeroButton>
            </TransitionLink>
          )}
        </div>
      )}
    </div>
  );
}

function headlineFor(moment: SectionMoment, session: AcademicSession | null, word: string, nextYear: string) {
  const today = todayIso();
  switch (moment.kind) {
    case 'running': {
      const t = moment.term;
      const len = Math.max(1, daysBetween(t.startDate, t.endDate));
      const left = daysBetween(today, t.endDate);
      const halfTerm = t.halfTermStart && day(t.halfTermStart) > today ? daysBetween(today, t.halfTermStart) : null;
      const exams = t.examStart && day(t.examStart) > today ? daysBetween(today, t.examStart) : null;
      const note = t.endingAt
        ? `Set to end. Lessons stop when it locks, ${lockTimeLabel(t.endingAt)}.`
        : t.isPastEndDate || left < 0
          ? `Planned to end ${shortDate(t.endDate)}. End it when classes stop.`
          : t.isInExamPeriod
            ? 'Exams are on.'
            : halfTerm !== null && (exams === null || halfTerm < exams)
              ? `Half-term break in ${halfTerm} day${halfTerm === 1 ? '' : 's'}`
              : exams !== null
                ? `Exams start in ${exams} day${exams === 1 ? '' : 's'}`
                : `Ends ${shortDate(t.endDate, true)}`;
      return {
        eyebrow: t.currentWeek && t.totalWeeks ? `Week ${t.currentWeek} of ${t.totalWeeks}` : 'In session',
        title: t.name,
        note,
        count: Math.max(0, left),
        unit: left === 1 ? 'day left' : 'days left',
        ring: Math.min(1, Math.max(0, daysBetween(t.startDate, today) / len)),
      };
    }
    case 'break': {
      const from = moment.paused ? day(moment.paused.endDate) < today ? moment.paused.endDate : today : session?.startDate ?? today;
      const len = Math.max(1, daysBetween(from, moment.next.startDate));
      return {
        eyebrow: 'On holiday',
        title: `${moment.next.name} next`,
        note:
          moment.daysToNext > 0
            ? `Planned to start ${shortDate(moment.next.startDate, true)}`
            : `Was planned to start ${shortDate(moment.next.startDate)}. Start it when classes resume.`,
        count: Math.max(0, moment.daysToNext),
        unit: moment.daysToNext === 1 ? 'day to go' : 'days to go',
        ring: Math.min(1, Math.max(0, 1 - moment.daysToNext / len)),
      };
    }
    case 'yearEnd':
      return { eyebrow: `${session?.name} is done`, title: `Ready for ${nextYear}`, note: `Promote students and set the new ${word} dates in one go.`, count: 0, unit: '', ring: null };
    default:
      return { eyebrow: 'Not set up', title: 'No session yet', note: `Set up the session and its ${word}s.`, count: 0, unit: '', ring: null };
  }
}

function Countdown({ value, unit, progress }: { value: number; unit: string; progress: number }) {
  const reduce = useReducedMotion();
  const size = 92;
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="url(#year-ring)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={reduce ? false : { strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - progress) }}
          transition={{ duration: 1.2, ease: EASE, delay: 0.15 }}
        />
        <defs>
          <linearGradient id="year-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7dd3fc" />
            <stop offset="100%" stopColor="#ffffff" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="tabular-nums font-semibold leading-none" style={{ fontFamily: 'var(--font-heading)', fontSize: '1.6rem' }}>{value}</p>
          <p className="mt-0.5 text-white/60" style={{ fontSize: '0.62rem' }}>{unit}</p>
        </div>
      </div>
    </div>
  );
}

function HeroButton({ children, onClick, quiet }: { children: React.ReactNode; onClick?: () => void; quiet?: boolean }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.97 }}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-semibold transition-colors',
        quiet ? 'bg-white/10 text-white ring-1 ring-inset ring-white/25 hover:bg-white/15' : 'bg-white text-[#0a1a3f] hover:bg-sky-50',
      )}
      style={{ fontSize: 'var(--text-small)' }}
    >
      {children}
    </motion.button>
  );
}

// ------------------------------------------------------------------ the session on one line

const SEGMENT: Record<TermState, string> = {
  done: 'bg-white/35',
  running: 'bg-white/15',
  paused: 'bg-amber-300/60',
  next: 'border border-dashed border-white/45 bg-white/[0.04]',
  later: 'border border-dashed border-white/20',
};

function SessionLine({ session, onJump }: { session: AcademicSession; onJump?: (t: Term) => void }) {
  const reduce = useReducedMotion();
  const states = termStates(session);
  const terms = [...session.terms].sort((a, b) => a.number - b.number);
  const start = day(session.startDate);
  const total = Math.max(1, daysBetween(start, session.endDate));
  const pct = (d: string) => Math.min(100, Math.max(0, (daysBetween(start, d) / total) * 100));
  const today = todayIso();
  const todayPct = today >= start && today <= day(session.endDate) ? pct(today) : null;

  const months = useMemo(() => {
    const out: { label: string; at: number }[] = [];
    const d = new Date(start);
    d.setDate(1);
    d.setMonth(d.getMonth() + 1);
    while (day(d) < day(session.endDate)) {
      out.push({ label: d.toLocaleDateString('en-GB', { month: 'short' }), at: pct(day(d)) });
      d.setMonth(d.getMonth() + 1);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, session.endDate]);

  const marks = terms.flatMap((t) =>
    [
      t.halfTermStart && t.halfTermEnd && { key: `${t.id}-h`, from: t.halfTermStart, to: t.halfTermEnd, tone: 'bg-sky-300', label: `Half-term · ${dateRange(t.halfTermStart, t.halfTermEnd)}` },
      t.midtermStart && t.midtermEnd && { key: `${t.id}-m`, from: t.midtermStart, to: t.midtermEnd, tone: 'bg-amber-300', label: `Midterm tests · ${dateRange(t.midtermStart, t.midtermEnd)}` },
      t.examStart && t.examEnd && { key: `${t.id}-e`, from: t.examStart, to: t.examEnd, tone: 'bg-rose-300', label: `Exams · ${dateRange(t.examStart, t.examEnd)}` },
    ].filter(Boolean) as { key: string; from: string; to: string; tone: string; label: string }[],
  );
  const kinds = new Set(marks.map((m) => m.tone));

  return (
    <div className="mt-7">
      <div className="relative h-16">
        {/* Rail */}
        <div className="absolute inset-x-0 top-[22px] h-px bg-white/15" />

        {terms.map((t, i) => {
          const st = states.get(t.id) ?? 'next';
          const left = pct(t.startDate);
          const width = Math.max(1.5, pct(t.endDate) - left);
          const fill = st === 'running' ? Math.min(1, Math.max(0.02, daysBetween(t.startDate, today) / Math.max(1, daysBetween(t.startDate, t.endDate)))) : 0;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onJump?.(t)}
              className="group absolute top-0 h-full text-left"
              style={{ left: `${left}%`, width: `${width}%` }}
              title={`${t.name} · ${dateRange(t.startDate, t.endDate)}${onJump ? ' — show on calendar' : ''}`}
            >
              <motion.span
                className={cn('absolute inset-x-0 top-4 block h-3.5 origin-left rounded-full transition-[filter] group-hover:brightness-125', SEGMENT[st])}
                initial={reduce ? false : { scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 1 }}
                transition={{ duration: 0.6, delay: 0.1 + i * 0.08, ease: EASE }}
              >
                {st === 'running' && (
                  <motion.span
                    className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-sky-300 to-white"
                    initial={reduce ? false : { width: 0 }}
                    animate={{ width: `${fill * 100}%` }}
                    transition={{ duration: 1.1, delay: 0.45, ease: EASE }}
                  />
                )}
              </motion.span>
              <span className="absolute inset-x-0 top-[38px] block truncate pr-1">
                <span className={cn('font-medium', st === 'running' ? 'text-white' : 'text-white/70 group-hover:text-white')} style={{ fontSize: 'var(--text-tiny)' }}>
                  {t.name}
                </span>
              </span>
            </button>
          );
        })}

        {/* Half-term, midterm and exam windows, drawn on the rail above their term */}
        {marks.map((m, i) => (
          <motion.span
            key={m.key}
            title={m.label}
            className={cn('absolute top-[9px] h-1 rounded-full', m.tone)}
            style={{ left: `${pct(m.from)}%`, width: `max(4px, ${pct(m.to) - pct(m.from)}%)` }}
            initial={reduce ? false : { opacity: 0, y: -3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 + i * 0.04 }}
          />
        ))}

        {/* Today */}
        {todayPct !== null && (
          <motion.div
            className="pointer-events-none absolute -top-3 bottom-5 w-0"
            style={{ left: `${todayPct}%` }}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.9 }}
          >
            <span className="absolute -top-1 left-0 -translate-x-1/2 -translate-y-full rounded-full bg-white px-1.5 py-px font-semibold text-[#0a1a3f]" style={{ fontSize: '0.6rem' }}>
              Today
            </span>
            <span className="absolute inset-y-0 left-0 w-0.5 -translate-x-1/2 rounded-full bg-white" />
          </motion.div>
        )}
      </div>

      {/* Months */}
      <div className="relative mt-1 h-4 border-t border-white/10">
        {months.map((m) => (
          <span key={m.label + m.at} className="absolute top-1 -translate-x-1/2 text-white/40" style={{ left: `${m.at}%`, fontSize: '0.62rem' }}>
            {m.label}
          </span>
        ))}
      </div>

      {kinds.size > 0 && (
        <div className="mt-3 flex flex-wrap gap-3 text-white/60" style={{ fontSize: '0.68rem' }}>
          {kinds.has('bg-sky-300') && <Legend tone="bg-sky-300">Half-term</Legend>}
          {kinds.has('bg-amber-300') && <Legend tone="bg-amber-300">Midterm tests</Legend>}
          {kinds.has('bg-rose-300') && <Legend tone="bg-rose-300">Exams</Legend>}
        </div>
      )}
    </div>
  );
}

function Legend({ tone, children }: { tone: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn('h-1 w-3 rounded-full', tone)} />
      {children}
    </span>
  );
}

// ------------------------------------------------------------------ first year

function SetUpYear({ canWrite }: { canWrite: boolean }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE }}
      className="flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6 text-white"
      style={{ background: HERO_BG }}
    >
      <div>
        <p className="font-semibold uppercase tracking-[0.14em] text-white/60" style={{ fontSize: 'var(--text-tiny)' }}>School year</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>Set up your school year</h2>
        <p className="mt-1 max-w-md text-white/70" style={{ fontSize: 'var(--text-small)' }}>
          Name the session and check the term dates we suggest. Timetables, fees and this calendar all follow it.
        </p>
      </div>
      {canWrite && (
        <TransitionLink href="/dashboard/school/school-year/new">
          <HeroButton>
            Set up this year <ArrowRight className="h-3.5 w-3.5" />
          </HeroButton>
        </TransitionLink>
      )}
    </motion.section>
  );
}
