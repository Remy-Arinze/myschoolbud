'use client';

import { Segmented } from '@/components/ui/Segmented';
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, CalendarPlus, Check, Loader2, Pencil, Play, Plus, Square, Sun } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';
import { Drawer } from '@/components/bursary/Drawer';
import { UndoEnding } from './sheets';
import { TransitionLink } from '@/components/ui/PageTransition';
import { EditSessionDatesModal, EditTermDatesModal } from '@/components/modals';
import type { TermEditFocus } from '@/components/settings/termsSessionHelpers';
import {
  useCreateTermMutation,
  type AcademicSession,
  type Term,
  type YearSection,
} from '@/lib/store/api/schoolAdminApi';
import {
  EASE,
  SECTION_LABEL,
  type Section,
  type TermState,
  TermWord,
  addDaysIso,
  dateRange,
  day,
  daysBetween,
  nextSessionName,
  ordinal,
  sectionMoment,
  shortDate,
  suggestNextStart,
  suggestTermDates,
  termCountFor,
  termStates,
  termWord,
  todayIso,
  weeks,
} from './kit';

type Props = {
  open: boolean;
  onClose: () => void;
  schoolId: string;
  sections: YearSection[];
  initial: Section;
  canWrite: boolean;
  onStart: (section: Section, t: Term) => void;
  onEnd: (section: Section, t: Term) => void;
};

export function ManageYear({ open, onClose, schoolId, sections, initial, canWrite, onStart, onEnd }: Props) {
  const [tab, setTab] = useState<Section>(initial);
  useEffect(() => {
    if (open) setTab(initial);
  }, [open, initial]);
  const [editTerm, setEditTerm] = useState<{ term: Term; session: AcademicSession; focus: TermEditFocus } | null>(null);
  const [editSession, setEditSession] = useState<AcademicSession | null>(null);
  const data = sections.find((s) => s.schoolType === tab) ?? sections[0];
  if (!data) return null;

  return (
    <>
      <Drawer open={open} onClose={onClose} width={560} title="School year">
        <div className="flex min-h-full flex-col">
          {sections.length > 1 && (
            <div className="sticky top-0 z-10 border-b border-[var(--light-border)] bg-white/90 px-5 py-3 backdrop-blur-md">
              <Segmented
                aria-label="Section"
                value={tab}
                onChange={setTab}
                options={sections.map((s) => ({ value: s.schoolType, label: SECTION_LABEL[s.schoolType] }))}
              />
            </div>
          )}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={data.schoolType}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0, transition: { duration: 0.28, ease: EASE } }}
              exit={{ opacity: 0, x: -16, transition: { duration: 0.14 } }}
              className="flex-1"
            >
              <SectionPanel
                data={data}
                schoolId={schoolId}
                canWrite={canWrite}
                onEditTerm={(term, session, focus) => setEditTerm({ term, session, focus })}
                onEditSession={setEditSession}
              />
            </motion.div>
          </AnimatePresence>

          {canWrite && (
            <ActionBar
              data={data}
              schoolId={schoolId}
              onStart={(t) => {
                onClose();
                onStart(data.schoolType, t);
              }}
              onEnd={(t) => {
                onClose();
                onEnd(data.schoolType, t);
              }}
            />
          )}
        </div>
      </Drawer>

      {editTerm && (
        <EditTermDatesModal
          isOpen
          onClose={() => setEditTerm(null)}
          term={editTerm.term}
          session={editTerm.session}
          schoolId={schoolId}
          termLabel={TermWord(data.schoolType)}
          initialFocus={editTerm.focus}
        />
      )}
      {editSession && (
        <EditSessionDatesModal isOpen onClose={() => setEditSession(null)} session={editSession} schoolId={schoolId} termLabel={TermWord(data.schoolType)} />
      )}
    </>
  );
}

// ------------------------------------------------------------------ one section

