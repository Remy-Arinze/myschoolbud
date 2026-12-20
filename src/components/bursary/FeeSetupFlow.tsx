'use client';

/**
 * Fee plan builder — create or edit a standing fee.
 *
 * A fee plan ("School fees", "Bus") bills itself every term or session; one-off fee plans cover trips and
 * events. Everything but the amounts is defaulted and shown as pills the bursar taps only to change:
 * how often, who pays, when it is due. Any item can switch to "price by class" (JSS ₦150k, SSS ₦180k)
 * inside the same fee plan. Edits apply from the next bill — bills already sent never change.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Bot, Check, CheckCircle2, Clock3, History, Layers, Loader2, Plus, Repeat, Rocket, Users, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { TransitionLink } from '@/components/ui/PageTransition';
import { PermissionResource, PermissionType, useCurrentAdminPermissions } from '@/hooks/usePermissions';
import { cn } from '@/lib/utils';
import {
  BursaryOptions,
  FeeRecurrence,
  PocketBody,
  PocketDetail,
  TargetScope,
  bursaryError,
  useCreatePocketMutation,
  useGetBudBundleQuery,
  useGetBursaryOptionsQuery,
  useGetFeeAudienceQuery,
  useGetFeeSetupHintsQuery,
  usePreviewPocketEditMutation,
  useUpdatePocketMutation,
} from '@/lib/store/api/bursaryApi';
import type { PricePreview, PriceSaveOptions } from '@/lib/store/api/bursaryApi';
import { PriceChangeSheet } from './PriceChangeSheet';
import { AnimatedMoney, formatDate, localDay, naira } from './kit';
import { BLANK_TEMPLATE, FEE_TEMPLATES, FeeTemplate, RECURRENCE_LABEL, SUGGESTED_ITEMS, templateFor } from './feeTemplates';

// ------------------------------------------------------------------ helpers

type Stage = 'pick' | 'build' | 'review' | 'done';
type Sheet = null | 'schedule' | 'who' | 'due';
type Level = BursaryOptions['levels'][number];

interface Line {
  key: string;
  name: string;
  categoryId?: string;
  amount: string;
  isOptional: boolean;
  /** null = same price for everyone; otherwise price per class level (blank = class not charged). */
  rates: Record<string, string> | null;
}

const uid = () => Math.random().toString(36).slice(2, 10);
const toNumber = (s: string | undefined) => Number((s || '').replace(/,/g, '')) || 0;
const pretty = (raw: string) => {
  const clean = raw.replace(/[^\d.]/g, '');
  const [whole, frac] = clean.split('.');
  const w = whole ? Number(whole).toLocaleString('en-NG') : '';
  return frac !== undefined ? `${w}.${frac.slice(0, 2)}` : w;
};
const fmt = (n: number) => (n ? n.toLocaleString('en-NG') : '');
const isoDay = (d: Date) => localDay(d);
const today = () => new Date(new Date().toDateString());
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
const EASE = [0.22, 1, 0.36, 1] as const;

const DUE_OFFSETS = [
  { days: 0, label: 'On resumption day' },
  { days: 7, label: '1 week in' },
  { days: 14, label: '2 weeks in' },
  { days: 30, label: '1 month in' },
];

const SCHEDULES: Array<{ value: FeeRecurrence; title: string; body: string }> = [
  { value: 'PER_TERM', title: 'Every term', body: 'Bills itself each new term. Most school fees.' },
  { value: 'PER_SESSION', title: 'Every session', body: 'Once a year: books, exams, new-intake fees.' },
  { value: 'ONE_OFF', title: 'Just once', body: 'A trip, an event, a one-time levy.' },
];

// ------------------------------------------------------------------ component

