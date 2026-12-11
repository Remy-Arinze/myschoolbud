'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Loader2, Minus, Plus, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import {
  useGetSubjectPlanQuery,
  useSaveSubjectPlanChangesMutation,
  useStartSubjectPlanFromTemplateMutation,
  type SubjectPlan,
  type SubjectPlanCell,
  type SubjectPlanChange,
  type SubjectPlanKind,
} from '@/lib/store/api/schoolAdminApi';
import { FIELD_META, FIELD_ORDER, type FieldKey } from './SubjectsBoard';

const KIND_META: Record<SubjectPlanKind, { label: string; short: string; cell: string }> = {
  COMPULSORY: { label: 'Everyone', short: 'all', cell: 'bg-blue-50 text-blue-800 border-blue-100 dark:bg-blue-500/15 dark:text-blue-200 dark:border-blue-500/20' },
  ELECTIVE: { label: 'Elective', short: 'elective', cell: 'bg-white text-emerald-800 border-emerald-300 border-dashed dark:bg-transparent dark:text-emerald-200 dark:border-emerald-500/40' },
  TRADE: { label: 'Trade', short: 'trade', cell: 'bg-orange-50 text-orange-800 border-orange-100 dark:bg-orange-500/15 dark:text-orange-200 dark:border-orange-500/20' },
  FAITH: { label: 'Religion', short: 'pick one', cell: 'bg-stone-100 text-stone-800 border-stone-200 dark:bg-stone-500/20 dark:text-stone-200 dark:border-stone-500/30' },
  LANGUAGE: { label: 'Language', short: 'pick one', cell: 'bg-sky-50 text-sky-800 border-sky-100 dark:bg-sky-500/15 dark:text-sky-200 dark:border-sky-500/20' },
  OPTIONAL: { label: 'Optional', short: 'optional', cell: 'bg-neutral-50 text-neutral-700 border-neutral-200 dark:bg-white/5 dark:text-neutral-300 dark:border-white/10' },
};
const KINDS = Object.keys(KIND_META) as SubjectPlanKind[];
const MAX_PERIODS = 20;

type Draft = Record<string, SubjectPlanCell | null>;
type OpenCell = { levelId: string; subjectId: string; anchor: DOMRect };
const keyOf = (levelId: string, subjectId: string) => `${levelId}:${subjectId}`;

/** Lessons one student sits a week: core in full, one trade/religion/language, the longest 3 electives. */
function weeklyLoad(cells: SubjectPlanCell[], electivesTaken = 3) {
  const sum = (kind: SubjectPlanKind) => cells.filter((c) => c.kind === kind).reduce((n, c) => n + c.periods, 0);
  const longest = (kind: SubjectPlanKind) => Math.max(0, ...cells.filter((c) => c.kind === kind).map((c) => c.periods));
  const electives = cells.filter((c) => c.kind === 'ELECTIVE').map((c) => c.periods).sort((a, b) => b - a);
  return (
    sum('COMPULSORY') +
    longest('TRADE') +
    longest('FAITH') +
    longest('LANGUAGE') +
    electives.slice(0, electivesTaken).reduce((n, p) => n + p, 0)
  );
}

function fieldOf(s: SubjectPlan['subjects'][number]): FieldKey {
  const f = (s.field || '').toUpperCase();
  return (FIELD_ORDER as readonly string[]).includes(f) ? (f as FieldKey) : 'OTHER';
}