function SectionPanel({
  data,
  schoolId,
  canWrite,
  onEditTerm,
  onEditSession,
}: {
  data: YearSection;
  schoolId: string;
  canWrite: boolean;
  onEditTerm: (t: Term, s: AcademicSession, focus: TermEditFocus) => void;
  onEditSession: (s: AcademicSession) => void;
}) {
  const session = data.current;
  const word = termWord(data.schoolType);
  if (!session) {
    return (
      <div className="p-6 text-center">
        <p className="font-semibold" style={{ fontFamily: 'var(--font-heading)', fontSize: '1.2rem' }}>No session yet</p>
        <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>Set up {SECTION_LABEL[data.schoolType]}&apos;s first year and its {word}s.</p>
      </div>
    );
  }
  const terms = [...session.terms].sort((a, b) => a.number - b.number);
  const states = termStates(session);
  const today = todayIso();
  const total = Math.max(1, daysBetween(session.startDate, session.endDate));
  const gone = Math.min(total, Math.max(0, daysBetween(session.startDate, today)));
  const schoolWeeks = terms.reduce((n, t) => n + weeks(t.startDate, t.endDate), 0);
  const weeksDone = terms.reduce((n, t) => {
    const st = states.get(t.id);
    if (st === 'done') return n + weeks(t.startDate, t.endDate);
    if (st === 'running' || st === 'paused') return n + Math.min(weeks(t.startDate, t.endDate), Math.max(0, Math.floor(daysBetween(t.startDate, today) / 7)));
    return n;
  }, 0);

  return (
    <div className="space-y-6 p-5">
      {/* Session card */}
      <div className="rounded-2xl border border-[var(--light-border)] bg-white p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-semibold uppercase tracking-[0.12em] text-[var(--light-text-muted)]" style={{ fontSize: '0.64rem' }}>{SECTION_LABEL[data.schoolType]} session</p>
            <p className="mt-0.5 font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)', fontSize: '1.9rem', lineHeight: 1.1 }}>{session.name}</p>
          </div>
          {canWrite && (
            <button
              type="button"
              onClick={() => onEditSession(session)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--light-border)] bg-white px-3 py-1.5 font-medium text-[var(--light-text-secondary)] transition hover:border-[var(--agora-blue)] hover:text-[var(--agora-blue)]"
              style={{ fontSize: 'var(--text-tiny)' }}
            >
              <Pencil className="h-3 w-3" /> {dateRange(session.startDate, session.endDate)}
            </button>
          )}
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--light-card)]">
          <motion.div className="h-full rounded-full bg-[var(--agora-blue)]" initial={{ width: 0 }} animate={{ width: `${(gone / total) * 100}%` }} transition={{ duration: 1, ease: EASE, delay: 0.1 }} />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          <Stat label="Through the year" value={`${Math.round((gone / total) * 100)}%`} />
          <Stat label="School weeks" value={`${weeksDone}/${schoolWeeks}`} />
          <Stat label={`${TermWord(data.schoolType)}s planned`} value={`${terms.length}/${termCountFor(data.schoolType)}`} warn={terms.length < termCountFor(data.schoolType)} />
        </div>
      </div>

      {canWrite && terms.length < termCountFor(data.schoolType) && <MissingTerms schoolId={schoolId} session={session} section={data.schoolType} terms={terms} />}

      {/* Term timeline */}
      <ol className="relative">
        {terms.map((t, i) => {
          const st = states.get(t.id)!;
          const next = terms[i + 1];
          const gap = next ? daysBetween(t.endDate, next.startDate) - 1 : null;
          return (
            <motion.li
              key={t.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0, transition: { delay: 0.05 + i * 0.07, duration: 0.3, ease: EASE } }}
              className="relative pl-10"
            >
              {next && <span className="absolute bottom-0 left-[13px] top-8 w-0.5 rounded-full bg-[var(--light-border)]" />}
              <Node state={st} />
              <TermCard term={t} state={st} session={session} canWrite={canWrite} word={word} onEdit={(focus) => onEditTerm(t, session, focus)} />
              {gap !== null && next && (
                <BreakLine
                  gap={gap}
                  prev={t}
                  next={next}
                  fix={canWrite ? (next.status !== 'COMPLETED' && next.status !== 'ARCHIVED' ? next : t.status !== 'COMPLETED' && t.status !== 'ARCHIVED' ? t : null) : null}
                  onFix={(term) => onEditTerm(term, session, 'dates')}
                />
              )}
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-xl bg-[var(--light-card)] px-3 py-2">
      <p className={cn('font-semibold tabular-nums', warn && 'text-amber-600')} style={{ fontFamily: 'var(--font-heading)', fontSize: '1.15rem' }}>{value}</p>
      <p className="text-[var(--light-text-muted)]" style={{ fontSize: '0.66rem' }}>{label}</p>
    </div>
  );
}

function Node({ state }: { state: TermState }) {
  return (
    <span className="absolute left-0 top-3 grid h-7 w-7 place-items-center">
            <span
        className={cn(
          'relative grid h-7 w-7 place-items-center rounded-full border-2',
          state === 'done' && 'border-emerald-500 bg-emerald-500 text-white',
          state === 'running' && 'border-[var(--agora-blue)] bg-[var(--agora-blue)] text-white',
          state === 'paused' && 'border-amber-400 bg-amber-50 text-amber-600',
          state === 'next' && 'border-[var(--agora-blue)] bg-white text-[var(--agora-blue)]',
          state === 'later' && 'border-slate-200 bg-white text-slate-300',
        )}
      >
        {state === 'done' ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : state === 'running' ? <span className="h-2 w-2 rounded-full bg-white" /> : state === 'paused' ? <Square className="h-2.5 w-2.5" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      </span>
    </span>
  );
}

/** The holiday between two terms. When there isn't one, it says so and offers to fix the dates. */
function BreakLine({ gap, prev, next, fix, onFix }: { gap: number; prev: Term; next: Term; fix: Term | null; onFix: (t: Term) => void }) {
  const bad = gap < 1;
  const len = gap >= 7 ? `${Math.round(gap / 7)} week${Math.round(gap / 7) === 1 ? '' : 's'}` : `${gap} day${gap === 1 ? '' : 's'}`;
  return (
    <div
      className={cn(
        'my-3 flex items-center gap-2 rounded-xl px-3 py-2',
        bad ? 'border border-amber-200 bg-amber-50 text-amber-800' : 'text-[var(--light-text-muted)]',
      )}
      style={{ fontSize: 'var(--text-tiny)' }}
    >
      {bad ? <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> : <Sun className="h-3.5 w-3.5 shrink-0" />}
      <span className="min-w-0 flex-1">
        {bad
          ? `No holiday: ${next.name} starts ${gap === 0 ? 'the day after' : gap === -1 ? 'the same day' : 'before'} ${prev.name} ends.`
          : `${len} holiday, ${shortDate(addDaysIso(prev.endDate, 1))} to ${shortDate(addDaysIso(next.startDate, -1))}`}
      </span>
      {fix && (
        <button
          type="button"
          onClick={() => onFix(fix)}
          className={cn(
            'shrink-0 rounded-full px-2.5 py-1 font-semibold transition',
            bad ? 'bg-white text-amber-900 hover:bg-amber-100' : 'text-[var(--agora-blue)] hover:bg-[var(--light-hover)]',
          )}
        >
          {bad ? `Fix ${fix.name} dates` : 'Change'}
        </button>
      )}
      {bad && !fix && <span className="shrink-0 opacity-70">Both terms are locked</span>}
    </div>
  );
}

const STATE_TEXT: Record<TermState, string> = { done: 'Finished', running: 'Running', paused: 'Ended early', next: 'Next', later: 'Later' };

function TermCard({ term: t, state, canWrite, word, onEdit }: { term: Term; state: TermState; session: AcademicSession; canWrite: boolean; word: string; onEdit: (f: TermEditFocus) => void }) {
  const today = todayIso();
  const len = Math.max(1, daysBetween(t.startDate, t.endDate));
  const progress = state === 'running' || state === 'paused' ? Math.min(1, Math.max(0, daysBetween(t.startDate, today) / len)) : state === 'done' ? 1 : 0;
  const keyDates: { focus: TermEditFocus; label: string; from?: string; to?: string; color: string }[] = [
    { focus: 'halfTerm', label: 'Half-term', from: t.halfTermStart, to: t.halfTermEnd, color: '#14b8a6' },
    { focus: 'midterm', label: 'Midterm tests', from: t.midtermStart, to: t.midtermEnd, color: '#f59e0b' },
    { focus: 'exam', label: 'Exams', from: t.examStart, to: t.examEnd, color: '#f43f5e' },
  ];
  return (
    <div
      className={cn(
        'rounded-2xl border bg-white p-4',
        state === 'running' ? 'border-[color-mix(in_srgb,var(--agora-blue)_40%,white)]' : 'border-[var(--light-border)]',
        state === 'done' && 'bg-[color-mix(in_srgb,var(--light-card)_40%,white)]',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-semibold" style={{ fontSize: 'var(--text-body)' }}>{t.name}</p>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 font-semibold',
                state === 'running' ? 'bg-[color-mix(in_srgb,var(--agora-blue)_12%,white)] text-[var(--agora-blue)]' : state === 'done' ? 'bg-emerald-50 text-emerald-700' : state === 'paused' ? 'bg-amber-50 text-amber-700' : 'bg-[var(--light-card)] text-[var(--light-text-muted)]',
              )}
              style={{ fontSize: '0.64rem' }}
            >
              {STATE_TEXT[state]}
            </span>
          </div>
          <p className="mt-0.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            {dateRange(t.startDate, t.endDate)} · {weeks(t.startDate, t.endDate)} weeks
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => onEdit('dates')}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[var(--light-text-muted)] transition hover:bg-[var(--light-hover)] hover:text-[var(--agora-blue)]"
            aria-label={`Edit ${t.name} dates`}
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {(state === 'running' || state === 'paused') && (
        <div className="mt-3">
          <div className="h-1.5 overflow-hidden rounded-full bg-[var(--light-card)]">
            <motion.div className={cn('h-full rounded-full', state === 'paused' ? 'bg-amber-400' : 'bg-[var(--agora-blue)]')} initial={{ width: 0 }} animate={{ width: `${progress * 100}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.2 }} />
          </div>
          <p className="mt-1 flex justify-between text-[var(--light-text-muted)]" style={{ fontSize: '0.66rem' }}>
            <span>{t.currentWeek && t.totalWeeks ? `Week ${t.currentWeek} of ${t.totalWeeks}` : `${Math.round(progress * 100)}% through`}</span>
            <span>{state === 'paused' ? `Was planned until ${shortDate(t.endDate)}` : `${Math.max(0, daysBetween(today, t.endDate))} days left`}</span>
          </p>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {keyDates.map((k) =>
          k.from && k.to ? (
            <button
              key={k.focus}
              type="button"
              disabled={!canWrite}
              onClick={() => onEdit(k.focus)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--light-border)] bg-white px-2.5 py-1 transition enabled:hover:border-slate-300"
              style={{ fontSize: '0.7rem' }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: k.color }} />
              <span className="font-medium">{k.label}</span>
              <span className="text-[var(--light-text-muted)]">{dateRange(k.from, k.to)}</span>
            </button>
          ) : canWrite && state !== 'done' ? (
            <button
              key={k.focus}
              type="button"
              onClick={() => onEdit(k.focus)}
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 px-2.5 py-1 text-[var(--light-text-muted)] transition hover:border-[var(--agora-blue)] hover:text-[var(--agora-blue)]"
              style={{ fontSize: '0.7rem' }}
            >
              <Plus className="h-3 w-3" /> {k.label}
            </button>
          ) : null,
        )}
      </div>
      {state === 'done' && !keyDates.some((k) => k.from) && (
        <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: '0.66rem' }}>This {word} is over.</p>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ missing terms

function MissingTerms({ schoolId, session, section, terms }: { schoolId: string; session: AcademicSession; section: Section; terms: Term[] }) {
  const [createTerm] = useCreateTermMutation();
  const [busy, setBusy] = useState(false);
  const count = termCountFor(section);
  const Word = TermWord(section);
  const plan = useMemo(() => {
    const start = day(session.startDate);
    const end = day(session.endDate);
    const suggested = suggestTermDates(start, end, count);
    const have = new Set(terms.map((t) => t.number));
    const out: { number: number; startDate: string; endDate: string }[] = [];
    let floor = terms.length ? day(terms[terms.length - 1].endDate) : null;
    for (const s of suggested) {
      if (have.has(s.number)) {
        floor = day(terms.find((t) => t.number === s.number)!.endDate);
        continue;
      }
      let st = s.startDate;
      if (floor && st <= floor) st = addDaysIso(floor, 14);
      const en = s.endDate > st ? s.endDate : end;
      if (st >= en || st > end) continue;
      out.push({ number: s.number, startDate: st, endDate: en });
      floor = en;
    }
    return out;
  }, [session, terms, count]);
  if (!plan.length) return null;
  const names = plan.map((p) => `${ordinal(p.number)} ${Word}`);

  const add = async () => {
    setBusy(true);
    try {
      for (const p of plan) {
        await createTerm({ schoolId, sessionId: session.id, data: { name: `${ordinal(p.number)} ${Word}`, number: String(p.number), startDate: p.startDate, endDate: p.endDate } }).unwrap();
      }
      toast.success(`${names.join(' and ')} added`);
    } catch (e) {
      const m = (e as { data?: { message?: string } })?.data?.message;
      toast.error(m || 'Could not add the terms');
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
      <div className="flex gap-3">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-amber-900" style={{ fontSize: 'var(--text-small)' }}>
            {names.join(' and ')} {names.length > 1 ? "aren't" : "isn't"} planned yet
          </p>
          <p className="mt-0.5 text-amber-800" style={{ fontSize: 'var(--text-tiny)' }}>Add {names.length > 1 ? 'them' : 'it'} with these dates. You can change them after.</p>
          <ul className="mt-2 space-y-1">
            {plan.map((p) => (
              <li key={p.number} className="flex justify-between text-amber-900" style={{ fontSize: 'var(--text-tiny)' }}>
                <span className="font-medium">{ordinal(p.number)} {Word}</span>
                <span>{dateRange(p.startDate, p.endDate)}</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={add}
            disabled={busy}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-3.5 py-1.5 font-semibold text-white transition hover:bg-amber-700 disabled:opacity-60"
            style={{ fontSize: 'var(--text-small)' }}
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />} Add {names.length > 1 ? `${names.length} ${termWord(section)}s` : names[0]}
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// ------------------------------------------------------------------ footer

function ActionBar({ data, schoolId, onStart, onEnd }: { data: YearSection; schoolId: string; onStart: (t: Term) => void; onEnd: (t: Term) => void }) {
  const moment = sectionMoment(data.current);
  const nextYear = nextSessionName(data.current?.name, suggestNextStart(data.current).start);
  const text =
    moment.kind === 'running' && moment.term.endingAt
      ? 'Ending soon'
      : moment.kind === 'running'
      ? `${moment.term.name} ends ${shortDate(moment.term.endDate)}`
      : moment.kind === 'break'
        ? `${moment.next.name} is planned for ${shortDate(moment.next.startDate)}`
        : moment.kind === 'yearEnd'
          ? `${data.current?.name} is done`
          : 'No session yet';

  return (
    <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-[var(--light-border)] bg-white/90 px-5 py-3 backdrop-blur-md">
      <p className="min-w-0 truncate text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>{text}</p>
      <div className="flex shrink-0 gap-2">
        {moment.kind === 'running' && moment.term.endingAt && <UndoEnding schoolId={schoolId} term={moment.term} />}
        {moment.kind === 'running' && !moment.term.endingAt && (
          <button type="button" onClick={() => onEnd(moment.term)} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--light-border)] px-4 py-2 font-semibold transition hover:bg-[var(--light-hover)]" style={{ fontSize: 'var(--text-small)' }}>
            <Square className="h-3.5 w-3.5" /> End {moment.term.name}
          </button>
        )}
        {moment.kind === 'break' && (
          <button type="button" onClick={() => onStart(moment.next)} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--agora-blue)] px-4 py-2 font-semibold text-white" style={{ fontSize: 'var(--text-small)' }}>
            <Play className="h-3.5 w-3.5" /> Start {moment.next.name}
          </button>
        )}
        {(moment.kind === 'yearEnd' || moment.kind === 'empty') && (
          <TransitionLink href={`/dashboard/school/school-year/new?section=${data.schoolType}`} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--agora-blue)] px-4 py-2 font-semibold text-white" style={{ fontSize: 'var(--text-small)' }}>
            {moment.kind === 'empty' ? <CalendarPlus className="h-3.5 w-3.5" /> : null}
            {moment.kind === 'empty' ? 'Set up this year' : `Start ${nextYear}`} <ArrowRight className="h-3.5 w-3.5" />
          </TransitionLink>
        )}
      </div>
    </div>
  );
}
