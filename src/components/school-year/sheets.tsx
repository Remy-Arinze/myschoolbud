'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CalendarClock, Check, Copy, Flag, Lock, Play, Sun, Sunrise, Timer, Undo2, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import toast from 'react-hot-toast';
import { Drawer } from '@/components/bursary/Drawer';
import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import {
  useCancelTermEndingMutation,
  useEndTermMutation,
  useStartNewTermMutation,
  type Term,
  type YearSection,
} from '@/lib/store/api/schoolAdminApi';
import {
  EASE,
  SECTION_LABEL,
  type Section,
  ToggleCard,
  dateRange,
  day,
  daysBetween,
  sectionMoment,
  shortDate,
  termWord,
  todayIso,
  weeks,
} from './kit';

type Choice = { section: Section; term: Term | null; ok: boolean; reason?: string; detail?: string };

function errorText(e: unknown) {
  const d = (e as { data?: { message?: string | string[] } })?.data?.message;
  return Array.isArray(d) ? d[0] : d || 'Something went wrong';
}

function Hint({ icon: Icon, children }: { icon: typeof Users; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-[var(--light-card)] text-[var(--light-text-muted)]">
        <Icon className="h-3.5 w-3.5" />
      </span>
      <span className="text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
        {children}
      </span>
    </li>
  );
}

// ------------------------------------------------------------------ start a term