export function FeeSetupFlow({ existing }: { existing?: PocketDetail }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const editing = !!existing;
  const { hasPermission } = useCurrentAdminPermissions();
  const canManage = hasPermission(PermissionResource.BURSARY, PermissionType.ADMIN);

  const { data: optionsRes } = useGetBursaryOptionsQuery();
  const { data: hintsRes } = useGetFeeSetupHintsQuery();
  const { data: budRes } = useGetBudBundleQuery();
  const bud = budRes?.data;
  const options = optionsRes?.data;
  const lastAmounts = hintsRes?.data.lastAmounts ?? {};
  const lastFor = (n: string) => lastAmounts[n.trim().toLowerCase()];

  const [create, { isLoading: creating }] = useCreatePocketMutation();
  const [update, { isLoading: updating }] = useUpdatePocketMutation();
  const [previewEdit, { isLoading: previewing }] = usePreviewPocketEditMutation();
  const [priceSheet, setPriceSheet] = useState<PricePreview | null>(null);

  // ---- state (seeded from the fee plan when editing)
  const [stage, setStage] = useState<Stage>(editing ? 'build' : 'pick');
  const [direction, setDirection] = useState(1);
  const [template, setTemplate] = useState<FeeTemplate | null>(existing ? templateFor(existing.template) : null);
  const [name, setName] = useState(existing?.name ?? '');
  const [note, setNote] = useState(existing?.description ?? '');
  const [recurrence, setRecurrence] = useState<FeeRecurrence>(existing?.recurrence ?? 'PER_TERM');
  const [autoBill, setAutoBill] = useState(existing?.autoBill ?? true);
  const [includesBud, setIncludesBud] = useState(existing?.includesBud ?? false);
  const [dueOffset, setDueOffset] = useState(existing?.dueOffsetDays ?? 14);
  const [dueDate, setDueDate] = useState(existing?.dueDate ? String(existing.dueDate).slice(0, 10) : isoDay(addDays(today(), 14)));
  const [everyone, setEveryone] = useState(existing ? existing.targets.some((t) => t.scope === 'SCHOOL') : true);
  const [targets, setTargets] = useState<Set<string>>(() => new Set((existing?.targets ?? []).filter((t) => t.scope !== 'SCHOOL').map((t) => `${t.scope}:${t.scopeId}`)));
  const [lines, setLines] = useState<Line[]>(
    () =>
      existing?.lines.map((l) => ({
        key: uid(),
        name: l.name,
        categoryId: l.categoryId,
        amount: fmt(l.amount),
        isOptional: l.isOptional,
        rates: l.rates.length ? Object.fromEntries(l.rates.map((r) => [r.classLevelId, fmt(r.amount)])) : null,
      })) ?? [],
  );
  const [startNow, setStartNow] = useState(true);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [done, setDone] = useState<{ id: string; created: number; expected: number; waiting: string | null } | null>(null);

  // ---- the period the first bill lands in (mirrors the server's choice)
  const activeSession = useMemo(() => {
    const active = (options?.sessions ?? []).filter((s) => s.status === 'ACTIVE');
    return [...active].sort((a, b) => (a.terms[0]?.startDate ?? '').localeCompare(b.terms[0]?.startDate ?? ''))[0];
  }, [options]);
  const activeTerm = useMemo(() => {
    const now = new Date();
    return activeSession?.terms.find((t) => t.status === 'ACTIVE') ?? activeSession?.terms.find((t) => new Date(t.startDate) <= now && new Date(t.endDate) >= now);
  }, [activeSession]);
  const firstBillLabel =
    recurrence === 'PER_SESSION'
      ? activeSession
        ? `${activeSession.name} session`
        : null
      : activeTerm
        ? `${activeTerm.name} ${activeSession?.name ?? ''}`.trim()
        : recurrence === 'ONE_OFF' && activeSession
          ? 'Now'
          : null;

  // ---- audience
  const isTertiary = !!options?.schoolTypes?.hasTertiary;
  const isBasic = !options?.schoolTypes || options.schoolTypes.hasPrimary || options.schoolTypes.hasSecondary;
  const templates = FEE_TEMPLATES.filter((t) => !t.only || (t.only === 'TERTIARY' ? isTertiary : isBasic));

  const levelGroups = useMemo(() => {
    const m = new Map<string, Level[]>();
    for (const l of options?.levels ?? []) m.set(l.type || 'OTHER', [...(m.get(l.type || 'OTHER') ?? []), l]);
    return [...m.entries()];
  }, [options]);
  const entryKeys = useMemo(() => levelGroups.map(([, ls]) => `CLASS_LEVEL:${ls[0].id}`), [levelGroups]);
  const finalKeys = useMemo(() => levelGroups.map(([, ls]) => `CLASS_LEVEL:${ls[ls.length - 1].id}`), [levelGroups]);

  /** Class levels the fee plan reaches — the rows of "price by class". */
  const audienceLevels = useMemo<Level[]>(() => {
    const all = options?.levels ?? [];
    if (everyone) return all;
    return all.filter(
      (l) => targets.has(`CLASS_LEVEL:${l.id}`) || l.classArms.some((a) => targets.has(`CLASS_ARM:${a.id}`)) || (l.facultyId ? targets.has(`FACULTY:${l.facultyId}`) : false),
    );
  }, [options, everyone, targets]);

  const targetBody = useMemo<PocketBody['targets']>(
    () =>
      everyone
        ? [{ scope: 'SCHOOL' }]
        : [...targets].map((k) => {
            const [scope, scopeId] = k.split(':');
            return { scope: scope as TargetScope, scopeId };
          }),
    [everyone, targets],
  );
  const audienceReady = !!options && (everyone || targets.size > 0) && stage !== 'pick';
  const { data: audienceRes, isFetching: counting } = useGetFeeAudienceQuery(
    { academicSessionId: activeSession?.id ?? null, termId: recurrence === 'PER_SESSION' ? null : (activeTerm?.id ?? null), targets: targetBody },
    { skip: !audienceReady },
  );
  const byClass = useMemo(() => audienceRes?.data.byClass ?? [], [audienceRes]);
  const studentCount = audienceReady ? (audienceRes?.data.studentCount ?? null) : 0;

  const whoLabel = useMemo(() => {
    if (everyone) return 'Everyone';
    const names: string[] = [];
    for (const k of targets) {
      const [scope, id] = k.split(':');
      if (scope === 'CLASS_LEVEL') names.push(options?.levels.find((l) => l.id === id)?.name ?? 'Class');
      else if (scope === 'FACULTY') names.push(options?.faculties.find((f) => f.id === id)?.name ?? 'Faculty');
      else if (scope === 'CLASS_ARM') {
        const lvl = options?.levels.find((l) => l.classArms.some((a) => a.id === id));
        names.push(`${lvl?.name ?? ''} ${lvl?.classArms.find((a) => a.id === id)?.name ?? ''}`.trim());
      }
    }
    if (!names.length) return 'No one yet';
    return names.length > 3 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', ');
  }, [everyone, targets, options]);

  // ---- money: per class level, then ranges and the expected total
  const lineAmountFor = (l: Line, levelId: string | null) => (l.rates ? (levelId ? toNumber(l.rates[levelId]) : 0) || toNumber(l.amount) : toNumber(l.amount));
  // The Bud AI plan line rides on every bill of a per-term plan that includes it.
  const budOn = includesBud && recurrence === 'PER_TERM';
  const budRate = budOn ? (bud?.rate ?? 0) : 0;
  const totalFor = (levelId: string | null) => lines.filter((l) => !l.isOptional).reduce((a, l) => a + lineAmountFor(l, levelId), 0) + budRate;
  const priced = audienceLevels.length ? audienceLevels.map((l) => totalFor(l.id)) : [totalFor(null)];
  const minEach = Math.min(...priced);
  const maxEach = Math.max(...priced);
  const optionalTotal = lines.filter((l) => l.isOptional).reduce((a, l) => a + Math.max(toNumber(l.amount), ...Object.values(l.rates ?? {}).map(toNumber)), 0);
  const expected = byClass.length ? byClass.reduce((a, c) => a + c.students * totalFor(c.classLevelId), 0) : minEach * (studentCount ?? 0);

  const dueLabel =
    recurrence === 'ONE_OFF'
      ? `Due ${formatDate(dueDate, { day: 'numeric', month: 'short' })}`
      : `Due ${DUE_OFFSETS.find((d) => d.days === dueOffset)?.label.toLowerCase() ?? `${dueOffset} days in`}`;

  // ------------------------------------------------------------------ transitions

  const go = (next: Stage) => {
    const order: Stage[] = ['pick', 'build', 'review', 'done'];
    setDirection(order.indexOf(next) >= order.indexOf(stage) ? 1 : -1);
    setSheet(null);
    setStage(next);
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  };

  const pickTemplate = (t: FeeTemplate) => {
    setTemplate(t);
    setName(t.defaultName);
    setRecurrence(t.recurrence);
    setAutoBill(t.recurrence !== 'ONE_OFF');
    if (t.audience === 'ALL' || !levelGroups.length) {
      setEveryone(true);
      setTargets(new Set());
    } else {
      setEveryone(false);
      setTargets(new Set(t.audience === 'ENTRY' ? entryKeys : finalKeys));
    }
    setLines(
      t.lines.map((l) => {
        const last = lastFor(l.name);
        return { key: uid(), name: l.name, amount: last ? fmt(last) : '', isOptional: !!l.isOptional, rates: null };
      }),
    );
    go('build');
  };

  // ------------------------------------------------------------------ validation & save

  const problems: string[] = [];
  if (!name.trim()) problems.push('Give the fee plan a name');
  if (!everyone && targets.size === 0) problems.push('Choose who pays');
  if (!lines.length) problems.push('Add at least one item');
  if (lines.some((l) => !l.name.trim())) problems.push('Every item needs a name');
  if (lines.some((l) => (l.rates ? !Object.values(l.rates).some((v) => toNumber(v) > 0) && toNumber(l.amount) <= 0 : toNumber(l.amount) <= 0))) problems.push('Every item needs an amount');
  if (recurrence === 'ONE_OFF' && !dueDate) problems.push('Pick a due date');

  const body = (): PocketBody => ({
    name: name.trim(),
    description: note.trim() || undefined,
    template: template?.id,
    recurrence,
    autoBill,
    includesBud: budOn,
    dueOffsetDays: dueOffset,
    dueDate: recurrence === 'ONE_OFF' ? dueDate : undefined,
    targets: targetBody,
    lines: lines.map((l) => ({
      ...(l.categoryId ? { categoryId: l.categoryId } : { itemName: l.name.trim() }),
      // With class prices, the plain amount (if any) covers everyone else.
      amount: toNumber(l.amount),
      isOptional: l.isOptional,
      ...(l.rates
        ? {
            rates: Object.fromEntries(
              Object.entries(l.rates)
                .filter(([id, v]) => toNumber(v) > 0 && audienceLevels.some((a) => a.id === id))
                .map(([id, v]) => [id, toNumber(v)]),
            ),
          }
        : {}),
    })),
  });

  /** Editing: see what the edit changes first. No price changes → save straight away. */
  const reviewEdit = async () => {
    if (!existing) return;
    if (problems.length) return toast.error(problems[0]);
    try {
      const r = (await previewEdit({ id: existing.id, body: body() }).unwrap()).data;
      if (!r.fees.length) return saveEdit({ effective: 'NEXT_BILL' });
      setPriceSheet(r);
    } catch (e) {
      toast.error(bursaryError(e, 'Could not check your changes'));
    }
  };

  const saveEdit = async (opts: PriceSaveOptions) => {
    if (!existing) return;
    try {
      const { result } = (await update({ id: existing.id, body: { ...body(), ...opts } }).unwrap()).data;
      const msg = {
        PENDING: 'Sent for approval — nothing changes until it’s approved',
        SCHEDULED: `Scheduled — new prices from ${result.startsLabel}`,
        APPLIED:
          opts.effective === 'NOW'
            ? `${(result.billsChanged ?? 0).toLocaleString()} bill${result.billsChanged === 1 ? '' : 's'} updated`
            : priceSheet
              ? `Saved — new prices from ${result.startsLabel}`
              : 'Saved',
        REJECTED: 'Saved',
        CANCELLED: 'Saved',
      }[result.status];
      toast.success(msg);
      setPriceSheet(null);
      router.push(`/dashboard/school/bursary/plans/${existing.id}`, { transitionTypes: ['nav-back'] } as never);
    } catch (e) {
      toast.error(bursaryError(e, 'Could not save'));
    }
  };

  const submit = async () => {
    if (problems.length) return toast.error(problems[0]);
    try {
      if (editing && existing) return reviewEdit();
      const res = await create({ ...body(), startNow }).unwrap();
      setDone({
        id: res.data.pocket.id,
        created: res.data.issued?.created ?? 0,
        expected,
        waiting: !startNow ? (recurrence === 'ONE_OFF' ? 'Bill it from the fee plan when you are ready.' : 'It will bill itself when the next term starts.') : res.data.notBilledReason,
      });
      go('done');
    } catch (e) {
      toast.error(bursaryError(e, 'Could not save'));
    }
  };

  // ------------------------------------------------------------------ render

  const slide = {
    initial: (d: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: 48 * d }),
    animate: { opacity: 1, x: 0, transition: { duration: 0.35, ease: EASE } },
    exit: (d: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: -48 * d, transition: { duration: 0.2 } }),
  };
  const back = () => {
    if (stage === 'review') return go('build');
    if (stage === 'build' && !editing) return go('pick');
    router.push(editing && existing ? `/dashboard/school/bursary/plans/${existing.id}` : '/dashboard/school/bursary/plans', { transitionTypes: ['nav-back'] } as never);
  };
  const busy = creating || updating;

  // Editing: per-class prices need the class list, so don't show half-priced numbers before it arrives.
  if (editing && !options) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <div className="h-12 w-2/3 animate-pulse rounded-xl bg-[var(--light-card)]" />
        <div className="flex gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-8 w-36 animate-pulse rounded-full bg-[var(--light-card)]" />
          ))}
        </div>
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-2xl bg-[var(--light-card)]" />
        ))}
      </div>
    );
  }

  return (
    <LayoutGroup>
      <div className="mx-auto w-full max-w-3xl pb-32">
        <TopBar stage={stage} editing={editing} onBack={back} />

        <AnimatePresence mode="wait" custom={direction} initial={false}>
          {stage === 'pick' && (
            <motion.div key="pick" custom={direction} variants={slide} initial="initial" animate="animate" exit="exit">
              <PickStage templates={templates} loading={!options} onPick={pickTemplate} />
            </motion.div>
          )}

          {stage === 'build' && template && (
            <motion.div key="build" custom={direction} variants={slide} initial="initial" animate="animate" exit="exit">
              <div className="flex items-center gap-3">
                <TemplateIcon template={template} size="lg" />
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Name this fee plan"
                  aria-label="Fee plan name"
                  autoFocus={!name}
                  className="min-w-0 flex-1 rounded-lg bg-transparent text-2xl font-semibold tracking-tight outline-none ring-[var(--agora-blue)] focus:bg-white focus:px-2 focus:ring-2 sm:text-3xl"
                  style={{ fontFamily: 'var(--font-heading)' }}
                />
              </div>
              {editing && (
                <p className="mt-3 rounded-xl bg-[color-mix(in_srgb,var(--agora-blue)_8%,white)] px-3 py-2 text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-small)' }}>
                  New prices start from the next bill. When you review, you can choose next session or this term’s bills instead.
                </p>
              )}

              <div className="mt-5 space-y-2">
                <Question
                  n={1}
                  id="schedule"
                  sheet={sheet}
                  setSheet={setSheet}
                  icon={<Repeat className="h-4 w-4" />}
                  question="How often is it charged?"
                  answer={
                    <>
                      {RECURRENCE_LABEL[recurrence]}
                      {recurrence !== 'ONE_OFF' && <span className="font-normal text-[var(--light-text-muted)]"> · {autoBill ? 'bills itself' : 'you bill it'}</span>}
                    </>
                  }
                >
                  <ScheduleSheet
                    value={recurrence}
                    autoBill={autoBill}
                    onChange={(r) => {
                      if (r === 'ONE_OFF') setAutoBill(false);
                      else if (recurrence === 'ONE_OFF') setAutoBill(true);
                      setRecurrence(r);
                    }}
                    setAutoBill={setAutoBill}
                  />
                </Question>
                <Question
                  n={2}
                  id="who"
                  sheet={sheet}
                  setSheet={setSheet}
                  icon={<Users className="h-4 w-4" />}
                  question="Who pays?"
                  answer={
                    <>
                      {whoLabel}
                      <span className="font-normal text-[var(--light-text-muted)]">
                        {' · '}
                        {counting || studentCount === null || !options ? <Loader2 className="inline h-3 w-3 animate-spin" /> : `${studentCount.toLocaleString()} student${studentCount === 1 ? '' : 's'}`}
                      </span>
                    </>
                  }
                >
                  <WhoSheet options={options} levelGroups={levelGroups} everyone={everyone} targets={targets} entryKeys={entryKeys} finalKeys={finalKeys} setEveryone={setEveryone} setTargets={setTargets} isTertiary={isTertiary} byClass={byClass} />
                </Question>
                <Question n={3} id="due" sheet={sheet} setSheet={setSheet} icon={<Clock3 className="h-4 w-4" />} question="When is it due?" answer={dueLabel}>
                  {recurrence === 'ONE_OFF' ? (
                    <DueDateSheet
                      value={dueDate}
                      onPick={(d, close) => {
                        setDueDate(d);
                        if (close) setSheet(null);
                      }}
                    />
                  ) : (
                    <DueOffsetSheet value={dueOffset} onPick={setDueOffset} />
                  )}
                </Question>
              </div>

              <ItemsEditor lines={lines} setLines={setLines} lastFor={lastFor} levels={audienceLevels} levelGroups={levelGroups} byClass={byClass} onDone={() => problems.length === 0 && go('review')} />

              {recurrence === 'PER_TERM' && <BudOption on={budOn} onChange={setIncludesBud} rate={bud?.rate ?? null} canBuy={bud?.canBuy ?? false} />}
            </motion.div>
          )}

          {stage === 'review' && template && (
            <motion.div key="review" custom={direction} variants={slide} initial="initial" animate="animate" exit="exit">
              <ReviewStage
                template={template}
                name={name}
                recurrence={recurrence}
                autoBill={autoBill}
                budRate={budRate}
                whoLabel={whoLabel}
                dueLabel={dueLabel}
                lines={lines}
                levels={audienceLevels}
                totalFor={totalFor}
                minEach={minEach}
                maxEach={maxEach}
                optionalTotal={optionalTotal}
                studentCount={studentCount}
                expected={expected}
                note={note}
                setNote={setNote}
                editing={editing}
                firstBillLabel={firstBillLabel}
                startNow={startNow}
                setStartNow={setStartNow}
                onEdit={(s) => {
                  go('build');
                  setSheet(s);
                }}
              />
            </motion.div>
          )}

          {stage === 'done' && done && template && (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35, ease: EASE }}>
              <DoneStage
                name={name}
                recurring={recurrence !== 'ONE_OFF'}
                id={done.id}
                created={done.created}
                expected={done.created ? done.expected : 0}
                waiting={done.waiting}
                onAnother={() => {
                  setDone(null);
                  setTemplate(null);
                  setLines([]);
                  setNote('');
                  go('pick');
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Sticky action bar */}
      <AnimatePresence>
        {(stage === 'build' || stage === 'review') && (
          <motion.div initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 90, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }} className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--light-border)] bg-white/90 backdrop-blur-md">
            <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                  Total per student{optionalTotal > 0 ? ` · +${naira(optionalTotal)} optional` : ''}
                </p>
                <p className="tabular-money truncate text-xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>
                  {minEach === maxEach ? (
                    <AnimatedMoney value={maxEach} />
                  ) : (
                    <span>
                      {naira(minEach, { compact: true })} – {naira(maxEach, { compact: true })}
                    </span>
                  )}
                  {studentCount ? (
                    <span className="ml-2 text-sm font-normal text-[var(--light-text-muted)]">
                      ≈ {naira(expected, { compact: true })} total from {studentCount.toLocaleString()}
                    </span>
                  ) : null}
                </p>
              </div>
              {stage === 'build' ? (
                editing ? (
                  canManage ? (
                    <Button variant="primary" onClick={reviewEdit} isLoading={previewing || (updating && !priceSheet)} disabled={!lines.length}>
                      Review changes <ArrowRight className="ml-1 h-4 w-4" />
                    </Button>
                  ) : (
                    <span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                      Only bursary admins can change fee plans
                    </span>
                  )
                ) : (
                  <Button variant="primary" onClick={() => (problems.length ? toast.error(problems[0]) : go('review'))} disabled={!lines.length}>
                    Review <ArrowRight className="ml-1 h-4 w-4" />
                  </Button>
                )
              ) : canManage ? (
                <Button variant="primary" onClick={submit} isLoading={busy} disabled={problems.length > 0}>
                  {editing ? (
                    <>
                      <Check className="mr-1 h-4 w-4" /> Save changes
                    </>
                  ) : (
                    <>
                      <Rocket className="mr-1 h-4 w-4" />
                      {startNow && firstBillLabel && studentCount
                        ? expected > 0
                          ? `Create & bill ${studentCount.toLocaleString()}`
                          : `Create & offer to ${studentCount.toLocaleString()}`
                        : 'Create fee plan'}
                    </>
                  )}
                </Button>
              ) : (
                <span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                  Only bursary admins can create fee plans
                </span>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <PriceChangeSheet
        open={!!priceSheet}
        onClose={() => setPriceSheet(null)}
        planName={name.trim() || existing?.name || 'Fee plan'}
        preview={priceSheet}
        saving={updating}
        onConfirm={saveEdit}
      />
    </LayoutGroup>
  );
}

