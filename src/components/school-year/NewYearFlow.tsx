'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CalendarRange,
  Check,
  ChevronDown,
  GraduationCap,
  Layers,
  Loader2,
  Repeat2,
  Search,
  Users,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { TransitionLink } from '@/components/ui/PageTransition';
import { WhatsNext } from './WhatsNext';
import { DrawCheck } from '@/components/ui/motion/DrawCheck';
import { PermissionResource, PermissionType, useCurrentAdminPermissions } from '@/hooks/usePermissions';
import { validateSessionDateRange } from '@/lib/academic/termSession';
import {
  useGetMySchoolQuery,
  useGetPromotionPreviewQuery,
  useGetYearOverviewQuery,
  useStartNewTermMutation,
  type PromotionGroup,
  type YearSection,
} from '@/lib/store/api/schoolAdminApi';
import {
  EASE,
  SECTION_LABEL,
  type Section,
  TermTrack,
  ToggleCard,
  type TermDates,
  dateRange,
  nextSessionName,
  ordinal,
  sectionMoment,
  suggestNextStart,
  suggestTermDates,
  termCountFor,
  termDatesProblem,
  termWord,
  weeks,
} from './kit';

type Stage = 'basics' | 'terms' | 'students' | 'review' | 'running' | 'done';
const STEPS: Stage[] = ['basics', 'terms', 'students', 'review'];

// Steps glide in from the side they're coming from and settle out of a soft blur,
// so moving forward and back reads as travel, not a page swap.
const slide = {
  initial: (d: number) => ({ opacity: 0, x: d * 56, filter: 'blur(6px)' }),
  animate: { opacity: 1, x: 0, filter: 'blur(0px)', transition: { type: 'spring' as const, stiffness: 260, damping: 30, mass: 0.9 } },
  exit: (d: number) => ({ opacity: 0, x: d * -28, filter: 'blur(4px)', transition: { duration: 0.18, ease: EASE } }),
};

type Promotion = { keepAll: boolean; holdBack: Set<string> };
type RunState = Record<string, 'waiting' | 'working' | 'done' | 'failed'>;

function eligibility(s: YearSection): { ok: boolean; preferred: boolean; reason?: string } {
  const m = sectionMoment(s.current);
  const label = SECTION_LABEL[s.schoolType];
  if (m.kind === 'running') return { ok: false, preferred: false, reason: `${label} is in ${m.term.name}. End it first.` };
  if (m.kind === 'break') return { ok: true, preferred: false, reason: `${label} still has ${m.next.name} to run in ${s.current?.name}.` };
  return { ok: true, preferred: true };
}