export function StartTermSheet({
  open,
  onClose,
  schoolId,
  section,
  term,
  sections,
}: {
  open: boolean;
  onClose: () => void;
  schoolId: string;
  section: Section;
  term: Term | null;
  sections: YearSection[];
}) {
  const [startTerm] = useStartNewTermMutation();
  const mine = sections.find((s) => s.schoolType === section);
  const session = mine?.current;
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [also, setAlso] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);

  // Other sections that can start the same term at the same time.
  const others: Choice[] = useMemo(() => {
    if (!term) return [];
    return sections
      .filter((s) => s.schoolType !== section)
      .map((s) => {
        const m = sectionMoment(s.current);
        const label = SECTION_LABEL[s.schoolType];
        const word = termWord(s.schoolType);
        if (m.kind === 'break' && m.next.number === term.number) {
          return { section: s.schoolType, term: m.next, ok: true, detail: `${m.next.name} · ${dateRange(m.next.startDate, m.next.endDate)}` };
        }
        if (m.kind === 'running') return { section: s.schoolType, term: null, ok: false, reason: `${label} is still in ${m.term.name}. End it first.` };
        if (m.kind === 'break') return { section: s.schoolType, term: null, ok: false, reason: `${label}'s next ${word} is ${m.next.name}.` };
        return { section: s.schoolType, term: null, ok: false, reason: `${label} has no ${term.name} left this year.` };
      });
  }, [sections, section, term]);

  useEffect(() => {
    if (!open || !term) return;
    setStart(day(term.startDate));
    setEnd(day(term.endDate));
    setAlso(Object.fromEntries(others.map((o) => [o.section, o.ok])));
  }, [open, term, others]);

  if (!term || !session) return null;
  const word = termWord(section);
  const problem =
    !start || !end
      ? null
      : start >= end
        ? `The ${word} must end after it starts.`
        : start < day(session.startDate) || end > day(session.endDate)
          ? `Keep it inside ${session.name} (${dateRange(session.startDate, session.endDate)}).`
          : null;
  const picked = others.filter((o) => o.ok && also[o.section]);
  const count = 1 + picked.length;
  const late = daysBetween(start || todayIso(), todayIso());

  const submit = async () => {
    setBusy(true);
    const done: string[] = [];
    try {
      await startTerm({
        schoolId,
        data: { name: session.name, type: 'NEW_TERM', termId: term.id, startDate: start, endDate: end, schoolType: section },
      }).unwrap();
      done.push(SECTION_LABEL[section]);
      for (const o of picked) {
        const s = sections.find((x) => x.schoolType === o.section)?.current;
        await startTerm({
          schoolId,
          data: {
            name: s?.name ?? session.name,
            type: 'NEW_TERM',
            termId: o.term!.id,
            startDate: day(o.term!.startDate),
            endDate: day(o.term!.endDate),
            schoolType: o.section,
          },
        }).unwrap();
        done.push(SECTION_LABEL[o.section]);
      }
      toast.success(`${term.name} has started${done.length > 1 ? ` for ${done.join(' and ')}` : ''}`);
      onClose();
    } catch (e) {
      toast.error(done.length ? `${done.join(' and ')} started, but: ${errorText(e)}` : errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer open={open} onClose={busy ? () => undefined : onClose} width={500} title={`Start ${term.name}`}>
      <div className="flex min-h-full flex-col">
        <div className="flex-1 space-y-6 p-5">
          <div>
            <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
              {SECTION_LABEL[section].toUpperCase()} · {session.name}
            </p>
            <h3 className="mt-1 text-2xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
              {term.name}
            </h3>
          </div>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="font-semibold" style={{ fontSize: 'var(--text-body)' }}>Dates</h4>
              <AnimatePresence mode="popLayout" initial={false}>
                {start && end && !problem && (
                  <motion.span
                    key={`${start}-${end}`}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    className="rounded-full bg-[var(--light-card)] px-2 py-0.5 text-[var(--light-text-muted)]"
                    style={{ fontSize: 'var(--text-tiny)' }}
                  >
                    {weeks(start, end)} weeks
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <DatePicker label="Starts" value={start} onChange={setStart} min={day(session.startDate)} max={day(session.endDate)} />
              <DatePicker label="Ends" value={end} onChange={setEnd} min={start || day(session.startDate)} max={day(session.endDate)} />
            </div>
            <p className="mt-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
              {start === day(term.startDate) && end === day(term.endDate)
                ? 'As planned when the session was set up. Change them if this term runs differently.'
                : `Planned: ${dateRange(term.startDate, term.endDate)}.`}
              {late > 0 && !problem ? ` Starting ${late} day${late === 1 ? '' : 's'} into it.` : ''}
            </p>
            <AnimatePresence>
              {problem && (
                <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-2 text-rose-600" style={{ fontSize: 'var(--text-small)' }}>
                  {problem}
                </motion.p>
              )}
            </AnimatePresence>
          </section>

          {others.length > 0 && (
            <section>
              <h4 className="mb-2 font-semibold" style={{ fontSize: 'var(--text-body)' }}>Also start</h4>
              <div className="space-y-2">
                {others.map((o) => (
                  <ToggleCard
                    key={o.section}
                    checked={!!also[o.section]}
                    disabled={!o.ok}
                    onChange={(v) => setAlso((a) => ({ ...a, [o.section]: v }))}
                    title={`${SECTION_LABEL[o.section]}'s ${term.name}`}
                    detail={o.ok ? `${o.detail} (its own planned dates)` : undefined}
                    reason={o.reason}
                  />
                ))}
              </div>
            </section>
          )}

          <section>
            <h4 className="mb-2 font-semibold" style={{ fontSize: 'var(--text-body)' }}>What happens</h4>
            <ul className="space-y-2">
              <Hint icon={Users}>Every student carries over to the same class and arm.</Hint>
              <Hint icon={Copy}>Last {word}&apos;s timetable is copied over, ready to adjust.</Hint>
              <Hint icon={Bell}>Staff and students are told the {word} has started.</Hint>
            </ul>
          </section>
        </div>

        <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-[var(--light-border)] bg-white/90 px-5 py-3 backdrop-blur-md">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} isLoading={busy} disabled={!!problem || !start || !end}>
            <Play className="mr-1.5 h-4 w-4" />
            {count > 1 ? `Start for ${count} sections` : `Start ${term.name}`}
          </Button>
        </div>
      </div>
    </Drawer>
  );
}

// ------------------------------------------------------------------ end a term

const UNDO_CHOICES = [
  { hours: 1, icon: Timer, label: 'In 1 hour', detail: 'For a quick change of mind' },
  { hours: 24, icon: Sunrise, label: 'Tomorrow, same time', detail: 'Time for someone else to check', tag: 'Recommended' },
  { hours: 48, icon: Users, label: 'In 2 days', detail: 'If others need to sign off' },
] as const;

export function lockTimeLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === today.toDateString()) return `today at ${time}`;
  if (d.toDateString() === tomorrow.toDateString()) return `tomorrow at ${time}`;
  return `${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} at ${time}`;
}

const STEPS = ['Review', 'Undo window', 'Confirm'] as const;

/** Ending a term: review, pick how long it can be undone, then type its name. Nothing locks until the window closes. */
export function EndTermSheet({
  open,
  onClose,
  schoolId,
  section,
  term,
  sections,
}: {
  open: boolean;
  onClose: () => void;
  schoolId: string;
  section: Section;
  term: Term | null;
  sections: YearSection[];
}) {
  const [endTerm] = useEndTermMutation();
  const [also, setAlso] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [[step, dir], setStepDir] = useState<[0 | 1 | 2, 1 | -1]>([0, 1]);
  const [hours, setHours] = useState<number>(24);
  const [understood, setUnderstood] = useState(false);
  const [typed, setTyped] = useState('');
  const session = sections.find((s) => s.schoolType === section)?.current;

  const others: Choice[] = useMemo(() => {
    if (!term) return [];
    return sections
      .filter((s) => s.schoolType !== section)
      .map((s) => {
        const m = sectionMoment(s.current);
        const label = SECTION_LABEL[s.schoolType];
        if (m.kind === 'running' && m.term.number === term.number && !m.term.endingAt) {
          return { section: s.schoolType, term: m.term, ok: true, detail: `Planned to end ${shortDate(m.term.endDate, true)}` };
        }
        if (m.kind === 'running' && m.term.endingAt) return { section: s.schoolType, term: null, ok: false, reason: `${label}'s ${m.term.name} is already set to end.` };
        if (m.kind === 'running') return { section: s.schoolType, term: null, ok: false, reason: `${label} is in ${m.term.name}.` };
        return { section: s.schoolType, term: null, ok: false, reason: `${label} has no ${termWord(s.schoolType)} running.` };
      });
  }, [sections, section, term]);

  // Reset only when the sheet opens. The year data refreshes while ending (after each section), and that must not
  // throw the person back to step 1 mid-save.
  const othersRef = useRef(others);
  othersRef.current = others;
  useEffect(() => {
    if (open) {
      setAlso(Object.fromEntries(othersRef.current.map((o) => [o.section, o.ok])));
      setStepDir([0, 1]);
      setHours(24);
      setUnderstood(false);
      setTyped('');
    }
  }, [open]);

  if (!term || !session) return null;
  const go = (to: 0 | 1 | 2) => setStepDir([to, to > step ? 1 : -1]);
  const word = termWord(section);
  const today = todayIso();
  const left = daysBetween(today, term.endDate);
  const len = Math.max(1, daysBetween(term.startDate, term.endDate));
  const done = Math.min(1, Math.max(0, daysBetween(term.startDate, today) / len));
  const nextTerm = session.terms.find((t) => t.number === term.number + 1);
  const isLast = !nextTerm;
  const picked = others.filter((o) => o.ok && also[o.section]);
  const ending = [SECTION_LABEL[section], ...picked.map((o) => SECTION_LABEL[o.section])];
  const nameOk = typed.trim().toLowerCase() === term.name.toLowerCase();
  const lockAt = new Date(Date.now() + hours * 3_600_000).toISOString();

  const submit = async () => {
    setBusy(true);
    const ok: string[] = [];
    try {
      await endTerm({ schoolId, schoolType: section, undoHours: hours }).unwrap();
      ok.push(SECTION_LABEL[section]);
      for (const o of picked) {
        await endTerm({ schoolId, schoolType: o.section, undoHours: hours }).unwrap();
        ok.push(SECTION_LABEL[o.section]);
      }
      toast.success(`${term.name} ends ${lockTimeLabel(lockAt)}${ok.length > 1 ? ` for ${ok.join(' and ')}` : ''}. You can undo until then.`);
      onClose();
    } catch (e) {
      toast.error(ok.length ? `${ok.join(' and ')} set to end, but: ${errorText(e)}` : errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer open={open} onClose={busy ? () => undefined : onClose} width={480} title={`End ${term.name}`}>
      <div className="flex min-h-full flex-col">
        {/* Progress */}
        <div className="px-5 pt-4">
          <div className="flex gap-1.5">
            {STEPS.map((_, i) => (
              <div key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-[var(--light-card)]">
                <motion.div
                  className="h-full rounded-full bg-[var(--agora-blue)]"
                  initial={false}
                  animate={{ width: i <= step ? '100%' : '0%' }}
                  transition={{ duration: 0.35, ease: EASE }}
                />
              </div>
            ))}
          </div>
          <p className="mt-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            Step {step + 1} of 3 · <span className="font-medium text-[var(--light-text-primary)]">{STEPS[step]}</span>
          </p>
        </div>

        {/* The term being ended, always in view */}
        <div className="mx-5 mt-4 rounded-xl border border-[var(--light-border)] p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold" style={{ fontSize: 'var(--text-body)' }}>
                {term.name} <span className="font-normal text-[var(--light-text-muted)]">· {session.name}</span>
              </p>
              <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                {dateRange(term.startDate, term.endDate)}
              </p>
            </div>
            <div className="flex shrink-0 gap-1">
              {ending.map((l) => (
                <span key={l} className="rounded-full bg-[var(--light-card)] px-2 py-0.5 font-medium" style={{ fontSize: 'var(--text-tiny)' }}>
                  {l}
                </span>
              ))}
            </div>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--light-card)]">
            <div className="h-full rounded-full bg-[var(--agora-blue)]" style={{ width: `${done * 100}%` }} />
          </div>
          <p className="mt-1.5 flex justify-between text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            <span>{term.currentWeek && term.totalWeeks ? `Week ${term.currentWeek} of ${term.totalWeeks}` : 'In session'}</span>
            <span className={left > 0 ? 'font-medium text-amber-700' : undefined}>
              {left > 0 ? `Ending ${left} day${left === 1 ? '' : 's'} early` : left === 0 ? 'Planned to end today' : `Planned end passed ${-left} day${left === -1 ? '' : 's'} ago`}
            </span>
          </p>
        </div>

        <div className="relative flex-1 overflow-hidden">
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.div
              key={step}
              custom={dir}
              initial={{ opacity: 0, x: dir * 24 }}
              animate={{ opacity: 1, x: 0, transition: { duration: 0.28, ease: EASE } }}
              exit={{ opacity: 0, x: dir * -24, transition: { duration: 0.15 } }}
              className="space-y-5 p-5"
            >
              {step === 0 && (
                <>
                  {others.length > 0 && (
                    <section>
                      <SheetTitle>Sections</SheetTitle>
                      <div className="divide-y divide-[var(--light-border)] rounded-xl border border-[var(--light-border)]">
                        <Row title={`${SECTION_LABEL[section]}'s ${term.name}`} detail="The one you picked" right={<Lock className="h-3.5 w-3.5 text-[var(--light-text-muted)]" />} />
                        {others.map((o) => (
                          <Row
                            key={o.section}
                            title={`${SECTION_LABEL[o.section]}'s ${term.name}`}
                            detail={o.ok ? o.detail : o.reason}
                            muted={!o.ok}
                            right={o.ok ? <Switch on={!!also[o.section]} onChange={(v) => setAlso((a) => ({ ...a, [o.section]: v }))} /> : null}
                          />
                        ))}
                      </div>
                    </section>
                  )}

                  <section>
                    <SheetTitle>What happens</SheetTitle>
                    <div className="grid grid-cols-2 gap-2">
                      <Effect icon={CalendarClock} title="Timetables pause" body={`Once it locks, lessons stop showing until ${nextTerm ? nextTerm.name : `the next ${word}`} starts.`} />
                      <Effect icon={Users} title="Students stay put" body="Classes, records and fees are kept. Nothing is deleted." />
                      <Effect icon={Lock} title="It locks" body={`After the undo window, ${term.name}'s dates and records can't change.`} tone="warn" />
                      {isLast ? (
                        <Effect icon={Flag} title="Year ends" body={`Last ${word} of ${session.name}. Next, start the new year.`} />
                      ) : (
                        <Effect icon={Sun} title="Holiday starts" body={nextTerm ? `${nextTerm.name} is planned for ${shortDate(nextTerm.startDate, true)}.` : ''} />
                      )}
                    </div>
                  </section>
                </>
              )}

              {step === 1 && (
                <>
                  <section>
                    <SheetTitle>When should it lock?</SheetTitle>
                    <div role="radiogroup" className="space-y-2">
                      {UNDO_CHOICES.map((c) => (
                        <UndoChoice key={c.hours} choice={c} on={hours === c.hours} onPick={() => setHours(c.hours)} />
                      ))}
                    </div>
                  </section>
                  <UndoTimeline lockAt={lockAt} hours={hours} termName={term.name} />
                  <button
                    type="button"
                    onClick={() => setUnderstood((v) => !v)}
                    aria-pressed={understood}
                    className={cn(
                      'flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors',
                      understood ? 'border-[var(--agora-blue)] bg-[var(--agora-blue)]/5' : 'border-[var(--light-border)] hover:bg-slate-50',
                    )}
                  >
                    <span className={cn('mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border-2 transition-colors', understood ? 'border-[var(--agora-blue)] bg-[var(--agora-blue)] text-white' : 'border-slate-300')}>
                      {understood && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                    <span>
                      <span className="block font-medium" style={{ fontSize: 'var(--text-small)' }}>I understand a finished {word} is locked</span>
                      <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                        After {lockTimeLabel(lockAt)} it can&apos;t be continued or edited.
                      </span>
                    </span>
                  </button>
                </>
              )}

              {step === 2 && (
                <>
                  <section>
                    <SheetTitle>Check and confirm</SheetTitle>
                    <dl className="divide-y divide-[var(--light-border)] rounded-xl bg-[var(--light-card)] px-3.5" style={{ fontSize: 'var(--text-small)' }}>
                      <Line label="Ending" value={`${term.name} · ${ending.join(' and ')}`} />
                      <Line label="Lessons stop" value={`When it locks, ${lockTimeLabel(lockAt)}`} />
                      <Line label="Locks" value={lockTimeLabel(lockAt)} />
                      <Line label="Undo until then" value="Calendar and Overview" />
                      {nextTerm && <Line label="Next up" value={`${nextTerm.name}, ${shortDate(nextTerm.startDate, true)}`} />}
                    </dl>
                  </section>
                  <label className="block">
                    <span className="mb-1.5 block" style={{ fontSize: 'var(--text-small)' }}>
                      Type <span className="font-semibold">{term.name}</span> to confirm
                    </span>
                    <span className="relative block">
                      <input
                        autoFocus
                        value={typed}
                        onChange={(e) => setTyped(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && nameOk && !busy && submit()}
                        placeholder={term.name}
                        className={cn(
                          'w-full rounded-xl border bg-white px-3 py-2.5 pr-9 outline-none transition-colors',
                          nameOk ? 'border-emerald-400' : 'border-[var(--light-border)] focus:border-[var(--agora-blue)]',
                        )}
                        style={{ fontSize: 'var(--text-body)' }}
                      />
                      <AnimatePresence>
                        {nameOk && (
                          <motion.span initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-600">
                            <Check className="h-4 w-4" strokeWidth={3} />
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </span>
                  </label>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="sticky bottom-0 flex items-center justify-between gap-2 border-t border-[var(--light-border)] bg-white px-5 py-3">
          <Button variant="ghost" onClick={step === 0 ? onClose : () => go((step - 1) as 0 | 1)} disabled={busy}>
            {step === 0 ? 'Keep it running' : 'Back'}
          </Button>
          {step < 2 ? (
            <Button variant="primary" onClick={() => go((step + 1) as 1 | 2)} disabled={step === 1 && !understood}>
              Continue
            </Button>
          ) : (
            <Button variant="danger" onClick={submit} isLoading={busy} disabled={!nameOk}>
              {picked.length ? `End for ${picked.length + 1} sections` : `End ${term.name}`}
            </Button>
          )}
        </div>
      </div>
    </Drawer>
  );
}

function SheetTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-2 font-semibold" style={{ fontSize: 'var(--text-body)' }}>
      {children}
    </h3>
  );
}

function Row({ title, detail, right, muted }: { title: string; detail?: string; right?: React.ReactNode; muted?: boolean }) {
  return (
    <div className={cn('flex items-center gap-3 px-3.5 py-2.5', muted && 'opacity-60')}>
      <div className="min-w-0 flex-1">
        <p className="font-medium" style={{ fontSize: 'var(--text-small)' }}>{title}</p>
        {detail && <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{detail}</p>}
      </div>
      {right}
    </div>
  );
}

function Switch({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={cn('relative h-5 w-9 shrink-0 rounded-full transition-colors', on ? 'bg-[var(--agora-blue)]' : 'bg-slate-300')}
    >
      <motion.span layout transition={{ type: 'spring', stiffness: 500, damping: 35 }} className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white', on ? 'right-0.5' : 'left-0.5')} />
    </button>
  );
}

function Effect({ icon: Icon, title, body, tone }: { icon: typeof Users; title: string; body: string; tone?: 'warn' }) {
  return (
    <div className="rounded-xl border border-[var(--light-border)] p-3">
      <span className={cn('grid h-7 w-7 place-items-center rounded-lg', tone === 'warn' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600')}>
        <Icon className="h-3.5 w-3.5" />
      </span>
      <p className="mt-2 font-medium" style={{ fontSize: 'var(--text-small)' }}>{title}</p>
      <p className="mt-0.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{body}</p>
    </div>
  );
}

function UndoChoice({ choice, on, onPick }: { choice: (typeof UNDO_CHOICES)[number]; on: boolean; onPick: () => void }) {
  const Icon = choice.icon;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onPick}
      className={cn(
        'flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors',
        on ? 'border-[var(--agora-blue)] bg-[var(--agora-blue)]/5 ring-1 ring-[var(--agora-blue)]' : 'border-[var(--light-border)] hover:bg-slate-50',
      )}
    >
      <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors', on ? 'bg-[var(--agora-blue)] text-white' : 'bg-slate-100 text-slate-600')}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-medium" style={{ fontSize: 'var(--text-small)' }}>{choice.label}</span>
          {'tag' in choice && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600" style={{ fontSize: 'var(--text-tiny)' }}>{choice.tag}</span>
          )}
        </span>
        <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          {choice.detail} · locks {lockTimeLabel(new Date(Date.now() + choice.hours * 3_600_000).toISOString())}
        </span>
      </span>
      <span className={cn('grid h-4 w-4 shrink-0 place-items-center rounded-full border-2', on ? 'border-[var(--agora-blue)]' : 'border-slate-300')}>
        {on && <motion.span layoutId="undo-choice-dot" className="h-2 w-2 rounded-full bg-[var(--agora-blue)]" />}
      </span>
    </button>
  );
}

/** Now → lock time, as a line: the stretch where Undo still works, then locked. */
function UndoTimeline({ lockAt, hours, termName }: { lockAt: string; hours: number; termName: string }) {
  const share = hours / 48; // the longest choice fills the track
  return (
    <div className="rounded-xl bg-[var(--light-card)] p-3.5">
      <div className="relative h-2 rounded-full bg-slate-200">
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full bg-[var(--agora-blue)]"
          initial={false}
          animate={{ width: `${Math.max(8, share * 88)}%` }}
          transition={{ duration: 0.4, ease: EASE }}
        />
        <motion.span
          className="absolute top-1/2 grid h-5 w-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-[var(--agora-blue)] bg-white text-[var(--agora-blue)]"
          initial={false}
          animate={{ left: `${Math.max(8, share * 88)}%` }}
          transition={{ duration: 0.4, ease: EASE }}
        >
          <Lock className="h-2.5 w-2.5" />
        </motion.span>
      </div>
      <div className="mt-2.5 flex justify-between text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
        <span>
          <span className="font-medium text-[var(--light-text-primary)]">Now</span> · {termName} still running, Undo works
        </span>
        <span>
          Locks <span className="font-medium text-[var(--light-text-primary)]">{lockTimeLabel(lockAt)}</span>
        </span>
      </div>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <dt className="text-[var(--light-text-muted)]">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

// ------------------------------------------------------------------ pending end, with undo

/** Shown while a term is waiting to end: when it locks, and an Undo button. */
export function UndoEnding({ schoolId, term, tone = 'light' }: { schoolId: string; term: Term; tone?: 'light' | 'dark' }) {
  const [cancel, { isLoading }] = useCancelTermEndingMutation();
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);
  if (!term.endingAt) return null;
  const msLeft = new Date(term.endingAt).getTime() - Date.now();
  const left =
    msLeft <= 60_000
      ? 'any moment now'
      : msLeft < 3_600_000
        ? `in ${Math.ceil(msLeft / 60_000)} min`
        : lockTimeLabel(term.endingAt);
  const undo = async () => {
    try {
      await cancel({ schoolId, termId: term.id }).unwrap();
      toast.success(`${term.name} will keep running`);
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  const dark = tone === 'dark';
  return (
    <div
      className={`flex items-center gap-3 rounded-full py-1.5 pl-4 pr-1.5 ${dark ? 'bg-white/10 text-white' : 'border border-amber-200 bg-amber-50 text-amber-900'}`}
      style={{ fontSize: 'var(--text-small)' }}
    >
      <Lock className="h-3.5 w-3.5 shrink-0 opacity-70" />
      <span className="truncate">
        {term.name} locks {left}
      </span>
      <button
        type="button"
        onClick={undo}
        disabled={isLoading}
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold transition disabled:opacity-60 ${
          dark ? 'bg-white text-slate-900 hover:bg-white/90' : 'bg-white text-amber-900 hover:bg-amber-100'
        }`}
      >
        <Undo2 className="h-3.5 w-3.5" /> {isLoading ? 'Undoing' : 'Undo'}
      </button>
    </div>
  );
}