// ------------------------------------------------------------------ pieces

export function TemplateIcon({ template, size = 'md', layoutKey }: { template: FeeTemplate; size?: 'sm' | 'md' | 'lg'; layoutKey?: string }) {
  const Icon = template.icon;
  const box = size === 'lg' ? 'h-12 w-12 rounded-2xl' : size === 'sm' ? 'h-9 w-9 rounded-xl' : 'h-11 w-11 rounded-xl';
  const glyph = size === 'lg' ? 'h-6 w-6' : size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  return (
    <motion.span layoutId={layoutKey ?? `tpl-icon-${template.id}`} className={cn('grid shrink-0 place-items-center bg-gradient-to-br text-white shadow-md', box, template.tone)}>
      <Icon className={glyph} />
    </motion.span>
  );
}

function TopBar({ stage, editing, onBack }: { stage: Stage; editing: boolean; onBack: () => void }) {
  const steps = editing ? ['build', 'review'] : ['pick', 'build', 'review'];
  const idx = stage === 'done' ? steps.length : steps.indexOf(stage);
  return (
    <div className="mb-6 flex items-center gap-3">
      {stage !== 'done' && (
        <button type="button" onClick={onBack} className="grid h-9 w-9 place-items-center rounded-full border border-[var(--light-border)] bg-white transition hover:bg-[var(--light-hover)]" aria-label="Back">
          <ArrowLeft className="h-4 w-4" />
        </button>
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

function PickStage({ templates, loading, onPick }: { templates: FeeTemplate[]; loading: boolean; onPick: (t: FeeTemplate) => void }) {
  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>New fee plan</h1>
      <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
        Set a fee up once and it bills itself every term, every session, or once. Pick a starting point.
      </p>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {loading
          ? Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-40 animate-pulse rounded-2xl bg-[var(--light-card)]" />)
          : [...templates, BLANK_TEMPLATE].map((t, i) => (
              <motion.button
                key={t.id}
                type="button"
                onClick={() => onPick(t)}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0, transition: { delay: i * 0.035, duration: 0.35, ease: EASE } }}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                className="group flex h-full flex-col rounded-2xl border border-[var(--light-border)] bg-white p-4 text-left shadow-sm transition-shadow hover:shadow-[0_10px_30px_rgba(2,23,61,0.10)]"
              >
                <TemplateIcon template={t} />
                <span className="mt-4 block font-semibold" style={{ fontSize: 'var(--text-body)' }}>{t.title}</span>
                <span className="mt-0.5 block flex-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{t.blurb}</span>
                {t.id !== 'blank' && (
                  <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-full bg-[var(--light-card)] px-2 py-0.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                    <Repeat className="h-3 w-3" /> {RECURRENCE_LABEL[t.recurrence]}
                  </span>
                )}
              </motion.button>
            ))}
      </div>
    </div>
  );
}

/** One setup question: shows its current answer; opens in place to change it (one open at a time). */
function Question({
  n,
  id,
  sheet,
  setSheet,
  icon,
  question,
  answer,
  children,
}: {
  n: number;
  id: Exclude<Sheet, null>;
  sheet: Sheet;
  setSheet: (s: Sheet) => void;
  icon: React.ReactNode;
  question: string;
  answer: React.ReactNode;
  children: React.ReactNode;
}) {
  const open = sheet === id;
  return (
    <motion.div layout className={cn('overflow-hidden rounded-2xl border bg-white transition-colors', open ? 'border-[var(--agora-blue)] shadow-[0_8px_24px_rgba(37,99,235,0.08)]' : 'border-[var(--light-border)] hover:border-slate-300')}>
      <button type="button" onClick={() => setSheet(open ? null : id)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
        <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors', open ? 'bg-[var(--agora-blue)] text-white' : 'bg-slate-100 text-slate-500')}>{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            {n}. {question}
          </span>
          <span className="block truncate font-semibold" style={{ fontSize: 'var(--text-body)' }}>
            {answer}
          </span>
        </span>
        <span className={cn('shrink-0 rounded-full px-2.5 py-1 font-medium transition', open ? 'bg-[var(--agora-blue)] text-white' : 'text-[var(--agora-blue)] hover:bg-[color-mix(in_srgb,var(--agora-blue)_8%,white)]')} style={{ fontSize: 'var(--text-tiny)' }}>
          {open ? 'Done' : 'Change'}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: EASE }} className="overflow-hidden">
            <div className="border-t border-[var(--light-border)] px-4 pb-4 pt-3">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function ScheduleSheet({ value, autoBill, onChange, setAutoBill }: { value: FeeRecurrence; autoBill: boolean; onChange: (r: FeeRecurrence) => void; setAutoBill: (v: boolean) => void }) {
  return (
    <div>
      <div className="grid gap-2 sm:grid-cols-3">
        {SCHEDULES.map((s) => {
          const on = value === s.value;
          return (
            <button key={s.value} type="button" onClick={() => onChange(s.value)} className={cn('relative rounded-xl border p-3 text-left transition', on ? 'border-[var(--agora-blue)] bg-[color-mix(in_srgb,var(--agora-blue)_6%,white)]' : 'border-[var(--light-border)] hover:border-slate-300')}>
              {on && (
                <motion.span layoutId="schedule-dot" className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-[var(--agora-blue)] text-white">
                  <Check className="h-3 w-3" />
                </motion.span>
              )}
              <span className="block font-semibold" style={{ fontSize: 'var(--text-small)' }}>{s.title}</span>
              <span className="mt-0.5 block pr-5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{s.body}</span>
            </button>
          );
        })}
      </div>
      {value !== 'ONE_OFF' && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-[var(--light-card)] px-3 py-2.5">
          <span>
            <span className="block font-medium" style={{ fontSize: 'var(--text-small)' }}>Bill automatically</span>
            <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
              When each {value === 'PER_TERM' ? 'term' : 'session'} starts, and for students who join late. Off: you press “Bill” yourself.
            </span>
          </span>
          <Switch on={autoBill} onChange={setAutoBill} label="Bill automatically" />
        </div>
      )}
    </div>
  );
}

function WhoSheet({
  options,
  levelGroups,
  everyone,
  targets,
  entryKeys,
  finalKeys,
  setEveryone,
  setTargets,
  isTertiary,
  byClass,
}: {
  options?: BursaryOptions;
  levelGroups: Array<[string, Level[]]>;
  everyone: boolean;
  targets: Set<string>;
  entryKeys: string[];
  finalKeys: string[];
  setEveryone: (v: boolean) => void;
  setTargets: (s: Set<string>) => void;
  isTertiary: boolean;
  byClass: Array<{ classLevelId: string | null; students: number }>;
}) {
  const sameSet = (keys: string[]) => !everyone && keys.length === targets.size && keys.every((k) => targets.has(k));
  const pickSet = (keys: string[]) => {
    setEveryone(false);
    setTargets(new Set(keys));
  };
  const toggle = (k: string) => {
    const next = new Set(everyone ? [] : targets);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    setEveryone(false);
    setTargets(next);
  };
  const count = (levelId: string) => byClass.find((c) => c.classLevelId === levelId)?.students;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <ChoiceChip
          on={everyone}
          onClick={() => {
            setEveryone(true);
            setTargets(new Set());
          }}
        >
          Everyone
        </ChoiceChip>
        {levelGroups.length > 1 &&
          levelGroups.map(([type, ls]) => {
            const keys = ls.map((l) => `CLASS_LEVEL:${l.id}`);
            return (
              <ChoiceChip key={type} on={sameSet(keys)} onClick={() => pickSet(keys)}>
                All {type === 'TERTIARY' ? 'departments' : type.toLowerCase()}
              </ChoiceChip>
            );
          })}
        {entryKeys.length > 0 && (
          <ChoiceChip on={sameSet(entryKeys)} onClick={() => pickSet(entryKeys)}>
            New intake classes
          </ChoiceChip>
        )}
        {finalKeys.length > 0 && (
          <ChoiceChip on={sameSet(finalKeys)} onClick={() => pickSet(finalKeys)}>
            Final-year classes
          </ChoiceChip>
        )}
      </div>

      {isTertiary && (options?.faculties.length ?? 0) > 0 && (
        <div>
          <p className="mb-2 font-medium text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>FACULTIES</p>
          <div className="flex flex-wrap gap-2">
            {options!.faculties.map((f) => (
              <ChoiceChip key={f.id} on={!everyone && targets.has(`FACULTY:${f.id}`)} onClick={() => toggle(`FACULTY:${f.id}`)}>
                {f.name}
              </ChoiceChip>
            ))}
          </div>
        </div>
      )}

      {levelGroups.map(([type, ls]) => (
        <div key={type}>
          <p className="mb-2 font-medium uppercase text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            {type === 'TERTIARY' ? 'Departments' : type.toLowerCase()}
          </p>
          <div className="flex flex-wrap gap-2">
            {ls.map((l) => {
              const on = !everyone && targets.has(`CLASS_LEVEL:${l.id}`);
              const arms = !everyone ? l.classArms.filter((a) => targets.has(`CLASS_ARM:${a.id}`)).length : 0;
              const n = count(l.id);
              return (
                <ChoiceChip key={l.id} on={on} onClick={() => toggle(`CLASS_LEVEL:${l.id}`)}>
                  {l.name}
                  {arms > 0 && !on && <span className="opacity-60"> · {arms} arm{arms === 1 ? '' : 's'}</span>}
                  {on && n !== undefined && <span className="opacity-70"> · {n}</span>}
                </ChoiceChip>
              );
            })}
          </div>
        </div>
      ))}
      {options && !options.levels.length && (
        <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>No classes set up yet — this fee plan goes to everyone.</p>
      )}
    </div>
  );
}

