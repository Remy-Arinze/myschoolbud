'use client';

import { PersonHover } from '@/components/people/PersonHover';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Loader2, Search, UserMinus, Wand2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { initials, useTeachingModel, type BoardTeacher as Teacher, type TeachingModel } from './useTeachingModel';
import { TeacherTeachingSheet } from './TeacherTeachingSheet';
import { LoadHealth } from './LoadHealth';
import type { LoadState } from '@/lib/store/api/schoolAdminApi';

/** subjectId null = the arm's class teacher (primary). */
type OpenCell = { armId: string; subjectId: string | null; anchor: DOMRect };

const KIND_ORDER = ['COMPULSORY', 'ELECTIVE', 'LANGUAGE', 'FAITH', 'TRADE', 'OPTIONAL'];
const KIND_LABEL: Record<string, string> = {
  COMPULSORY: 'Everyone takes',
  ELECTIVE: 'Electives',
  LANGUAGE: 'Languages',
  FAITH: 'Religion',
  TRADE: 'Trade subjects',
  OPTIONAL: 'Optional',
};

function Face({ teacher, size = 24 }: { teacher: Teacher; size?: number }) {
  return teacher.photo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={teacher.photo} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-neutral-200 font-semibold text-neutral-700 dark:bg-white/15 dark:text-neutral-200"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {initials(teacher.name)}
    </span>
  );
}