export function NewYearFlow() {
  const params = useSearchParams();
  const { data: schoolRes } = useGetMySchoolQuery();
  const schoolId = schoolRes?.data?.id;
  const { data } = useGetYearOverviewQuery({ schoolId: schoolId! }, { skip: !schoolId });
  const sections = useMemo(() => data?.data?.sections ?? [], [data]);
  const { hasPermission } = useCurrentAdminPermissions();
  const canWrite = hasPermission(PermissionResource.SESSIONS, PermissionType.WRITE);
  const [startTerm] = useStartNewTermMutation();

  const [stage, setStage] = useState<Stage>('basics');
  const [direction, setDirection] = useState(1);
  const [picked, setPicked] = useState<Set<Section>>(new Set());
  const [name, setName] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [startingTerm, setStartingTerm] = useState(1);
  const [termDates, setTermDates] = useState<Record<number, TermDates[]>>({});
  const [promotion, setPromotion] = useState<Record<string, Promotion>>({});
  const [run, setRun] = useState<RunState>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [seeded, setSeeded] = useState(false);

  // Seed the choices once the sections are known: name and dates follow last year's.
  useEffect(() => {
    if (seeded || !sections.length) return;
    const wanted = params.get('section');
    const initial = new Set<Section>(
      sections.filter((s) => eligibility(s).preferred && (!wanted || s.schoolType === wanted || eligibility(s).preferred)).map((s) => s.schoolType),
    );
    if (!initial.size) {
      const first = sections.find((s) => eligibility(s).ok);
      if (first) initial.add(first.schoolType);
    }
    const latest = sections.map((s) => s.current).filter(Boolean).sort((a, b) => (a!.endDate > b!.endDate ? -1 : 1))[0] ?? null;
    const dates = suggestNextStart(latest);
    setPicked(initial);
    setStart(dates.start);
    setEnd(dates.end);
    setName(nextSessionName(latest?.name, dates.start));
    setPromotion(Object.fromEntries(sections.map((s) => [s.schoolType, { keepAll: false, holdBack: new Set<string>() }])));
    setSeeded(true);
  }, [sections, seeded, params]);

  const chosen = sections.filter((s) => picked.has(s.schoolType));
  const counts = [...new Set(chosen.map((s) => termCountFor(s.schoolType)))].sort((a, b) => b - a);
  const firstYear = chosen.length > 0 && chosen.every((s) => !s.current);
  const allBlocked = sections.length > 0 && sections.every((s) => !eligibility(s).ok);
  const anyStudents = chosen.some((s) => !!s.current);

  // Term dates follow the session dates until someone edits them.
  const [termsEdited, setTermsEdited] = useState(false);
  useEffect(() => {
    if (!start || !end || termsEdited) return;
    setTermDates({ 3: suggestTermDates(start, end, 3), 2: suggestTermDates(start, end, 2) });
  }, [start, end, termsEdited]);

  const sessionProblem = validateSessionDateRange(start, end);
  const nameProblem = !/^\d{4}\/\d{4}$/.test(name)
    ? 'Use the form 2027/2028.'
    : Number(name.slice(5)) !== Number(name.slice(0, 4)) + 1
      ? 'The two years must follow each other.'
      : chosen.find((s) => s.usedNames.includes(name))
        ? `${SECTION_LABEL[chosen.find((s) => s.usedNames.includes(name))!.schoolType]} already has a ${name} session.`
        : null;
  const termsProblem = counts
    .map((c) => termDatesProblem(termDates[c] ?? [], start, end, c === 2 ? 'semester' : 'term'))
    .find(Boolean) ?? null;

  const basicsProblem = !picked.size ? 'Pick at least one section.' : nameProblem || sessionProblem;
  const stepIndex = STEPS.indexOf(stage);
  const visibleSteps = anyStudents ? STEPS : STEPS.filter((s) => s !== 'students');

  const go = (next: Stage) => {
    setDirection(STEPS.indexOf(next) >= stepIndex ? 1 : -1);
    setStage(next);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const forward = () => {
    if (stage === 'basics') go('terms');
    else if (stage === 'terms') go(anyStudents ? 'students' : 'review');
    else if (stage === 'students') go('review');
  };
  const back = () => {
    if (stage === 'terms') go('basics');
    else if (stage === 'students') go('terms');
    else if (stage === 'review') go(anyStudents ? 'students' : 'terms');
  };

  const launch = async () => {
    setFailure(null);
    setRun(Object.fromEntries(chosen.map((s) => [s.schoolType, 'waiting'])));
    setDirection(1);
    setStage('running');
    for (const s of chosen) {
      setRun((r) => ({ ...r, [s.schoolType]: 'working' }));
      const p = promotion[s.schoolType];
      try {
        await startTerm({
          schoolId: schoolId!,
          data: {
            name,
            startDate: start,
            endDate: end,
            type: 'NEW_SESSION',
            schoolType: s.schoolType,
            startingTermNumber: Math.min(startingTerm, termCountFor(s.schoolType)),
            termDates: termDates[termCountFor(s.schoolType)],
            carryOver: !!p?.keepAll,
            holdBack: p && !p.keepAll ? [...p.holdBack] : [],
          },
        }).unwrap();
        setRun((r) => ({ ...r, [s.schoolType]: 'done' }));
      } catch (e) {
        const msg = (e as { data?: { message?: string | string[] } })?.data?.message;
        setFailure(`${SECTION_LABEL[s.schoolType]}: ${Array.isArray(msg) ? msg[0] : msg || 'could not start'}`);
        setRun((r) => ({ ...r, [s.schoolType]: 'failed' }));
        return;
      }
    }
    // Hold on the finished ticks for a beat before moving on.
    setTimeout(() => setStage('done'), 1000);
  };

  if (!seeded) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <div className="h-2 animate-pulse rounded-full bg-[var(--light-card)]" />
        <div className="h-48 animate-pulse rounded-3xl bg-[var(--light-card)]" />
      </div>
    );
  }

  const footerNext: Record<string, { label: string; problem: string | null }> = {
    basics: { label: 'Term dates', problem: basicsProblem },
    terms: { label: anyStudents ? 'Students' : 'Review', problem: termsProblem },
    students: { label: 'Review', problem: null },
  };


  return (
    <LayoutGroup>
      <div className="mx-auto w-full max-w-3xl pb-32">
        <TopBar steps={visibleSteps} stage={stage} onBack={stage === 'basics' ? undefined : back} />

        <AnimatePresence mode="wait" custom={direction} initial={false}>
          {stage === 'basics' && (
            <motion.div key="basics" custom={direction} variants={slide} initial="initial" animate="animate" exit="exit" className="space-y-7">
              <div>
                <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>New school year</p>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value.trim())}
                  aria-label="Session name"
                  className="mt-1 w-full rounded-lg bg-transparent text-4xl font-semibold tracking-tight outline-none ring-[var(--agora-blue)] focus:bg-white focus:px-2 focus:ring-2"
                  style={{ fontFamily: 'var(--font-heading)' }}
                />
                <AnimatePresence>
                  {nameProblem && name.length >= 9 && (
                    <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-1 text-rose-600" style={{ fontSize: 'var(--text-small)' }}>
                      {nameProblem}
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>

              {allBlocked && (
                <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-800" style={{ fontSize: 'var(--text-small)' }}>
                  <CalendarRange className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>
                    A new year starts once this one is over. End the running term{sections.length > 1 ? 's' : ''} from the{' '}
                    <TransitionLink href="/dashboard/school/calendar" className="font-semibold underline">Calendar</TransitionLink> first.
                  </p>
                </div>
              )}

              {sections.length > 1 && (
                <section>
                  <h3 className="mb-2 font-semibold" style={{ fontSize: 'var(--text-body)' }}>Which sections?</h3>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {sections.map((s) => {
                      const e = eligibility(s);
                      return (
                        <ToggleCard
                          key={s.schoolType}
                          checked={picked.has(s.schoolType)}
                          disabled={!e.ok}
                          onChange={(v) =>
                            setPicked((p) => {
                              const n = new Set(p);
                              if (v) n.add(s.schoolType);
                              else n.delete(s.schoolType);
                              return n;
                            })
                          }
                          title={SECTION_LABEL[s.schoolType]}
                          detail={e.ok ? (e.reason ?? (s.current ? `After ${s.current.name}` : 'First session')) : undefined}
                          reason={e.reason}
                        />
                      );
                    })}
                  </div>
                </section>
              )}

              <section>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="font-semibold" style={{ fontSize: 'var(--text-body)' }}>Session dates</h3>
                  {start && end && !sessionProblem && (
                    <span className="rounded-full bg-[var(--light-card)] px-2 py-0.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                      {weeks(start, end)} weeks
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <DatePicker label="First day" value={start} onChange={(v) => { setStart(v); setTermsEdited(false); }} />
                  <DatePicker label="Last day" value={end} onChange={(v) => { setEnd(v); setTermsEdited(false); }} min={start} />
                </div>
                {sessionProblem && <p className="mt-2 text-rose-600" style={{ fontSize: 'var(--text-small)' }}>{sessionProblem}</p>}
              </section>

              {firstYear && (
                <section>
                  <h3 className="mb-1 font-semibold" style={{ fontSize: 'var(--text-body)' }}>Where are you in the year?</h3>
                  <p className="mb-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                    Joining part-way through? Start in the term you&apos;re in; earlier ones are marked finished.
                  </p>
                  <div className="inline-flex rounded-xl border border-[var(--light-border)] bg-white p-1">
                    {[1, 2, 3].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setStartingTerm(n)}
                        className={cn('relative rounded-lg px-4 py-1.5 font-medium transition-colors', startingTerm === n ? 'text-white' : 'text-[var(--light-text-secondary)] hover:text-[var(--light-text-primary)]')}
                        style={{ fontSize: 'var(--text-small)' }}
                      >
                        {startingTerm === n && <motion.span layoutId="starting-term" className="absolute inset-0 rounded-lg bg-[var(--agora-blue)]" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
                        <span className="relative">{ordinal(n)} term</span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </motion.div>
          )}

          {stage === 'terms' && (
            <motion.div key="terms" custom={direction} variants={slide} initial="initial" animate="animate" exit="exit" className="space-y-6">
              <div>
                <h1 className="text-3xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>Term dates</h1>
                <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
                  A typical calendar for {dateRange(start, end)}, with the Christmas and Easter breaks. Adjust anything that differs.
                </p>
              </div>
              {counts.map((c) => (
                <TermEditor
                  key={c}
                  title={counts.length > 1 ? (c === 2 ? 'Tertiary semesters' : 'Primary and Secondary terms') : undefined}
                  word={c === 2 ? 'Semester' : 'Term'}
                  terms={termDates[c] ?? []}
                  start={start}
                  end={end}
                  onChange={(next) => {
                    setTermsEdited(true);
                    setTermDates((t) => ({ ...t, [c]: next }));
                  }}
                  onReset={() => {
                    setTermsEdited(false);
                    setTermDates({ 3: suggestTermDates(start, end, 3), 2: suggestTermDates(start, end, 2) });
                  }}
                />
              ))}
              {termsProblem && <p className="text-rose-600" style={{ fontSize: 'var(--text-small)' }}>{termsProblem}</p>}
            </motion.div>
          )}

          {stage === 'students' && schoolId && (
            <motion.div key="students" custom={direction} variants={slide} initial="initial" animate="animate" exit="exit" className="space-y-6">
              <div>
                <h1 className="text-3xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>Moving up</h1>
                <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
                  Everyone moves up a class and keeps their arm. Open a class to hold back anyone repeating.
                </p>
              </div>
              {chosen.filter((s) => s.current).map((s) => (
                <PromotionReview
                  key={s.schoolType}
                  schoolId={schoolId}
                  section={s.schoolType}
                  name={name}
                  value={promotion[s.schoolType]}
                  onChange={(p) => setPromotion((all) => ({ ...all, [s.schoolType]: p }))}
                />
              ))}
            </motion.div>
          )}

          {stage === 'review' && (
            <motion.div key="review" custom={direction} variants={slide} initial="initial" animate="animate" exit="exit" className="space-y-5">
              <div>
                <h1 className="text-3xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>Ready to start {name}</h1>
                <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
                  Check it over. Nothing changes until you press start.
                </p>
              </div>
              {chosen.map((s, i) => {
                const c = termCountFor(s.schoolType);
                const terms = (termDates[c] ?? []).map((t) => ({ id: `${s.schoolType}-${t.number}`, ...t }));
                const p = promotion[s.schoolType];
                const first = Math.min(startingTerm, c);
                const states = new Map(terms.map((t) => [t.id, t.number < first ? 'done' : t.number === first ? 'next' : 'later'] as const));
                return (
                  <motion.div
                    key={s.schoolType}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0, transition: { delay: i * 0.08, duration: 0.35, ease: EASE } }}
                    className="rounded-3xl border border-[var(--light-border)] bg-white p-5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-semibold" style={{ fontSize: 'var(--text-card-title)' }}>{SECTION_LABEL[s.schoolType]}</p>
                      <span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>{dateRange(start, end)}</span>
                    </div>
                    <TermTrack className="mt-4" terms={terms} states={states} />
                    <div className="mt-2 grid gap-2" style={{ gridTemplateColumns: `repeat(${terms.length}, minmax(0,1fr))` }}>
                      {terms.map((t) => (
                        <div key={t.id} style={{ fontSize: 'var(--text-tiny)' }}>
                          <p className="font-medium">{ordinal(t.number)} {termWord(s.schoolType)}</p>
                          <p className="text-[var(--light-text-muted)]">{dateRange(t.startDate, t.endDate)}</p>
                        </div>
                      ))}
                    </div>
                    <ul className="mt-4 space-y-1.5 border-t border-[var(--light-border)] pt-3 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
                      <li className="flex items-center gap-2"><CalendarRange className="h-4 w-4 text-[var(--light-text-muted)]" /> {ordinal(first)} {termWord(s.schoolType)} starts {first === 1 ? 'right away' : 'now; earlier ones marked finished'}</li>
                      {s.current && (
                        <li className="flex items-center gap-2">
                          <Users className="h-4 w-4 text-[var(--light-text-muted)]" />
                          {p?.keepAll ? 'Everyone stays in their class' : `Everyone moves up a class${p?.holdBack.size ? `, ${p.holdBack.size} repeating` : ''}`}
                        </li>
                      )}
                      {s.current ? (
                        <li className="flex items-center gap-2"><Layers className="h-4 w-4 text-[var(--light-text-muted)]" /> Class arms carry into {name}, with their class teachers</li>
                      ) : (
                        <li className="flex items-center gap-2"><Layers className="h-4 w-4 text-[var(--light-text-muted)]" /> Next you add classes, staff and students</li>
                      )}
                    </ul>
                  </motion.div>
                );
              })}
            </motion.div>
          )}

          {stage === 'running' && (
            <motion.div key="running" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, y: -12, transition: { duration: 0.2 } }} className="mx-auto max-w-md pt-10 text-center">
              <h1 className="text-3xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>Starting {name}</h1>
              <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>This takes a few seconds.</p>
              <ul className="mt-6 space-y-2 text-left">
                {chosen.map((s, i) => {
                  const st = run[s.schoolType];
                  return (
                    <motion.li
                      key={s.schoolType}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.08 + i * 0.08, duration: 0.35, ease: EASE }}
                      className={cn(
                        'relative overflow-hidden rounded-2xl border bg-white px-4 py-3 transition-colors duration-500',
                        st === 'done' ? 'border-emerald-200' : st === 'failed' ? 'border-rose-200' : 'border-[var(--light-border)]',
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <RunIcon state={st} />
                        <span className="flex-1 font-medium">{SECTION_LABEL[s.schoolType]}</span>
                        <AnimatePresence mode="wait" initial={false}>
                          <motion.span
                            key={st ?? 'waiting'}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.2 }}
                            className="text-[var(--light-text-muted)]"
                            style={{ fontSize: 'var(--text-tiny)' }}
                          >
                            {st === 'working' ? (s.current ? 'Moving students…' : 'Setting up terms…') : st === 'done' ? 'Done' : st === 'failed' ? 'Stopped' : 'Waiting'}
                          </motion.span>
                        </AnimatePresence>
                      </div>
                      {st === 'working' && (
                        // Indeterminate: a solid bar sweeping along the bottom edge.
                        <motion.span
                          aria-hidden
                          className="absolute bottom-0 left-0 h-0.5 w-1/3 rounded-full bg-[var(--agora-blue)]"
                          initial={{ x: '-100%' }}
                          animate={{ x: '300%' }}
                          transition={{ duration: 1.1, repeat: Infinity, ease: [0.65, 0, 0.35, 1] }}
                        />
                      )}
                    </motion.li>
                  );
                })}
              </ul>
              {failure && (
                <div className="mt-5 rounded-2xl bg-rose-50 p-4 text-left text-rose-700" style={{ fontSize: 'var(--text-small)' }}>
                  <p className="font-semibold">Nothing was changed for this section.</p>
                  <p className="mt-0.5">{failure}</p>
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => go('review')}>Back to review</Button>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {stage === 'done' && (
            <WhatsNext
              name={name}
              firstYear={firstYear}
              summary={`${chosen.map((s) => SECTION_LABEL[s.schoolType]).join(' and ')} ${chosen.length > 1 ? 'are' : 'is'} in ${ordinal(startingTerm)} term.`}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Sticky action bar */}
      <AnimatePresence>
        {STEPS.includes(stage) && (
          <motion.div initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 90, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }} className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--light-border)] bg-white/90 backdrop-blur-md">
            <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                  {picked.size ? chosen.map((s) => SECTION_LABEL[s.schoolType]).join(' + ') : 'No section picked'}
                </p>
                <p className="truncate text-lg font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>
                  {name} {start && end ? <span className="ml-1 text-sm font-normal text-[var(--light-text-muted)]">{dateRange(start, end)}</span> : null}
                </p>
              </div>
              {!canWrite ? (
                <span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>Only admins who manage sessions can start a year</span>
              ) : stage === 'review' ? (
                <Button variant="primary" onClick={launch}>
                  Start {name} <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
              ) : (
                <Button variant="primary" onClick={forward} disabled={!!footerNext[stage]?.problem} title={footerNext[stage]?.problem ?? undefined}>
                  {footerNext[stage]?.label} <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </LayoutGroup>
  );
}

// ------------------------------------------------------------------ pieces

function TopBar({ steps, stage, onBack }: { steps: Stage[]; stage: Stage; onBack?: () => void }) {
  const idx = stage === 'running' || stage === 'done' ? steps.length : steps.indexOf(stage);
  return (
    <div className="mb-7 flex items-center gap-3">
      {onBack && STEPS.includes(stage) ? (
        <button type="button" onClick={onBack} className="grid h-9 w-9 place-items-center rounded-full border border-[var(--light-border)] bg-white transition hover:bg-[var(--light-hover)]" aria-label="Back">
          <ArrowLeft className="h-4 w-4" />
        </button>
      ) : (
        <TransitionLink href="/dashboard/school/calendar" direction="back" className="grid h-9 w-9 place-items-center rounded-full border border-[var(--light-border)] bg-white transition hover:bg-[var(--light-hover)]" aria-label="Close">
          <X className="h-4 w-4" />
        </TransitionLink>
      )}
      <div className="flex flex-1 gap-1.5">
        {steps.map((s, i) => (
          <div key={s} className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--light-card)]">
            <motion.div className="h-full rounded-full bg-[var(--agora-blue)]" initial={false} animate={{ width: idx > i ? '100%' : idx === i ? '50%' : '0%' }} transition={{ duration: 0.4, ease: EASE }} />
          </div>
        ))}
      </div>
    </div>
  );
}