function DueOffsetSheet({ value, onPick }: { value: number; onPick: (d: number) => void }) {
  return (
    <div>
      <p className="mb-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>Each bill is due this long after the term or session starts.</p>
      <div className="flex flex-wrap items-center gap-2">
        {DUE_OFFSETS.map((d) => (
          <ChoiceChip key={d.days} on={value === d.days} onClick={() => onPick(d.days)}>
            {d.label}
          </ChoiceChip>
        ))}
        <label className={cn('inline-flex items-center gap-2 rounded-full border px-3 py-1', !DUE_OFFSETS.some((d) => d.days === value) ? 'border-[var(--agora-blue)]' : 'border-[var(--light-border)]')} style={{ fontSize: 'var(--text-small)' }}>
          <input type="number" min={0} max={180} value={value} onChange={(e) => onPick(Math.max(0, Math.min(180, Number(e.target.value) || 0)))} className="w-12 bg-transparent text-right outline-none" aria-label="Days after the start" />
          days in
        </label>
      </div>
    </div>
  );
}

function DueDateSheet({ value, onPick }: { value: string; onPick: (d: string, close: boolean) => void }) {
  const choices = [
    { label: 'In a week', date: isoDay(addDays(today(), 7)) },
    { label: 'In 2 weeks', date: isoDay(addDays(today(), 14)) },
    { label: 'In a month', date: isoDay(addDays(today(), 30)) },
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      {choices.map((c) => (
        <ChoiceChip key={c.label} on={c.date === value} onClick={() => onPick(c.date, true)}>
          {c.label}
          <span className="opacity-60"> · {formatDate(c.date, { day: 'numeric', month: 'short' })}</span>
        </ChoiceChip>
      ))}
      <label className="inline-flex items-center gap-2 rounded-full border border-[var(--light-border)] px-3 py-1" style={{ fontSize: 'var(--text-small)' }}>
        Pick a date
        <input type="date" value={value} min={isoDay(today())} onChange={(e) => e.target.value && onPick(e.target.value, false)} className="bg-transparent outline-none" />
      </label>
    </div>
  );
}