export function TeachingBoard({ schoolId, schoolType }: { schoolId: string; schoolType: 'PRIMARY' | 'SECONDARY' }) {
  const model = useTeachingModel(schoolId, schoolType);
  const { board, isLoading, isSaving, isPrimary, teacherById, subjectById, planByLevel, loads, changeCount } = model;

  const [levelId, setLevelId] = useState<string>('');
  const [open, setOpen] = useState<OpenCell | null>(null);
  const [focusTeacher, setFocusTeacher] = useState<string | null>(null);
  const [sheetTeacher, setSheetTeacher] = useState<string | null>(null);

  // The picked class, or the first one until someone picks (also covers a class that was removed).
  const level = board?.levels.find((l) => l.id === levelId) ?? board?.levels[0];
  const activeLevelId = level?.id ?? '';
  const levelBlocks = (board?.blocks ?? []).filter((b) => b.classLevelId === activeLevelId);
  const rows = useMemo(() => {
    if (!level) return [];
    const entries = planByLevel.get(level.id) ?? [];
    return KIND_ORDER.map((kind) => ({
      kind,
      subjects: entries
        .filter((e) => (KIND_ORDER.includes(e.kind) ? e.kind : 'OPTIONAL') === kind)
        .map((e) => ({ id: e.subjectId, name: subjectById.get(e.subjectId)?.name ?? '', periods: e.periods }))
        .filter((s) => s.name)
        .sort((a, b) => a.name.localeCompare(b.name)),
    })).filter((g) => g.subjects.length > 0);
  }, [level, planByLevel, subjectById]);

  // Whole school: lessons (arm × subject) that nobody teaches yet.
  const { teacherAt } = model;
  const missing = useMemo(() => {
    if (!board) return 0;
    let n = 0;
    for (const l of board.levels) for (const a of l.arms) for (const p of planByLevel.get(l.id) ?? []) if (!teacherAt(a.id, p.subjectId)) n++;
    return n;
  }, [board, planByLevel, teacherAt]);

  if (isLoading || !board) {
    return (
      <div className="flex items-center justify-center py-24 text-light-text-secondary dark:text-dark-text-secondary">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading…
      </div>
    );
  }
  if (!board.session) return <Empty title="No running session" body="Teachers are assigned for a session. Start the session first, then come back here." />;
  if (board.levels.length === 0) return <Empty title="Add your classes first" body="This is where you choose who teaches each subject in each class." />;
  if (board.teachers.length === 0) return <Empty title="Add teachers first" body="Once your staff are in, choose who teaches each subject in each class here." />;

  const levelSubjects = rows.flatMap((g) => g.subjects);
  const levelCells = levelSubjects.length * (level?.arms.length ?? 0);
  const levelFilled = level ? levelSubjects.reduce((n, s) => n + level.arms.filter((a) => teacherAt(a.id, s.id)).length, 0) : 0;

  const teachersByLoad = [...board.teachers].sort(
    (a, b) => (loads.get(b.id) ?? 0) / b.cap - (loads.get(a.id) ?? 0) / a.cap || a.name.localeCompare(b.name),
  );
  const savedClassTeacher = (armId: string) => board.classTeachers.find((c) => c.classArmId === armId)?.teacherId ?? null;

  const onSuggest = () => {
    const { filled, unfilled } = model.suggest();
    const rest = unfilled.length ? `${unfilled.slice(0, 3).join(', ')}${unfilled.length > 3 ? '…' : ''}` : '';
    if (filled === 0 && !rest) toast('Every class already has a teacher');
    else if (filled === 0) toast.error(`No free teacher is marked for ${rest}`);
    else toast.success(`Filled ${filled} lesson${filled === 1 ? '' : 's'}. Check them, then save.${rest ? ` Still open: ${rest}` : ''}`, { duration: 6000 });
  };

  return (
    <div className={cn('space-y-4', changeCount > 0 && 'pb-24')}>
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          aria-label="Class"
          value={activeLevelId}
          onChange={(v) => {
            setLevelId(v);
            setOpen(null);
          }}
          options={board.levels.map((l) => ({ value: l.id, label: l.name }))}
        />
        <p className="text-[13px] text-light-text-secondary dark:text-dark-text-secondary">
          {board.session.name} session
          {levelCells > 0 && (
            <>
              {' · '}
              <span className={cn('font-semibold', levelFilled === levelCells ? 'text-emerald-700 dark:text-emerald-400' : 'text-light-text-primary dark:text-dark-text-primary')}>
                {levelFilled} of {levelCells}
              </span>{' '}
              lessons in {level?.name} have a teacher
            </>
          )}
        </p>
        {!isPrimary && missing > 0 && (
          <Button variant="secondary" size="sm" className="ml-auto" onClick={onSuggest}>
            <Wand2 className="mr-1.5 h-4 w-4" /> Suggest teachers
          </Button>
        )}
      </div>

      <LoadHealth model={model} schoolId={schoolId} onOpenTeacher={(id) => { setOpen(null); setSheetTeacher(id); }} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0">
          {level && (
            <div className="overflow-x-auto rounded-2xl border border-light-border bg-white dark:border-white/10 dark:bg-dark-surface">
              <table className="w-full border-separate border-spacing-0 text-sm">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-20 min-w-[190px] border-b border-light-border bg-light-bg px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wide text-light-text-muted dark:border-white/10 dark:bg-dark-bg dark:text-dark-text-muted">
                      Subject
                    </th>
                    {level!.arms.map((a) => (
                      <th key={a.id} className="min-w-[150px] border-b border-light-border bg-light-bg px-2 py-3 text-left text-[13px] font-semibold text-light-text-primary dark:border-white/10 dark:bg-dark-bg dark:text-dark-text-primary">
                        {level!.name} {a.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                      <td className="sticky left-0 z-10 border-b border-light-border bg-white px-4 py-3 dark:border-white/10 dark:bg-dark-surface">
                        <div className="font-semibold text-light-text-primary dark:text-dark-text-primary">{isPrimary ? 'Class teacher' : 'Form teacher'}</div>
                        <div className="text-[11px] text-light-text-muted dark:text-dark-text-muted">
                          {isPrimary ? 'Teaches every subject below unless you pick a specialist' : 'Looks after the class, checks its results and writes report-card comments'}
                        </div>
                      </td>
                      {level!.arms.map((a) => {
                        const tid = model.classTeacherAt(a.id);
                        const t = tid ? teacherById.get(tid) : undefined;
                        const isOpen = open?.armId === a.id && open.subjectId === null;
                        return (
                          <td key={a.id} className="border-b border-light-border px-1.5 py-2 dark:border-white/10">
                            <Cell
                              teacher={t}
                              over={t ? (loads.get(t.id) ?? 0) > t.cap : false}
                              dirty={tid !== savedClassTeacher(a.id)}
                              isOpen={isOpen}
                              dimmed={!!focusTeacher && tid !== focusTeacher}
                              strong
                              label={`${isPrimary ? 'Class' : 'Form'} teacher of ${level!.name} ${a.name}`}
                              onClick={(r) => setOpen(isOpen ? null : { armId: a.id, subjectId: null, anchor: r })}
                            />
                          </td>
                        );
                      })}
                  </tr>
                  {rows.map((g) => (
                    <GroupRows key={g.kind} label={KIND_LABEL[g.kind] ?? g.kind} subjects={g.subjects} arms={level!.arms} model={model} focusTeacher={focusTeacher} open={open} onOpen={setOpen} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {level && rows.length === 0 && !isPrimary && (
            <div className="mt-4">
              <Empty
                title={`${level.name} has no subjects in its plan yet`}
                body="Choose its subjects in the weekly plan first; then pick who teaches them here. Form teachers can be set above now."
                action={<Link href="/dashboard/school/subjects?view=plan" className="text-sm font-semibold text-blue-600 hover:underline dark:text-blue-400">Open the weekly plan</Link>}
              />
            </div>
          )}
          {levelBlocks.length > 0 && (
            <div className="mt-4 rounded-2xl border border-light-border bg-white p-4 dark:border-white/10 dark:bg-dark-surface">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-[14px] font-semibold text-light-text-primary dark:text-dark-text-primary">Option blocks</h3>
                <Link href="/dashboard/school/subjects?view=electives" className="text-[13px] font-medium text-blue-600 hover:underline dark:text-blue-400">
                  Change on Electives
                </Link>
              </div>
              <p className="mt-0.5 text-[13px] text-light-text-secondary dark:text-dark-text-secondary">
                One group per subject for all of {level?.name}, at the same time in every arm.
              </p>
              <ul className="mt-3 space-y-3">
                {levelBlocks.map((b) => (
                  <li key={b.id}>
                    <div className="text-[13px] font-medium text-light-text-primary dark:text-dark-text-primary">
                      {b.name} <span className="font-normal text-light-text-muted">· {b.periods} a week</span>
                    </div>
                    <ul className="mt-1.5 flex flex-wrap gap-2">
                      {b.options.map((o) => {
                        const t = o.teacherId ? teacherById.get(o.teacherId) : null;
                        return (
                          <li
                            key={o.subjectId}
                            className="flex items-center gap-2 rounded-xl border border-light-border px-2.5 py-1.5 text-[13px] dark:border-white/10"
                          >
                            <span className="text-light-text-primary dark:text-dark-text-primary">{subjectById.get(o.subjectId)?.name ?? 'Subject'}</span>
                            {t ? (
                              <span className="flex items-center gap-1.5 text-light-text-secondary dark:text-dark-text-secondary">
                                <Face teacher={t} size={20} /> {t.name}
                              </span>
                            ) : (
                              <span className="text-amber-700 dark:text-amber-400">No teacher</span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <aside className="h-fit rounded-2xl border border-light-border bg-white dark:border-white/10 dark:bg-dark-surface xl:sticky xl:top-4">
          <div className="border-b border-light-border px-4 py-3 dark:border-white/10">
            <div className="text-[13px] font-semibold text-light-text-primary dark:text-dark-text-primary">Teachers</div>
            <div className="text-[12px] text-light-text-muted dark:text-dark-text-muted">Lessons a week. Tap one to set everything they teach.</div>
          </div>
          <ul className="max-h-[60vh] overflow-y-auto py-1">
            {teachersByLoad.map((t) => {
              const load = loads.get(t.id) ?? 0;
              const state = model.stateOf(t.id);
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(null);
                      setSheetTeacher(t.id);
                    }}
                    onMouseEnter={() => setFocusTeacher(t.id)}
                    onMouseLeave={() => setFocusTeacher(null)}
                    onFocus={() => setFocusTeacher(t.id)}
                    onBlur={() => setFocusTeacher(null)}
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-left hover:bg-black/[0.03] dark:hover:bg-white/5"
                  >
                    <Face teacher={t} size={28} />
                    <div className="min-w-0 flex-1">
                      <PersonHover kind="teacher" id={t.id}><div className="truncate text-[13px] font-medium text-light-text-primary dark:text-dark-text-primary">{t.name}</div></PersonHover>
                      <LoadBar load={load} cap={t.cap} state={state} />
                    </div>
                    <span
                      title={STATE_LABEL[state]}
                      className={cn('text-[12px] tabular-nums', state === 'OVER' ? 'font-semibold text-red-600 dark:text-red-400' : 'text-light-text-secondary dark:text-dark-text-secondary')}
                    >
                      {load}/{t.cap}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>

      {open && level && (
        <TeacherPicker key={`${open.armId}:${open.subjectId}`} anchor={open.anchor} model={model} level={level} armId={open.armId} subjectId={open.subjectId} onClose={() => setOpen(null)} />
      )}

      <TeacherTeachingSheet model={model} teacherId={sheetTeacher} isOpen={!!sheetTeacher} onClose={() => setSheetTeacher(null)} />

      {changeCount > 0 && !sheetTeacher && (
        <div className="fixed bottom-6 left-1/2 z-40 flex w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 items-center gap-3 rounded-2xl border border-light-border bg-white px-4 py-2.5 dark:border-white/10 dark:bg-dark-surface">
          <span className="text-sm text-light-text-primary dark:text-dark-text-primary">
            {changeCount} unsaved change{changeCount === 1 ? '' : 's'}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={model.discard} disabled={isSaving}>
              Discard
            </Button>
            <Button variant="primary" size="sm" onClick={model.save} disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save teachers
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

const STATE_LABEL: Record<LoadState, string> = {
  UNDER: 'Has free time',
  HEALTHY: 'Good load',
  NEAR_FULL: 'Nearly full',
  OVER: 'Too many lessons',
  OVER_APPROVED: 'Over, allowed',
};

function LoadBar({ load, cap, state }: { load: number; cap: number; state: LoadState }) {
  const pct = Math.min(100, Math.round((load / Math.max(1, cap)) * 100));
  const tone = {
    OVER: 'bg-red-500',
    OVER_APPROVED: 'bg-neutral-500',
    NEAR_FULL: 'bg-amber-500',
    HEALTHY: 'bg-blue-500',
    UNDER: 'bg-sky-300',
  }[state];
  return (
    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-black/5 dark:bg-white/10" title={STATE_LABEL[state]}>
      <div className={cn('h-full rounded-full', tone)} style={{ width: `${pct}%` }} />
    </div>
  );
}

function Empty({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-light-border px-6 py-14 text-center dark:border-white/10">
      <p className="font-semibold text-light-text-primary dark:text-dark-text-primary">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-light-text-secondary dark:text-dark-text-secondary">{body}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

function Cell({
  teacher,
  over,
  dirty,
  isOpen,
  dimmed,
  inherited,
  strong,
  label,
  onClick,
}: {
  teacher?: Teacher;
  over: boolean;
  dirty: boolean;
  isOpen: boolean;
  dimmed: boolean;
  /** Primary: no specialist, so the class teacher takes it. */
  inherited?: boolean;
  strong?: boolean;
  label: string;
  onClick: (anchor: DOMRect) => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => onClick(e.currentTarget.getBoundingClientRect())}
      aria-label={`${label}: ${teacher ? teacher.name : 'no teacher'}. Change`}
      className={cn(
        'relative flex h-10 w-full items-center gap-2 rounded-lg border px-2 text-left transition-[opacity,border-color]',
        teacher
          ? inherited
            ? 'border-transparent text-light-text-muted hover:border-light-border dark:text-dark-text-muted dark:hover:border-white/10'
            : 'border-light-border bg-white hover:border-neutral-300 dark:border-white/10 dark:bg-transparent dark:hover:border-white/25'
          : 'border-dashed border-amber-300 bg-amber-50/60 text-amber-800 hover:border-amber-400 dark:border-amber-500/40 dark:bg-amber-500/5 dark:text-amber-200',
        isOpen && 'ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-dark-surface',
        dimmed && 'opacity-35',
      )}
    >
      {teacher ? (
        inherited ? (
          <span className="truncate text-[12px]">Class teacher</span>
        ) : (
          <>
            <Face teacher={teacher} size={22} />
            <span className={cn('min-w-0 flex-1 truncate text-[13px] text-light-text-primary dark:text-dark-text-primary', strong && 'font-semibold')}>{teacher.name}</span>
            {over && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" title="Over their weekly load" />}
          </>
        )
      ) : (
        <span className="text-[12px] font-medium">Needs a teacher</span>
      )}
      {dirty && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border-2 border-white bg-amber-500 dark:border-dark-surface" />}
    </button>
  );
}

function GroupRows({
  label,
  subjects,
  arms,
  model,
  focusTeacher,
  open,
  onOpen,
}: {
  label: string;
  subjects: { id: string; name: string; periods: number }[];
  arms: { id: string; name: string }[];
  model: TeachingModel;
  focusTeacher: string | null;
  open: OpenCell | null;
  onOpen: (c: OpenCell | null) => void;
}) {
  const { teacherAt, specialistAt, teacherById, loads, isDirty, isPrimary } = model;
  return (
    <>
      <tr>
        <td colSpan={arms.length + 1} className="sticky left-0 border-b border-light-border bg-white px-4 pb-1.5 pt-4 text-[11px] font-semibold uppercase tracking-wide text-light-text-muted dark:border-white/10 dark:bg-dark-surface dark:text-dark-text-muted">
          {label}
        </td>
      </tr>
      {subjects.map((s) => (
        <tr key={s.id}>
          <td className="sticky left-0 z-10 border-b border-light-border/70 bg-white px-4 py-2 dark:border-white/5 dark:bg-dark-surface">
            <div className="truncate font-medium text-light-text-primary dark:text-dark-text-primary">{s.name}</div>
            <div className="text-[11px] text-light-text-muted dark:text-dark-text-muted">{s.periods} a week</div>
          </td>
          {arms.map((a) => {
            const tid = teacherAt(a.id, s.id);
            const t = tid ? teacherById.get(tid) : undefined;
            const isOpen = open?.armId === a.id && open.subjectId === s.id;
            return (
              <td key={a.id} className="border-b border-light-border/70 px-1.5 py-1.5 dark:border-white/5">
                <Cell
                  teacher={t}
                  over={t ? (loads.get(t.id) ?? 0) > t.cap : false}
                  dirty={isDirty(a.id, s.id)}
                  isOpen={isOpen}
                  dimmed={!!focusTeacher && tid !== focusTeacher}
                  inherited={isPrimary && !!t && !specialistAt(a.id, s.id)}
                  label={`${s.name}, ${a.name}`}
                  onClick={(r) => onOpen(isOpen ? null : { armId: a.id, subjectId: s.id, anchor: r })}
                />
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}

const PICKER_W = 320;
const PICKER_H = 420;

function TeacherPicker({
  anchor,
  model,
  level,
  armId,
  subjectId,
  onClose,
}: {
  anchor: DOMRect;
  model: TeachingModel;
  level: { id: string; name: string; arms: { id: string; name: string }[] };
  armId: string;
  subjectId: string | null;
  onClose: () => void;
}) {
  const { board, loads, subjectById, planByLevel, specialistAt, classTeacherAt, teacherAt, isPrimary } = model;
  const ref = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [allArms, setAllArms] = useState(false);
  const subject = subjectId ? subjectById.get(subjectId) : undefined;
  const armName = level.arms.find((a) => a.id === armId)?.name ?? '';
  const otherArms = level.arms.length - 1;

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const onScroll = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const t = setTimeout(() => document.addEventListener('mousedown', onDown), 0);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [onClose]);

  const current = subjectId === null ? classTeacherAt(armId) : specialistAt(armId, subjectId);
  const targetArms = allArms ? level.arms.map((a) => a.id) : [armId];
  const plan = planByLevel.get(level.id) ?? [];

  // Lessons a teacher would gain: the subject's periods per arm, or, as class teacher,
  // every lesson in those arms that has no specialist.
  const gainFor = (teacherId: string) => {
    let gain = 0;
    for (const id of targetArms) {
      if (subjectId === null) {
        // A Secondary form teacher looks after the class; it adds no lessons.
        if (!isPrimary || classTeacherAt(id) === teacherId) continue;
        for (const p of plan) if (!specialistAt(id, p.subjectId)) gain += p.periods;
      } else {
        if (teacherAt(id, subjectId) === teacherId) continue;
        gain += plan.find((p) => p.subjectId === subjectId)?.periods ?? 0;
      }
    }
    return gain;
  };

  const q = query.trim().toLowerCase();
  const matches = board!.teachers.filter((t) => !q || t.name.toLowerCase().includes(q));
  const canTeach = subjectId === null ? [] : matches.filter((t) => t.subjectIds.includes(subjectId));
  const others = subjectId === null ? matches : matches.filter((t) => !t.subjectIds.includes(subjectId));

  const left = Math.min(Math.max(8, anchor.left), window.innerWidth - PICKER_W - 8);
  const below = anchor.bottom + 6;
  const top = below + PICKER_H > window.innerHeight ? Math.max(8, anchor.top - PICKER_H - 6) : below;

  const pick = (teacherId: string | null) => {
    if (subjectId === null) model.setClassTeacher(targetArms, teacherId);
    else model.assign(targetArms, subjectId, teacherId);
    onClose();
  };

  const row = (t: Teacher) => {
    const load = loads.get(t.id) ?? 0;
    const after = load + gainFor(t.id);
    return (
      <li key={t.id}>
        <button type="button" onClick={() => pick(t.id)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-black/[0.04] dark:hover:bg-white/5">
          <Face teacher={t} size={26} />
          <span className="min-w-0 flex-1 truncate text-[13px] text-light-text-primary dark:text-dark-text-primary">{t.name}</span>
          <span className={cn('text-[12px] tabular-nums', after > t.cap ? 'font-semibold text-red-600 dark:text-red-400' : 'text-light-text-muted dark:text-dark-text-muted')}>
            {after === load ? `${load}/${t.cap}` : `${load} → ${after}/${t.cap}`}
          </span>
          {t.id === current && <Check className="h-4 w-4 text-blue-600" />}
        </button>
      </li>
    );
  };

  const title = subjectId === null ? (isPrimary ? 'Class teacher' : 'Form teacher') : subject?.name ?? '';
  const periods = subjectId === null ? null : plan.find((p) => p.subjectId === subjectId)?.periods ?? 0;

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`${title}, ${level.name} ${armName}`}
      style={{ left, top, width: PICKER_W }}
      className="fixed z-50 flex max-h-[420px] flex-col rounded-xl border border-light-border bg-white dark:border-white/10 dark:bg-dark-surface"
    >
      <div className="flex items-start justify-between gap-2 px-3 pt-3">
        <div className="min-w-0">
          <div className="truncate text-[13px] font-semibold text-light-text-primary dark:text-dark-text-primary">{title}</div>
          <div className="text-[12px] text-light-text-muted dark:text-dark-text-muted">
            {level.name} {armName}
            {periods !== null && ` · ${periods} a week`}
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 text-light-text-muted hover:bg-black/5 dark:hover:bg-white/10">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="relative px-3 pt-2">
        <Search className="pointer-events-none absolute left-5 top-1/2 mt-1 h-3.5 w-3.5 -translate-y-1/2 text-light-text-muted" />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find a teacher"
          className="h-8 w-full rounded-lg border border-light-border bg-transparent pl-7 pr-2 text-[13px] outline-none focus:border-blue-500 dark:border-white/10"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-1 py-2">
        {canTeach.length > 0 && (
          <>
            <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-light-text-muted dark:text-dark-text-muted">Teaches {subject?.name}</div>
            <ul className="px-1">{canTeach.map(row)}</ul>
          </>
        )}
        {others.length > 0 && (
          <>
            <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-light-text-muted dark:text-dark-text-muted">
              {canTeach.length > 0 ? 'Other teachers' : 'Teachers'}
            </div>
            <ul className="px-1">{others.map(row)}</ul>
          </>
        )}
        {matches.length === 0 && <p className="px-3 py-4 text-center text-[13px] text-light-text-muted">No teacher matches “{query}”.</p>}
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-light-border px-3 py-2 dark:border-white/10">
        {otherArms > 0 ? (
          <label className="flex cursor-pointer items-center gap-2 text-[12px] text-light-text-secondary dark:text-dark-text-secondary">
            <input type="checkbox" checked={allArms} onChange={(e) => setAllArms(e.target.checked)} className="h-3.5 w-3.5 accent-blue-600" />
            All {level.name} arms
          </label>
        ) : (
          <span />
        )}
        {current && (
          <button
            type="button"
            onClick={() => pick(null)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
          >
            <UserMinus className="h-3.5 w-3.5" />
            {isPrimary && subjectId !== null ? 'Back to class teacher' : 'Remove'}
          </button>
        )}
      </div>
    </div>
  );
}