function TermEditor({
  title,
  word,
  terms,
  start,
  end,
  onChange,
  onReset,
}: {
  title?: string;
  word: string;
  terms: TermDates[];
  start: string;
  end: string;
  onChange: (t: TermDates[]) => void;
  onReset: () => void;
}) {
  const ids = terms.map((t) => ({ id: `t${t.number}`, ...t }));
  const set = (n: number, key: 'startDate' | 'endDate', v: string) => onChange(terms.map((t) => (t.number === n ? { ...t, [key]: v } : t)));
  return (
    <section className="rounded-3xl border border-[var(--light-border)] bg-white p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-semibold" style={{ fontSize: 'var(--text-body)' }}>{title ?? `${word}s`}</h3>
        <button type="button" onClick={onReset} className="text-[var(--agora-blue)] hover:underline" style={{ fontSize: 'var(--text-small)' }}>
          Use typical dates
        </button>
      </div>
      <TermTrack terms={ids} states={new Map(ids.map((t) => [t.id, 'next' as const]))} />
      <div className="mt-5 space-y-3">
        {terms.map((t, i) => {
          const gap = i > 0 && terms[i - 1].endDate && t.startDate ? Math.round((new Date(t.startDate).getTime() - new Date(terms[i - 1].endDate).getTime()) / 86_400_000) - 1 : 0;
          return (
            <div key={t.number}>
              {gap > 1 && (
                <p className="mb-2 flex items-center gap-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                  <span className="h-px flex-1 bg-[var(--light-border)]" /> {Math.round(gap / 7) >= 1 ? `${Math.round(gap / 7)} week${Math.round(gap / 7) === 1 ? '' : 's'}` : `${gap} days`} break <span className="h-px flex-1 bg-[var(--light-border)]" />
                </p>
              )}
              <div className="grid items-end gap-3 sm:grid-cols-[120px_1fr_1fr]">
                <div className="pb-2">
                  <p className="font-semibold" style={{ fontSize: 'var(--text-body)' }}>{ordinal(t.number)} {word.toLowerCase()}</p>
                  {t.startDate && t.endDate && t.startDate < t.endDate && (
                    <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{weeks(t.startDate, t.endDate)} weeks</p>
                  )}
                </div>
                <DatePicker label="Starts" value={t.startDate} onChange={(v) => set(t.number, 'startDate', v)} min={start} max={end} />
                <DatePicker label="Ends" value={t.endDate} onChange={(v) => set(t.number, 'endDate', v)} min={t.startDate || start} max={end} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function PromotionReview({
  schoolId,
  section,
  name,
  value,
  onChange,
}: {
  schoolId: string;
  section: Section;
  name: string;
  value: Promotion | undefined;
  onChange: (p: Promotion) => void;
}) {
  const { data, isLoading, isError } = useGetPromotionPreviewQuery({ schoolId, schoolType: section, name });
  const preview = data?.data;
  const [open, setOpen] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const p = value ?? { keepAll: false, holdBack: new Set<string>() };
  const groups = preview?.groups ?? [];
  const graduating = groups.filter((g) => g.graduating).reduce((n, g) => n + g.students.filter((s) => !p.holdBack.has(s.id)).length, 0);
  const toggle = (id: string) => {
    const h = new Set(p.holdBack);
    if (h.has(id)) h.delete(id);
    else h.add(id);
    onChange({ ...p, holdBack: h });
  };
  const q = query.trim().toLowerCase();
  const matches = q ? groups.flatMap((g) => g.students.filter((s) => s.name.toLowerCase().includes(q)).map((s) => ({ g, s }))).slice(0, 30) : [];

  return (
    <section className="overflow-hidden rounded-3xl border border-[var(--light-border)] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
        <div>
          <p className="font-semibold" style={{ fontSize: 'var(--text-card-title)' }}>{SECTION_LABEL[section]}</p>
          <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
            {isLoading
              ? 'Counting students…'
              : preview
                ? `${preview.total} student${preview.total === 1 ? '' : 's'}${preview.fromTerm ? ` from ${preview.fromTerm.name}` : ''}${!p.keepAll && graduating ? ` · ${graduating} graduating` : ''}${!p.keepAll && p.holdBack.size ? ` · ${p.holdBack.size} repeating` : ''}`
                : ''}
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-[var(--light-border)] bg-[var(--light-card)] p-1">
          {[
            { v: false, label: 'Move up' },
            { v: true, label: 'Stay in class' },
          ].map((o) => (
            <button
              key={String(o.v)}
              type="button"
              onClick={() => onChange({ ...p, keepAll: o.v })}
              className={cn('relative rounded-lg px-3 py-1 font-medium transition-colors', p.keepAll === o.v ? 'text-[var(--light-text-primary)]' : 'text-[var(--light-text-muted)]')}
              style={{ fontSize: 'var(--text-small)' }}
            >
              {p.keepAll === o.v && <motion.span layoutId={`promo-mode-${section}`} className="absolute inset-0 rounded-lg bg-white shadow-sm" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
              <span className="relative">{o.label}</span>
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence initial={false} mode="wait">
        {p.keepAll ? (
          <motion.p key="keep" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="px-5 pb-5 pt-3 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
            Everyone starts {name} in the class they&apos;re in now. Useful if you promoted students another way.
          </motion.p>
        ) : (
          <motion.div key="move" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pt-4">
            {isError && <p className="px-5 pb-5 text-rose-600" style={{ fontSize: 'var(--text-small)' }}>Couldn&apos;t load the classes. Go back and try again.</p>}
            {isLoading && (
              <div className="space-y-2 px-5 pb-5">
                {[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-[var(--light-card)]" />)}
              </div>
            )}
            {preview && groups.length === 0 && (
              <p className="px-5 pb-5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>No students to move yet.</p>
            )}
            {groups.length > 8 && (
              <div className="px-5 pb-3">
                <label className="flex items-center gap-2 rounded-xl border border-[var(--light-border)] px-3 py-2 focus-within:border-[var(--agora-blue)]">
                  <Search className="h-4 w-4 text-[var(--light-text-muted)]" />
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a student to hold back" className="w-full bg-transparent outline-none" style={{ fontSize: 'var(--text-small)' }} />
                </label>
                {q && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {matches.length === 0 && <span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>No one by that name.</span>}
                    {matches.map(({ g, s }) => (
                      <StudentChip key={s.id} name={`${s.name} · ${g.fromLevel}${g.fromArm ? ` ${g.fromArm}` : ''}`} held={p.holdBack.has(s.id)} onClick={() => toggle(s.id)} />
                    ))}
                  </div>
                )}
              </div>
            )}
            <ul className="divide-y divide-[var(--light-border)] border-t border-[var(--light-border)]">
              {groups.map((g) => (
                <GroupRow key={g.key} group={g} open={open === g.key} onToggle={() => setOpen(open === g.key ? null : g.key)} held={p.holdBack} onPick={toggle} />
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function GroupRow({ group, open, onToggle, held, onPick }: { group: PromotionGroup; open: boolean; onToggle: () => void; held: Set<string>; onPick: (id: string) => void }) {
  const repeating = group.students.filter((s) => held.has(s.id)).length;
  const from = `${group.fromLevel}${group.fromArm ? ` ${group.fromArm}` : ''}`;
  const to = group.graduating ? 'Graduates' : `${group.toLevel ?? '—'}${group.toArm ? ` ${group.toArm}` : ''}`;
  return (
    <li>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-[var(--light-hover)]">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2 font-medium" style={{ fontSize: 'var(--text-body)' }}>
            {from}
            <ArrowRight className="h-3.5 w-3.5 text-[var(--light-text-muted)]" />
            <span className={cn('inline-flex items-center gap-1', group.graduating && 'text-emerald-700')}>
              {group.graduating && <GraduationCap className="h-4 w-4" />}
              {to}
            </span>
          </span>
        </span>
        <AnimatePresence initial={false}>
          {repeating > 0 && (
            <motion.span initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-700" style={{ fontSize: 'var(--text-tiny)' }}>
              <Repeat2 className="h-3 w-3" /> {repeating} repeating
            </motion.span>
          )}
        </AnimatePresence>
        <span className="tabular-nums text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>{group.students.length}</span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronDown className="h-4 w-4 text-[var(--light-text-muted)]" />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: EASE }} className="overflow-hidden">
            <div className="px-5 pb-4">
              <p className="mb-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                Tap a student to keep them in {group.fromLevel}{group.graduating ? ' instead of graduating' : ''}.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {group.students.map((s) => (
                  <StudentChip key={s.id} name={s.name || 'Unnamed student'} held={held.has(s.id)} onClick={() => onPick(s.id)} />
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

function StudentChip({ name, held, onClick }: { name: string; held: boolean; onClick: () => void }) {
  return (
    <motion.button
      type="button"
      layout
      whileTap={{ scale: 0.96 }}
      onClick={onClick}
      aria-pressed={held}
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 transition-colors',
        held ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-[var(--light-border)] bg-white text-[var(--light-text-secondary)] hover:border-slate-300',
      )}
      style={{ fontSize: 'var(--text-small)' }}
    >
      {held && <Repeat2 className="h-3 w-3" />}
      {name}
      {held && <span className="font-medium">· repeats</span>}
    </motion.button>
  );
}

function RunIcon({ state }: { state?: RunState[string] }) {
  if (state === 'working') return <Loader2 className="h-5 w-5 animate-spin text-[var(--agora-blue)]" />;
  if (state === 'done') return <DrawCheck size={20} />;
  if (state === 'failed') return <span className="grid h-5 w-5 place-items-center rounded-full bg-rose-500 text-white"><X className="h-3.5 w-3.5" /></span>;
  return <span className="h-5 w-5 rounded-full border-2 border-[var(--light-border)]" />;
}