function ItemsEditor({
  lines,
  setLines,
  lastFor,
  levels,
  levelGroups,
  byClass,
  onDone,
}: {
  lines: Line[];
  setLines: React.Dispatch<React.SetStateAction<Line[]>>;
  lastFor: (name: string) => number | undefined;
  levels: Level[];
  levelGroups: Array<[string, Level[]]>;
  byClass: Array<{ classLevelId: string | null; students: number }>;
  onDone: () => void;
}) {
  const refs = useRef(new Map<string, HTMLInputElement>());
  const [custom, setCustom] = useState('');
  const [focusKey, setFocusKey] = useState<string | null>(() => lines.find((l) => !l.amount && !l.rates)?.key ?? null);

  // Move the cursor to a just-added (or first empty) amount once its input exists.
  useEffect(() => {
    if (!focusKey) return;
    const el = refs.current.get(focusKey);
    if (!el) return;
    el.focus();
    const t = setTimeout(() => setFocusKey(null), 0);
    return () => clearTimeout(t);
  }, [focusKey, lines]);

  const patch = (key: string, p: Partial<Line>) => setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...p } : l)));
  const add = (name: string, isOptional = false) => {
    const last = lastFor(name);
    const key = uid();
    setLines((prev) => [...prev, { key, name, amount: last ? fmt(last) : '', isOptional, rates: null }]);
    setFocusKey(key);
  };
  const used = new Set(lines.map((l) => l.name.trim().toLowerCase()));
  const suggestions = SUGGESTED_ITEMS.filter((s) => !used.has(s.toLowerCase())).slice(0, 8);
  const fillable = lines.filter((l) => !l.rates && !l.amount && lastFor(l.name));

  const next = (key: string) => {
    const idx = lines.findIndex((l) => l.key === key);
    const after = lines.slice(idx + 1).find((l) => !l.amount && !l.rates) ?? lines.find((l) => !l.amount && !l.rates && l.key !== key);
    if (after) refs.current.get(after.key)?.focus();
    else onDone();
  };

  return (
    <div className="mt-8">
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>What’s in it?</h2>
        {fillable.length > 1 && (
          <button
            type="button"
            onClick={() => setLines((prev) => prev.map((l) => (!l.rates && !l.amount && lastFor(l.name) ? { ...l, amount: fmt(lastFor(l.name)!) } : l)))}
            className="inline-flex items-center gap-1 text-[var(--agora-blue)] hover:underline"
            style={{ fontSize: 'var(--text-small)' }}
          >
            <History className="h-3.5 w-3.5" /> Use last amounts
          </button>
        )}
      </div>

      <ul className="space-y-2">
        <AnimatePresence initial={false}>
          {lines.map((l) => {
            const last = lastFor(l.name);
            const byClassOn = !!l.rates;
            return (
              <motion.li
                key={l.key}
                layout
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: -24, transition: { duration: 0.15 } }}
                transition={{ duration: 0.25, ease: EASE }}
                className="rounded-2xl border border-[var(--light-border)] bg-white p-3 transition-shadow focus-within:border-[var(--agora-blue)] focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--agora-blue)_12%,transparent)]"
              >
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <input value={l.name} onChange={(e) => patch(l.key, { name: e.target.value, categoryId: undefined })} className="w-full bg-transparent font-medium outline-none" style={{ fontSize: 'var(--text-body)' }} aria-label="Item name" />
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => patch(l.key, { isOptional: !l.isOptional })}
                        className={cn('rounded-full px-2 py-0.5 transition', l.isOptional ? 'bg-amber-100 text-amber-800' : 'bg-[var(--light-card)] text-[var(--light-text-muted)] hover:text-[var(--light-text-primary)]')}
                        style={{ fontSize: 'var(--text-tiny)' }}
                        title="Optional items are only billed to students who opt in"
                      >
                        {l.isOptional ? 'Optional · opt-in' : 'Everyone pays'}
                      </button>
                      {levels.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            patch(
                              l.key,
                              byClassOn
                                ? { rates: null, amount: l.amount || fmt(Math.max(0, ...Object.values(l.rates ?? {}).map(toNumber))) }
                                : { rates: Object.fromEntries(levels.map((lv) => [lv.id, l.amount])), amount: '' },
                            )
                          }
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 transition',
                            byClassOn ? 'bg-[color-mix(in_srgb,var(--agora-blue)_12%,white)] text-[var(--agora-blue)]' : 'bg-[var(--light-card)] text-[var(--light-text-muted)] hover:text-[var(--light-text-primary)]',
                          )}
                          style={{ fontSize: 'var(--text-tiny)' }}
                        >
                          <Layers className="h-3 w-3" /> {byClassOn ? 'Priced by class' : 'Same for all classes'}
                        </button>
                      )}
                      {!byClassOn && last !== undefined && toNumber(l.amount) !== last && (
                        <button type="button" onClick={() => patch(l.key, { amount: fmt(last) })} className="inline-flex items-center gap-1 text-[var(--agora-blue)] hover:underline" style={{ fontSize: 'var(--text-tiny)' }}>
                          <History className="h-3 w-3" /> Last time {naira(last)}
                        </button>
                      )}
                    </div>
                  </div>
                  {!byClassOn && (
                    <MoneyInput
                      inputRef={(el) => {
                        if (el) refs.current.set(l.key, el);
                        else refs.current.delete(l.key);
                      }}
                      value={l.amount}
                      onChange={(v) => patch(l.key, { amount: v })}
                      onEnter={() => next(l.key)}
                      label={`${l.name} amount`}
                    />
                  )}
                  <button type="button" onClick={() => setLines((prev) => prev.filter((x) => x.key !== l.key))} className="rounded-full p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-600" aria-label={`Remove ${l.name}`}>
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <AnimatePresence initial={false}>
                  {byClassOn && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: EASE }} className="overflow-hidden">
                      <ClassRates line={l} levels={levels} levelGroups={levelGroups} byClass={byClass} onChange={(rates) => patch(l.key, { rates })} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>

      {lines.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[var(--light-border)] p-6 text-center text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
          Tap an item below to add it.
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {suggestions.map((s) => (
          <motion.button
            key={s}
            type="button"
            layout
            whileTap={{ scale: 0.95 }}
            onClick={() => add(s, /bus|hostel|feeding|excursion/i.test(s))}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--light-border)] bg-white px-3 py-1.5 text-[var(--light-text-muted)] transition hover:border-[var(--agora-blue)] hover:text-[var(--agora-blue)]"
            style={{ fontSize: 'var(--text-small)' }}
          >
            <Plus className="h-3.5 w-3.5" /> {s}
          </motion.button>
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (custom.trim().length >= 2) {
              add(custom.trim());
              setCustom('');
            }
          }}
          className="inline-flex items-center rounded-full border border-[var(--light-border)] bg-white pl-3 focus-within:border-[var(--agora-blue)]"
        >
          <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Other item…" className="w-32 bg-transparent py-1.5 outline-none" style={{ fontSize: 'var(--text-small)' }} />
          <button type="submit" className="px-2 text-[var(--agora-blue)] disabled:opacity-40" disabled={custom.trim().length < 2} aria-label="Add item">
            <Plus className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

