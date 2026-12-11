'use client';

import { useState } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { useUpdateTeacherLoadMutation } from '@/lib/store/api/schoolAdminApi';
import type { TeachingModel } from './useTeachingModel';
import { loadSummary } from './TeachingLoadCard';

type Tab = 'over' | 'staff' | 'free';

/**
 * Teaching load: advisory, never blocking. Collapsed it is one plain sentence; open, it is
 * three short lists (too many lessons, not enough teachers, free time) one at a time.
 * Works on the saved assignments.
 */
export function LoadHealth({
  model,
  schoolId,
  onOpenTeacher,
}: {
  model: TeachingModel;
  schoolId: string;
  onOpenTeacher: (teacherId: string) => void;
}) {
  const { board, teacherById, changeCount } = model;
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab | null>(null);
  const [includeManual, setIncludeManual] = useState(false);
  const [allGaps, setAllGaps] = useState(false);
  if (!board) return null;
  const a = board.analysis;
  const s = a.summary;
  const name = (id: string) => teacherById.get(id)?.name ?? 'A teacher';
  const loadOf = (id: string) => a.teachers.find((t) => t.teacherId === id);

  const overloaded = a.teachers.filter((t) => t.state === 'OVER');
  const under = a.teachers.filter((t) => t.state === 'UNDER').sort((x, y) => x.planned - y.planned);
  const movesFrom = (id: string) => a.moves.filter((m) => m.fromTeacherId === id && (includeManual || !m.overridesManual));
  const hasManualMoves = a.moves.some((m) => m.overridesManual);

  const { tone, sentence } = loadSummary(board);
  const healthy = tone === 'green';

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'over' as Tab, label: 'Too many lessons', count: overloaded.length },
    { id: 'staff' as Tab, label: 'Not enough teachers', count: a.gaps.length },
    { id: 'free' as Tab, label: 'Free time', count: under.length },
  ].filter((t) => t.count > 0);
  const current = tabs.find((t) => t.id === tab)?.id ?? tabs[0]?.id;

  return (
    <section className="rounded-2xl border border-light-border bg-white dark:border-white/10 dark:bg-dark-surface">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className={cn('h-2 w-2 shrink-0 rounded-full', tone === 'green' ? 'bg-emerald-500' : tone === 'red' ? 'bg-red-500' : 'bg-amber-500')} />
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-light-text-primary dark:text-dark-text-primary">Teaching load</span>
          <span className="block truncate text-[12px] text-light-text-secondary dark:text-dark-text-secondary">{sentence}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-light-text-muted dark:text-dark-text-muted">
          {open ? 'Hide' : healthy ? 'Details' : 'See what to do'}
          <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
        </span>
      </button>

      {open && (
        <div className="border-t border-light-border px-4 pb-4 pt-3 dark:border-white/10">
          <p className="mb-3 text-[12px] text-light-text-muted dark:text-dark-text-muted">
            Each teacher should take between {a.policy.min} and {a.policy.max} lessons a week (their <span className="font-medium">weekly limit</span>). You can
            change this for the school in Settings, Timetable, or for one teacher in their sheet. These are suggestions: nothing is blocked.
            {changeCount > 0 && ' Save your changes to refresh them.'}
          </p>

          {tabs.length > 1 && current && (
            <Segmented<Tab>
              aria-label="Teaching load"
              size="sm"
              className="mb-3"
              value={current}
              onChange={setTab}
              options={tabs.map((t) => ({ value: t.id, label: t.label, count: t.count }))}
            />
          )}

          {current === 'over' && (
            <div className="space-y-2">
              {hasManualMoves && (
                <label className="flex cursor-pointer items-center gap-2 text-[12px] text-light-text-secondary dark:text-dark-text-secondary">
                  <input type="checkbox" checked={includeManual} onChange={(e) => setIncludeManual(e.target.checked)} className="h-3.5 w-3.5 accent-blue-600" />
                  Also suggest moving classes someone picked by hand
                </label>
              )}
              <ul className="divide-y divide-light-border rounded-xl border border-light-border dark:divide-white/10 dark:border-white/10">
                {overloaded.map((l) => {
                  const moves = movesFrom(l.teacherId);
                  const relief = moves.reduce((n, m) => n + m.periods, 0);
                  return (
                    <li key={l.teacherId} className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <button type="button" onClick={() => onOpenTeacher(l.teacherId)} className="text-[13px] font-medium text-light-text-primary hover:underline dark:text-dark-text-primary">
                          {name(l.teacherId)}
                        </button>
                        <span className="text-[12px] tabular-nums text-red-600 dark:text-red-400">
                          {l.planned} lessons, limit {l.max}
                        </span>
                        <span className="ml-auto flex items-center gap-1">
                          {moves.length > 0 && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                model.applyMoves(moves);
                                toast.success('Added to your changes. Check them, then save.');
                              }}
                            >
                              Move {moves.length} class{moves.length === 1 ? '' : 'es'}
                            </Button>
                          )}
                          <AcceptOverload schoolId={schoolId} teacherId={l.teacherId} load={l.planned} />
                        </span>
                      </div>
                      <p className="mt-1 text-[12px] text-light-text-muted dark:text-dark-text-muted">
                        {moves.length > 0
                          ? `${moves.map((m) => `${m.className} ${m.subjectName} to ${name(m.toTeacherId).split(' ')[0]}`).join(', ')}. That brings them to ${l.planned - relief}.`
                          : 'No one else who teaches these subjects has room. See Not enough teachers.'}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {current === 'staff' && (
            <div>
              {s.teachersNeeded > 0 && (
                <p className="mb-2 text-[13px] text-light-text-primary dark:text-dark-text-primary">
                  {s.uncoveredLessons} lessons a week have no one to teach them. That is roughly{' '}
                  <span className="font-semibold">
                    {s.teachersNeeded} full-time teacher{s.teachersNeeded === 1 ? '' : 's'}
                  </span>
                  .
                </p>
              )}
              <ul className="divide-y divide-light-border rounded-xl border border-light-border dark:divide-white/10 dark:border-white/10">
                {(allGaps ? a.gaps : a.gaps.slice(0, 5)).map((g) => (
                  <li key={g.subjectId} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-3 py-2 text-[13px]">
                    <span className="w-48 shrink-0 font-medium text-light-text-primary dark:text-dark-text-primary">{g.subjectName}</span>
                    <span className="w-28 shrink-0 tabular-nums text-light-text-muted">{g.shortfall} lessons short</span>
                    <span className="min-w-0 flex-1 text-light-text-secondary dark:text-dark-text-secondary">
                      {g.advice === 'HIRE' && `Hire ${g.hires === 1 ? 'a teacher' : `${g.hires} teachers`}`}
                      {g.advice === 'PART_TIME' && 'A part-time teacher would cover it'}
                      {g.advice === 'CROSS_TRAIN' && (
                        <>
                          {g.crossTrainIds.map((id, i) => (
                            <span key={id}>
                              {i > 0 && (i === g.crossTrainIds.length - 1 ? ' or ' : ', ')}
                              <button type="button" onClick={() => onOpenTeacher(id)} className="font-medium text-blue-600 hover:underline dark:text-blue-400">
                                {name(id).split(' ')[0]}
                              </button>
                            </span>
                          ))}{' '}
                          could take it, if they can teach it
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              {a.gaps.length > 5 && (
                <button type="button" onClick={() => setAllGaps((v) => !v)} className="mt-2 text-[12px] font-medium text-blue-600 hover:underline dark:text-blue-400">
                  {allGaps ? 'Show fewer' : `Show all ${a.gaps.length} subjects`}
                </button>
              )}
            </div>
          )}

          {current === 'free' && (
            <div>
              <p className="mb-2 text-[12px] text-light-text-muted dark:text-dark-text-muted">
                Teaching fewer than {a.policy.min} lessons a week. Good people to give new classes or cover.
              </p>
              <ul className="flex flex-wrap gap-2">
                {under.map((l) => (
                  <li key={l.teacherId}>
                    <button
                      type="button"
                      onClick={() => onOpenTeacher(l.teacherId)}
                      className="rounded-lg border border-light-border px-3 py-1.5 text-[13px] text-light-text-primary hover:border-blue-400 dark:border-white/10 dark:text-dark-text-primary"
                    >
                      {name(l.teacherId)} <span className="tabular-nums text-light-text-muted">{l.planned} a week</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {s.timetableDrift > 0 && (
            <p className="mt-3 text-[12px] text-light-text-muted dark:text-dark-text-muted">
              {s.timetableDrift} teacher{s.timetableDrift === 1 ? "'s" : "s'"} timetable no longer matches the classes they&apos;re given. Regenerate this term&apos;s timetable to update it.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

/** Accept a teacher's current overload, with a reason. Advisory: it only stops the alerts. */
export function AcceptOverload({ schoolId, teacherId, load, className }: { schoolId: string; teacherId: string; load: number; className?: string }) {
  const [editing, setEditing] = useState(false);
  const [reason, setReason] = useState('');
  const [update, { isLoading }] = useUpdateTeacherLoadMutation();
  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className={cn('rounded-lg px-2 py-1 text-[12px] font-medium text-light-text-secondary hover:bg-black/5 dark:text-dark-text-secondary dark:hover:bg-white/10', className)}
      >
        Accept overload
      </button>
    );
  }
  return (
    <form
      className={cn('flex w-full items-center gap-2 sm:w-auto', className)}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!reason.trim()) return;
        try {
          await update({ schoolId, teacherId, overloadApprovedUpTo: load, overloadReason: reason.trim() }).unwrap();
          toast.success(`Accepted up to ${load} lessons a week`);
          setEditing(false);
        } catch (err: any) {
          toast.error(err?.data?.message || 'Could not save');
        }
      }}
    >
      <input
        autoFocus
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Why? e.g. exam class, no one else qualified"
        maxLength={200}
        className="h-8 min-w-0 flex-1 rounded-lg border border-light-border bg-transparent px-2 text-[12px] outline-none focus:border-blue-500 sm:w-72 dark:border-white/10"
      />
      <Button size="sm" variant="primary" type="submit" disabled={!reason.trim() || isLoading}>
        {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Accept'}
      </Button>
      <button type="button" onClick={() => setEditing(false)} className="text-[12px] text-light-text-muted hover:underline">
        Cancel
      </button>
    </form>
  );
}