export function SubjectPlanBoard({ schoolId, schoolType }: { schoolId: string; schoolType: 'PRIMARY' | 'SECONDARY' }) {
  const { data, isLoading, isFetching } = useGetSubjectPlanQuery({ schoolId, schoolType });
  const [saveChanges, { isLoading: isSaving }] = useSaveSubjectPlanChangesMutation();
  const [startFromTemplate, { isLoading: isStarting }] = useStartSubjectPlanFromTemplateMutation();
  const plan = data?.data;

  const [draft, setDraft] = useState<Draft>({});
  const [open, setOpen] = useState<OpenCell | null>(null);
  const [stage, setStage] = useState<'all' | 'JUNIOR' | 'SENIOR'>('all');

  const saved = useMemo(() => {
    const m = new Map<string, SubjectPlanCell>();
    for (const e of plan?.entries ?? []) m.set(keyOf(e.classLevelId, e.subjectId), e);
    return m;
  }, [plan]);

  const cellAt = useCallback(
    (levelId: string, subjectId: string): SubjectPlanCell | null => {
      const k = keyOf(levelId, subjectId);
      return k in draft ? draft[k] : saved.get(k) ?? null;
    },
    [draft, saved],
  );

  const levels = useMemo(
    () => (plan?.levels ?? []).filter((l) => stage === 'all' || l.stream === stage),
    [plan, stage],
  );

  const groups = useMemo(() => {
    const byField = new Map<FieldKey, SubjectPlan['subjects']>();
    for (const s of plan?.subjects ?? []) {
      const f = fieldOf(s);
      byField.set(f, [...(byField.get(f) ?? []), s]);
    }
    return FIELD_ORDER.filter((f) => byField.has(f)).map((f) => ({ field: f, subjects: byField.get(f)! }));
  }, [plan]);

  const changes = useMemo<SubjectPlanChange[]>(
    () =>
      Object.entries(draft).flatMap(([k, cell]): SubjectPlanChange[] => {
        const [classLevelId, subjectId] = k.split(':');
        const before = saved.get(k) ?? null;
        if (!cell) return before ? [{ classLevelId, subjectId, remove: true }] : [];
        if (before && before.kind === cell.kind && before.periods === cell.periods && before.doubles === cell.doubles) return [];
        return [{ classLevelId, subjectId, kind: cell.kind, periods: cell.periods, doubles: cell.doubles }];
      }),
    [draft, saved],
  );

  const setCell = useCallback((levelId: string, subjectId: string, cell: SubjectPlanCell | null) => {
    setDraft((d) => ({ ...d, [keyOf(levelId, subjectId)]: cell }));
  }, []);

  // Warn before leaving with unsaved edits.
  useEffect(() => {
    if (changes.length === 0) return;
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [changes.length]);

  const defaultFor = (levelId: string, subjectId: string): SubjectPlanCell => {
    const level = plan?.levels.find((l) => l.id === levelId);
    const offer = plan?.subjects.find((s) => s.id === subjectId)?.offerings?.find((o) => o.stream === level?.stream);
    return { classLevelId: levelId, subjectId, kind: offer?.kind ?? 'COMPULSORY', periods: offer?.periods ?? 2, doubles: 0 };
  };

  const copyLevel = (fromId: string, toIds: string[]) => {
    if (!plan) return;
    setDraft((d) => {
      const next = { ...d };
      for (const s of plan.subjects) {
        const k = keyOf(fromId, s.id);
        const src = k in d ? d[k] : saved.get(k) ?? null;
        for (const to of toIds) next[keyOf(to, s.id)] = src ? { ...src, classLevelId: to } : null;
      }
      return next;
    });
  };

  const onSave = async () => {
    try {
      const res = await saveChanges({ schoolId, changes }).unwrap();
      setDraft({});
      toast.success(`Plan saved${res.data.removed ? `, ${res.data.removed} removed` : ''}`);
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not save the plan');
    }
  };

  const onStart = async () => {
    try {
      const res = await startFromTemplate({ schoolId, schoolType }).unwrap();
      toast.success(`${res.data.levels} level${res.data.levels === 1 ? '' : 's'} filled from the curriculum`);
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not start the plan');
    }
  };

  if (isLoading || !plan) {
    return (
      <div className="flex items-center justify-center py-24 text-light-text-secondary dark:text-dark-text-secondary">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading the plan…
      </div>
    );
  }

  if (plan.levels.length === 0 || plan.subjects.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-light-border px-6 py-16 text-center dark:border-white/10">
        <p className="font-semibold text-light-text-primary dark:text-dark-text-primary">
          {plan.levels.length === 0 ? 'Add your classes first' : 'Add subjects first'}
        </p>
        <p className="mt-1 text-sm text-light-text-secondary dark:text-dark-text-secondary">
          The plan sets which subjects each class takes and how often, so it needs both.
        </p>
      </div>
    );
  }

  const emptyLevels = plan.levels.filter((l) => !plan.entries.some((e) => e.classLevelId === l.id));
  const hasStreams = schoolType === 'SECONDARY';
  const slots = plan.week.lessonSlots;

  return (
    <div className={cn('space-y-4', changes.length > 0 && 'pb-24')}>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        {hasStreams && (
          <Segmented
            aria-label="Stage"
            value={stage}
            onChange={setStage}
            options={[
              { value: 'all', label: 'All' },
              { value: 'JUNIOR', label: 'JSS' },
              { value: 'SENIOR', label: 'SS' },
            ]}
          />
        )}
        <p className="text-[13px] text-light-text-secondary dark:text-dark-text-secondary">
          {plan.week.days} days × {plan.week.lessonsPerDay} lessons = <span className="font-semibold text-light-text-primary dark:text-dark-text-primary">{slots} a week</span>
        </p>
        <div className="ml-auto flex items-center gap-2">
          {isFetching && !isLoading && <Loader2 className="h-4 w-4 animate-spin text-light-text-muted" />}
          {emptyLevels.length > 0 && (
            <Button variant="secondary" size="sm" onClick={onStart} disabled={isStarting}>
              {isStarting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Fill {emptyLevels.length === plan.levels.length ? 'all levels' : `${emptyLevels.length} empty level${emptyLevels.length === 1 ? '' : 's'}`} from the curriculum
            </Button>
          )}
        </div>
      </div>

      <Legend />

      {/* Grid */}
      <div className="overflow-x-auto rounded-2xl border border-light-border bg-white dark:border-white/10 dark:bg-dark-surface">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 z-20 min-w-[200px] border-b border-light-border bg-light-bg px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wide text-light-text-muted dark:border-white/10 dark:bg-dark-bg dark:text-dark-text-muted">
                Subject
              </th>
              {levels.map((l) => {
                const siblings = plan.levels.filter((o) => o.id !== l.id && o.stream === l.stream).map((o) => o.id);
                return (
                  <th key={l.id} className="group/col min-w-[88px] border-b border-light-border bg-light-bg px-2 py-2 text-center dark:border-white/10 dark:bg-dark-bg">
                    <div className="text-[13px] font-semibold text-light-text-primary dark:text-dark-text-primary">{l.name}</div>
                    {siblings.length > 0 && (
                      <button
                        type="button"
                        onClick={() => copyLevel(l.id, siblings)}
                        title={`Make the other ${l.stream === 'SENIOR' ? 'SS' : l.stream === 'JUNIOR' ? 'JSS' : ''} levels match ${l.name}`}
                        className="mt-0.5 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-light-text-muted opacity-0 transition-opacity focus-visible:opacity-100 group-hover/col:opacity-100 hover:bg-black/5 hover:text-light-text-primary dark:text-dark-text-muted dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <Copy className="h-3 w-3" /> Copy across
                      </button>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <FieldRows
                key={g.field}
                field={g.field}
                subjects={g.subjects}
                levels={levels}
                cellAt={cellAt}
                isDirty={(lid, sid) => keyOf(lid, sid) in draft}
                open={open}
                setOpen={setOpen}
                onAdd={(lid, sid, anchor) => {
                  setCell(lid, sid, defaultFor(lid, sid));
                  setOpen({ levelId: lid, subjectId: sid, anchor });
                }}
                onChange={setCell}
              />
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className="sticky left-0 z-10 border-t border-light-border bg-light-bg px-4 py-3 text-[13px] font-semibold text-light-text-primary dark:border-white/10 dark:bg-dark-bg dark:text-dark-text-primary">
                Lessons a week
                <div className="text-[11px] font-normal text-light-text-muted dark:text-dark-text-muted">
                  per student{hasStreams ? ', counting 3 electives' : ''}
                </div>
              </td>
              {levels.map((l) => {
                const cells = plan.subjects.map((s) => cellAt(l.id, s.id)).filter(Boolean) as SubjectPlanCell[];
                const load = weeklyLoad(cells);
                const over = load > slots;
                const pct = Math.min(100, Math.round((load / Math.max(1, slots)) * 100));
                return (
                  <td key={l.id} className="border-t border-light-border bg-light-bg px-2 py-3 text-center dark:border-white/10 dark:bg-dark-bg">
                    <div className={cn('text-[13px] font-semibold tabular-nums', over ? 'text-red-600 dark:text-red-400' : 'text-light-text-primary dark:text-dark-text-primary')}>
                      {load}<span className="font-normal text-light-text-muted dark:text-dark-text-muted">/{slots}</span>
                    </div>
                    <div className="mx-auto mt-1 h-1 w-12 overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
                      <div className={cn('h-full rounded-full', over ? 'bg-red-500' : 'bg-blue-500')} style={{ width: `${pct}%` }} />
                    </div>
                    {over && <div className="mt-1 text-[11px] text-red-600 dark:text-red-400">{load - slots} over</div>}
                    {!over && cells.length > 0 && slots - load > 0 && (
                      <div className="mt-1 text-[11px] text-light-text-muted dark:text-dark-text-muted">{slots - load} free</div>
                    )}
                  </td>
                );
              })}
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Save bar */}
      {changes.length > 0 && (
        <div className="fixed bottom-6 left-1/2 z-50 flex w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 items-center gap-3 rounded-2xl border border-light-border bg-white px-4 py-2.5 dark:border-white/10 dark:bg-dark-surface">
          <span className="text-sm text-light-text-primary dark:text-dark-text-primary">
            {changes.length} unsaved change{changes.length === 1 ? '' : 's'}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setDraft({})} disabled={isSaving}>
              Discard
            </Button>
            <Button variant="primary" size="sm" onClick={onSave} disabled={isSaving}>
              {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Save plan
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-light-text-secondary dark:text-dark-text-secondary">
      <span>Number = lessons a week.</span>
      {KINDS.map((k) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className={cn('h-3 w-4 rounded border', KIND_META[k].cell)} />
          {KIND_META[k].label}
        </span>
      ))}
    </div>
  );
}

function FieldRows({
  field,
  subjects,
  levels,
  cellAt,
  isDirty,
  open,
  setOpen,
  onAdd,
  onChange,
}: {
  field: FieldKey;
  subjects: SubjectPlan['subjects'];
  levels: SubjectPlan['levels'];
  cellAt: (levelId: string, subjectId: string) => SubjectPlanCell | null;
  isDirty: (levelId: string, subjectId: string) => boolean;
  open: OpenCell | null;
  setOpen: (v: OpenCell | null) => void;
  onAdd: (levelId: string, subjectId: string, anchor: DOMRect) => void;
  onChange: (levelId: string, subjectId: string, cell: SubjectPlanCell | null) => void;
}) {
  return (
    <>
      <tr>
        <td
          colSpan={levels.length + 1}
          className="sticky left-0 border-b border-light-border bg-white px-4 pb-1.5 pt-4 text-[11px] font-semibold uppercase tracking-wide text-light-text-muted dark:border-white/10 dark:bg-dark-surface dark:text-dark-text-muted"
        >
          {FIELD_META[field].label}
        </td>
      </tr>
      {subjects.map((s) => (
        <tr key={s.id} className="group">
          <td className="sticky left-0 z-10 border-b border-light-border/70 bg-white px-4 py-1.5 dark:border-white/5 dark:bg-dark-surface">
            <div className="truncate font-medium text-light-text-primary dark:text-dark-text-primary">{s.name}</div>
            {!s.isLibrary && <div className="text-[11px] text-light-text-muted dark:text-dark-text-muted">Your own</div>}
          </td>
          {levels.map((l) => {
            const cell = cellAt(l.id, s.id);
            const isOpen = open?.levelId === l.id && open.subjectId === s.id;
            return (
              <td key={l.id} className="relative border-b border-light-border/70 px-1.5 py-1.5 text-center dark:border-white/5">
                {cell ? (
                  <button
                    type="button"
                    onClick={(e) => setOpen(isOpen ? null : { levelId: l.id, subjectId: s.id, anchor: e.currentTarget.getBoundingClientRect() })}
                    aria-label={`${s.name} in ${l.name}: ${cell.periods} a week, ${KIND_META[cell.kind].label}. Edit`}
                    className={cn(
                      'relative mx-auto flex h-11 w-[72px] flex-col items-center justify-center rounded-lg border leading-none transition-colors',
                      KIND_META[cell.kind].cell,
                      isOpen && 'ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-dark-surface',
                    )}
                  >
                    <span className="text-[15px] font-semibold tabular-nums">{cell.periods}</span>
                    <span className="mt-0.5 text-[10px] opacity-75">{KIND_META[cell.kind].short}</span>
                    {isDirty(l.id, s.id) && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-amber-500" />}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => onAdd(l.id, s.id, e.currentTarget.getBoundingClientRect())}
                    aria-label={`Add ${s.name} to ${l.name}`}
                    className="relative mx-auto flex h-11 w-[72px] items-center justify-center rounded-lg border border-transparent text-light-text-muted opacity-0 transition-opacity hover:border-dashed hover:border-light-border focus-visible:opacity-100 group-hover:opacity-100 dark:text-dark-text-muted dark:hover:border-white/20"
                  >
                    <Plus className="h-4 w-4" />
                    {isDirty(l.id, s.id) && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-amber-500" />}
                  </button>
                )}
                {isOpen && cell && open && (
                  <CellEditor
                    anchor={open.anchor}
                    subjectName={s.name}
                    levelName={l.name}
                    cell={cell}
                    onChange={(c) => onChange(l.id, s.id, c)}
                    onClose={() => setOpen(null)}
                  />
                )}
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}

function CellEditor({
  anchor,
  subjectName,
  levelName,
  cell,
  onChange,
  onClose,
}: {
  anchor: DOMRect;
  subjectName: string;
  levelName: string;
  cell: SubjectPlanCell;
  onChange: (c: SubjectPlanCell | null) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    // It is pinned to where the cell was; scrolling would leave it behind.
    const onScroll = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    window.addEventListener('scroll', onScroll, true);
    // Defer so the click that opened it doesn't close it.
    const t = setTimeout(() => document.addEventListener('mousedown', onDown), 0);
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [onClose]);

  const setPeriods = (n: number) => {
    const periods = Math.max(1, Math.min(MAX_PERIODS, n));
    onChange({ ...cell, periods, doubles: Math.min(cell.doubles, Math.floor(periods / 2)) });
  };
  const maxDoubles = Math.floor(cell.periods / 2);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`${subjectName} in ${levelName}`}
      style={editorPosition(anchor)}
      className="fixed z-50 w-64 rounded-xl border border-light-border bg-white p-3 text-left dark:border-white/10 dark:bg-dark-surface"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-[13px] font-semibold text-light-text-primary dark:text-dark-text-primary">{subjectName}</div>
          <div className="text-[12px] text-light-text-muted dark:text-dark-text-muted">{levelName}</div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 text-light-text-muted hover:bg-black/5 dark:hover:bg-white/10">
          <X className="h-4 w-4" />
        </button>
      </div>

      <Row label="Lessons a week">
        <Stepper value={cell.periods} min={1} max={MAX_PERIODS} onChange={setPeriods} />
      </Row>
      <Row label="Doubles" hint="back-to-back, for practicals">
        <Stepper value={cell.doubles} min={0} max={maxDoubles} onChange={(n) => onChange({ ...cell, doubles: n })} />
      </Row>

      <div className="mt-3 text-[12px] font-medium text-light-text-secondary dark:text-dark-text-secondary">Who takes it</div>
      <div className="mt-1.5 grid grid-cols-3 gap-1">
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={cell.kind === k}
            onClick={() => onChange({ ...cell, kind: k })}
            className={cn(
              'rounded-lg border px-1.5 py-1.5 text-[12px] font-medium transition-colors',
              cell.kind === k
                ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-200'
                : 'border-light-border text-light-text-secondary hover:border-neutral-300 dark:border-white/10 dark:text-neutral-300',
            )}
          >
            {KIND_META[k].label}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => {
          onChange(null);
          onClose();
        }}
        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
      >
        <Trash2 className="h-3.5 w-3.5" /> Not taught in {levelName}
      </button>
    </div>
  );
}

const EDITOR_W = 256;
const EDITOR_H = 330;
function editorPosition(a: DOMRect): React.CSSProperties {
  const left = Math.min(Math.max(8, a.left + a.width / 2 - EDITOR_W / 2), window.innerWidth - EDITOR_W - 8);
  const below = a.bottom + 6;
  const top = below + EDITOR_H > window.innerHeight ? Math.max(8, a.top - EDITOR_H - 6) : below;
  return { left, top };
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 py-1">
      <div>
        <div className="text-[12px] font-medium text-light-text-secondary dark:text-dark-text-secondary">{label}</div>
        {hint && <div className="text-[11px] text-light-text-muted dark:text-dark-text-muted">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

function Stepper({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (n: number) => void }) {
  const btn =
    'flex h-7 w-7 items-center justify-center rounded-md border border-light-border text-light-text-secondary hover:bg-black/5 disabled:opacity-40 dark:border-white/10 dark:text-neutral-300 dark:hover:bg-white/10';
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Fewer">
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="w-6 text-center text-sm font-semibold tabular-nums text-light-text-primary dark:text-dark-text-primary">{value}</span>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="More">
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