/** Price grid for one item: a row per class, with "set all" per section to price a whole section at once. */
function ClassRates({
  line,
  levels,
  levelGroups,
  byClass,
  onChange,
}: {
  line: Line;
  levels: Level[];
  levelGroups: Array<[string, Level[]]>;
  byClass: Array<{ classLevelId: string | null; students: number }>;
  onChange: (rates: Record<string, string>) => void;
}) {
  const rates = line.rates ?? {};
  const inAudience = new Set(levels.map((l) => l.id));
  const groups = levelGroups.map(([type, ls]) => [type, ls.filter((l) => inAudience.has(l.id))] as const).filter(([, ls]) => ls.length);
  const set = (id: string, v: string) => onChange({ ...rates, [id]: v });
  const setMany = (ids: string[], v: string) => onChange({ ...rates, ...Object.fromEntries(ids.map((id) => [id, v])) });

  return (
    <div className="mt-3 space-y-3 border-t border-dashed border-[var(--light-border)] pt-3">
      {groups.map(([type, ls]) => (
        <div key={type}>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <p className="font-medium uppercase text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{type === 'TERTIARY' ? 'Departments' : type.toLowerCase()}</p>
            {ls.length > 1 && <SetAll onApply={(v) => setMany(ls.map((l) => l.id), v)} />}
          </div>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {ls.map((l) => {
              const n = byClass.find((c) => c.classLevelId === l.id)?.students;
              return (
                <label key={l.id} className="flex items-center gap-2 rounded-xl bg-[var(--light-card)] py-1 pl-3 pr-1">
                  <span className="min-w-0 flex-1 truncate" style={{ fontSize: 'var(--text-small)' }}>
                    {l.name}
                    {n !== undefined && <span className="ml-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>· {n}</span>}
                  </span>
                  <span className="relative w-32">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>₦</span>
                    <input
                      inputMode="decimal"
                      value={rates[l.id] ?? ''}
                      placeholder="Not charged"
                      onChange={(e) => set(l.id, pretty(e.target.value))}
                      aria-label={`${line.name} for ${l.name}`}
                      className="tabular-money w-full rounded-lg bg-white py-1.5 pl-6 pr-2 text-right font-semibold outline-none ring-[var(--agora-blue)] placeholder:font-normal placeholder:text-[var(--light-text-muted)] focus:ring-2"
                      style={{ fontSize: 'var(--text-small)' }}
                    />
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      ))}
      <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>Leave a class blank and it isn’t charged this item.</p>
    </div>
  );
}

function SetAll({ onApply }: { onApply: (v: string) => void }) {
  const [v, setV] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (toNumber(v) > 0) {
          onApply(v);
          setV('');
        }
      }}
      className="inline-flex items-center gap-1 rounded-full border border-[var(--light-border)] bg-white pl-2.5"
      style={{ fontSize: 'var(--text-tiny)' }}
    >
      <span className="text-[var(--light-text-muted)]">Set all ₦</span>
      <input inputMode="decimal" value={v} onChange={(e) => setV(pretty(e.target.value))} className="tabular-money w-20 bg-transparent py-1 outline-none" aria-label="Amount for every class in this section" />
      <button type="submit" disabled={toNumber(v) <= 0} className="rounded-full bg-[var(--agora-blue)] px-2 py-1 font-medium text-white disabled:opacity-40">
        Apply
      </button>
    </form>
  );
}

function MoneyInput({ value, onChange, onEnter, label, inputRef }: { value: string; onChange: (v: string) => void; onEnter?: () => void; label: string; inputRef?: (el: HTMLInputElement | null) => void }) {
  return (
    <div className="relative w-40 shrink-0 sm:w-48">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lg text-[var(--light-text-muted)]">₦</span>
      <input
        ref={inputRef}
        inputMode="decimal"
        value={value}
        placeholder="0"
        onChange={(e) => onChange(pretty(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onEnter) {
            e.preventDefault();
            onEnter();
          }
        }}
        aria-label={label}
        className="tabular-money w-full rounded-xl bg-[var(--light-card)] py-2.5 pl-8 pr-3 text-right text-lg font-semibold outline-none transition focus:bg-white"
      />
    </div>
  );
}

function ReviewStage({
  template,
  name,
  recurrence,
  autoBill,
  budRate,
  whoLabel,
  dueLabel,
  lines,
  levels,
  totalFor,
  minEach,
  maxEach,
  optionalTotal,
  studentCount,
  expected,
  note,
  setNote,
  editing,
  firstBillLabel,
  startNow,
  setStartNow,
  onEdit,
}: {
  template: FeeTemplate;
  name: string;
  recurrence: FeeRecurrence;
  autoBill: boolean;
  budRate: number;
  whoLabel: string;
  dueLabel: string;
  lines: Line[];
  levels: Level[];
  totalFor: (levelId: string | null) => number;
  minEach: number;
  maxEach: number;
  optionalTotal: number;
  studentCount: number | null;
  expected: number;
  note: string;
  setNote: (s: string) => void;
  editing: boolean;
  firstBillLabel: string | null;
  startNow: boolean;
  setStartNow: (v: boolean) => void;
  onEdit: (s: Sheet) => void;
}) {
  const [showNote, setShowNote] = useState(!!note);
  const varied = minEach !== maxEach;
  const schedule = recurrence === 'ONE_OFF' ? 'Billed once' : `${RECURRENCE_LABEL[recurrence]} · ${autoBill ? 'bills itself' : 'you press Bill'}`;
  const lineRange = (l: Line) => {
    const vals = Object.values(l.rates ?? {}).map(toNumber).filter((v) => v > 0);
    if (!vals.length) return '—';
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    return lo === hi ? naira(lo) : `${naira(lo, { compact: true })} – ${naira(hi, { compact: true })}`;
  };

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>{editing ? 'Save these changes?' : 'Looks right?'}</h1>
      <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>Tap anything to change it.</p>

      <motion.div layout className="mt-6 overflow-hidden rounded-3xl border border-[var(--light-border)] bg-white shadow-[0_16px_50px_rgba(2,23,61,0.10)]">
        <div className={cn('relative bg-gradient-to-br p-6 text-white', template.tone)}>
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
          <div className="absolute -bottom-16 right-16 h-32 w-32 rounded-full bg-white/10" />
          <div className="relative flex items-start gap-3">
            <TemplateIcon template={template} />
            <div className="min-w-0 flex-1">
              <button type="button" onClick={() => onEdit(null)} className="block max-w-full truncate text-left text-xl font-semibold hover:underline" style={{ fontFamily: 'var(--font-heading)' }}>
                {name}
              </button>
              <button type="button" onClick={() => onEdit('schedule')} className="inline-flex items-center gap-1 opacity-85 hover:underline" style={{ fontSize: 'var(--text-small)' }}>
                <Repeat className="h-3.5 w-3.5" /> {schedule}
              </button>
            </div>
          </div>
          <p className="relative mt-6 opacity-80" style={{ fontSize: 'var(--text-tiny)' }}>EACH STUDENT PAYS</p>
          <p className="tabular-money relative text-4xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
            {varied ? `${naira(minEach, { compact: true })} – ${naira(maxEach, { compact: true })}` : <AnimatedMoney value={maxEach} />}
          </p>
          {optionalTotal > 0 && <p className="relative opacity-80" style={{ fontSize: 'var(--text-small)' }}>+ up to {naira(optionalTotal)} in optional items</p>}
        </div>

        <div className="grid grid-cols-3 divide-x divide-[var(--light-border)] border-b border-[var(--light-border)]">
          <ReviewCell label="Billed to" value={whoLabel} onClick={() => onEdit('who')} />
          <ReviewCell label="Students now" value={studentCount === null ? '…' : studentCount.toLocaleString()} onClick={() => onEdit('who')} />
          <ReviewCell label="Due" value={dueLabel.replace(/^Due /, '')} onClick={() => onEdit('due')} />
        </div>

        <ul className="divide-y divide-[var(--light-border)]">
          {lines.map((l) => (
            <li key={l.key}>
              <button type="button" onClick={() => onEdit(null)} className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition hover:bg-[var(--light-hover)]" style={{ fontSize: 'var(--text-body)' }}>
                <span className={cn(l.isOptional && 'text-[var(--light-text-muted)]')}>
                  {l.name}
                  {l.isOptional && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-amber-800" style={{ fontSize: 'var(--text-tiny)' }}>optional</span>}
                  {l.rates && <span className="ml-2 rounded-full bg-[color-mix(in_srgb,var(--agora-blue)_12%,white)] px-2 py-0.5 text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-tiny)' }}>by class</span>}
                </span>
                <span className="tabular-money font-medium">{l.rates ? lineRange(l) : naira(toNumber(l.amount))}</span>
              </button>
            </li>
          ))}
          {budRate > 0 && (
            <li className="flex items-center justify-between gap-3 px-5 py-3" style={{ fontSize: 'var(--text-body)' }}>
              <span className="inline-flex items-center gap-2">
                <Bot className="h-4 w-4 text-[var(--agora-blue)]" /> Bud AI study plan
              </span>
              <span className="tabular-money font-medium">{naira(budRate)}</span>
            </li>
          )}
        </ul>

        {varied && levels.length > 0 && (
          <div className="border-t border-[var(--light-border)] px-5 py-3">
            <p className="mb-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>PER CLASS</p>
            <div className="flex flex-wrap gap-1.5">
              {levels.map((lv) => (
                <span key={lv.id} className="rounded-full bg-[var(--light-card)] px-2.5 py-1" style={{ fontSize: 'var(--text-tiny)' }}>
                  {lv.name} <span className="tabular-money font-semibold">{naira(totalFor(lv.id), { compact: true })}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 bg-[var(--light-card)] px-5 py-3" style={{ fontSize: 'var(--text-small)' }}>
          <span className="text-[var(--light-text-muted)]">{recurrence === 'PER_TERM' ? 'Expected each term' : recurrence === 'PER_SESSION' ? 'Expected each session' : 'Total expected'} if everyone pays</span>
          <span className="tabular-money font-semibold">{naira(expected)}</span>
        </div>
      </motion.div>

      {!editing && (
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <StartChoice
            on={startNow}
            onClick={() => setStartNow(true)}
            title={firstBillLabel ? (firstBillLabel === 'Now' ? 'Bill now' : `Bill ${firstBillLabel}`) : 'Bill as soon as a term starts'}
            body={firstBillLabel ? `${(studentCount ?? 0).toLocaleString()} students get a bill right away` : 'No term is running yet — it will wait for one'}
          />
          <StartChoice on={!startNow} onClick={() => setStartNow(false)} title={recurrence === 'ONE_OFF' ? 'Save for later' : 'Start from next term'} body={recurrence === 'ONE_OFF' ? 'Bill it yourself when ready' : 'Nobody is billed this term'} />
        </div>
      )}

      <div className="mt-4">
        <AnimatePresence initial={false} mode="wait">
          {showNote ? (
            <motion.textarea
              key="note"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              autoFocus={!note}
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="A note students see on their bill, e.g. Pay before resumption to avoid a late fee"
              className="w-full resize-none rounded-2xl border border-[var(--light-border)] bg-white p-3 outline-none focus:border-[var(--agora-blue)]"
              style={{ fontSize: 'var(--text-small)' }}
            />
          ) : (
            <motion.button key="add" type="button" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowNote(true)} className="inline-flex items-center gap-1 text-[var(--agora-blue)] hover:underline" style={{ fontSize: 'var(--text-small)' }}>
              <Plus className="h-3.5 w-3.5" /> Add a note for students
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function StartChoice({ on, onClick, title, body }: { on: boolean; onClick: () => void; title: string; body: string }) {
  return (
    <button type="button" onClick={onClick} className={cn('relative rounded-2xl border p-4 text-left transition', on ? 'border-[var(--agora-blue)] bg-[color-mix(in_srgb,var(--agora-blue)_6%,white)]' : 'border-[var(--light-border)] bg-white hover:border-slate-300')}>
      {on && (
        <motion.span layoutId="start-dot" className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-[var(--agora-blue)] text-white">
          <Check className="h-3 w-3" />
        </motion.span>
      )}
      <span className="block pr-6 font-semibold" style={{ fontSize: 'var(--text-small)' }}>{title}</span>
      <span className="mt-0.5 block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{body}</span>
    </button>
  );
}

function ReviewCell({ label, value, onClick }: { label: string; value: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="min-w-0 px-4 py-3 text-left transition hover:bg-[var(--light-hover)]">
      <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{label}</span>
      <span className="block truncate font-medium" style={{ fontSize: 'var(--text-small)' }}>{value}</span>
    </button>
  );
}

function DoneStage({ name, recurring, id, created, expected, waiting, onAnother }: { name: string; recurring: boolean; id: string; created: number; expected: number; waiting: string | null; onAnother: () => void }) {
  return (
    <div className="flex flex-col items-center py-12 text-center">
      <motion.div initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 15 }} className="relative mb-6">
        <span className="absolute inset-0 animate-ping rounded-full bg-emerald-200 opacity-40" />
        <span className="relative grid h-20 w-20 place-items-center rounded-full bg-emerald-500 text-white shadow-xl shadow-emerald-500/30">
          <CheckCircle2 className="h-11 w-11" />
        </span>
      </motion.div>
      <motion.h1 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.15 } }} className="text-3xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
        {name} is set up
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.25 } }} className="mt-2 max-w-md text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
        {created > 0 ? (
          <>
            {created.toLocaleString()} bill{created === 1 ? '' : 's'} sent · <span className="tabular-money">{naira(expected)}</span> expected.
          </>
        ) : (
          (waiting ?? 'No students matched yet — new students are billed as they join.')
        )}
        {recurring && ' From here it runs itself.'}
      </motion.p>
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.35 } }} className="mt-8 flex flex-wrap justify-center gap-2">
        <TransitionLink href={`/dashboard/school/bursary/plans/${id}`}>
          <Button variant="primary">
            Open fee plan <ArrowRight className="ml-1 h-4 w-4" />
          </Button>
        </TransitionLink>
        <Button variant="outline" onClick={onAnother}>
          <Plus className="mr-1 h-4 w-4" /> Another fee plan
        </Button>
      </motion.div>
    </div>
  );
}

function ChoiceChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.96 }}
      onClick={onClick}
      className={cn('inline-flex items-center gap-1 rounded-full border px-3 py-1.5 font-medium transition-colors', on ? 'border-[var(--agora-blue)] bg-[var(--agora-blue)] text-white shadow-sm' : 'border-[var(--light-border)] bg-white hover:border-slate-300')}
      style={{ fontSize: 'var(--text-small)' }}
    >
      {on && <Check className="h-3.5 w-3.5" />}
      {children}
    </motion.button>
  );
}

/** "Include Bud AI plan for students": the Bud line on every bill of this per-term plan. */
function BudOption({ on, onChange, rate, canBuy }: { on: boolean; onChange: (v: boolean) => void; rate: number | null; canBuy: boolean }) {
  const available = canBuy && rate != null;
  return (
    <div className="mt-5 flex items-start gap-3 rounded-2xl border border-[var(--light-border)] bg-white p-4">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--agora-blue)_10%,white)] text-[var(--agora-blue)]">
        <Bot className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold" style={{ fontSize: 'var(--text-body)' }}>Include Bud AI plan for students</p>
        <p className="mt-0.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
          {available ? (
            <>
              {naira(rate!)} per student on each bill. Bud is the study assistant that follows your scheme of work; a student gets it once this line is paid.
            </>
          ) : (
            <>
              Comes with a Core or Pro plan.{' '}
              <TransitionLink href="/dashboard/school/subscription" className="font-medium text-[var(--agora-blue)] hover:underline">
                See Plan &amp; billing
              </TransitionLink>
            </>
          )}
        </p>
      </div>
      {available && <Switch on={on} onChange={onChange} label="Include Bud AI plan for students" />}
    </div>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cn('relative h-6 w-11 shrink-0 rounded-full transition-colors', on ? 'bg-[var(--agora-blue)]' : 'bg-slate-300')}>
      <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 35 }} className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow', on ? 'right-0.5' : 'left-0.5')} />
    </button>
  );
}
