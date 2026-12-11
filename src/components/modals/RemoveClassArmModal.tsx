'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, Info, Loader2, Plus, Split } from 'lucide-react';
import toast from 'react-hot-toast';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { useDeleteClassMutation, useGetClassRemovalCheckQuery } from '@/lib/store/api/schoolAdminApi';

/**
 * Removing a class arm. Students are never dropped out of the school with it:
 * they move to another arm of the same level first. An arm with past records
 * (former students, marks, lesson progress) stays, so history keeps its class.
 */
export function RemoveClassArmModal({
  isOpen,
  onClose,
  schoolId,
  classId,
  onAddArm,
  onRemoved,
}: {
  isOpen: boolean;
  onClose: () => void;
  schoolId: string;
  classId: string | null;
  /** No other arm to move students into: offer to make one. */
  onAddArm?: () => void;
  /** Called the moment the server confirms, so the page can drop the arm without waiting for a refetch. */
  onRemoved?: (id: string, movedTo?: { id: string; students: number }[]) => void;
}) {
  const { data, isFetching, error } = useGetClassRemovalCheckQuery(
    { schoolId, classId: classId ?? '' },
    { skip: !isOpen || !classId },
  );
  const check = data?.data;
  const [moveTo, setMoveTo] = useState<string | null>(null);
  const [deleteClass, { isLoading }] = useDeleteClassMutation();

  // Suggest spreading when there's more than one student and more than one arm to share
  // them; otherwise the arm with the most room.
  useEffect(() => {
    if (!check || check.students === 0) return setMoveTo(null);
    if (check.spread && check.students > 1) return setMoveTo(SPREAD);
    const best = [...check.siblings].sort((a, b) => room(b) - room(a))[0];
    setMoveTo(best?.id ?? null);
  }, [check]);

  const spreading = moveTo === SPREAD;
  const target = check?.siblings.find((s) => s.id === moveTo);
  const overCapacity = target && target.capacity != null && target.students + (check?.students ?? 0) > target.capacity;
  const moves: { id: string; students: number }[] = !check || check.students === 0
    ? []
    : spreading
      ? (check.spread ?? []).filter((x) => x.adds > 0).map((x) => ({ id: x.id, students: x.adds }))
      : moveTo ? [{ id: moveTo, students: check.students }] : [];
  const blocked = !!check && (check.hasHistory || (check.students > 0 && check.siblings.length === 0));

  const confirm = async () => {
    if (!check || !classId) return;
    try {
      await deleteClass({ schoolId, classId, moveTo: check.students > 0 ? moveTo ?? undefined : undefined }).unwrap();
      onRemoved?.(classId, moves.length ? moves : undefined);
      toast.success(
        check.students > 0 && spreading
          ? `${check.students} students shared across ${moves.length} arms. ${check.name} removed.`
          : check.students > 0 && target
            ? `${check.students} ${plural(check.students, 'student')} moved to ${target.name}. ${check.name} removed.`
            : `${check.name} removed`,
      );
      onClose();
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not remove this class');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={check ? `Remove ${check.name}?` : 'Remove class'} size="md">
      {isFetching || (!check && !error) ? (
        <div className="space-y-3 py-2" aria-busy="true">
          <div className="h-4 w-2/3 animate-pulse rounded-full bg-black/[0.06]" />
          <div className="h-12 animate-pulse rounded-2xl bg-black/[0.06]" />
          <div className="h-12 animate-pulse rounded-2xl bg-black/[0.06]" />
        </div>
      ) : error || !check ? (
        <p className="text-rose-600" style={{ fontSize: 'var(--text-small)' }}>Couldn’t check this class. Try again.</p>
      ) : (
        <div className="space-y-5">
          {check.hasHistory ? (
            <Notice>
              {check.name} has records from past terms: former students, marks or lesson progress. It stays so those records keep their class.
              {check.students > 0 && ' To empty it, move its students to another arm from their profiles.'}
            </Notice>
          ) : check.students === 0 ? (
            <p className="text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-body)' }}>
              No students are in {check.name}. Removing it can’t be undone.
            </p>
          ) : check.siblings.length === 0 ? (
            <Notice>
              {check.name} has {check.students} {plural(check.students, 'student')} and is the only arm of its level. Add another arm to move them into, then remove this one.
            </Notice>
          ) : (
            <div>
              <p className="text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-body)' }}>
                {check.students} {plural(check.students, 'student')} {check.students === 1 ? 'is' : 'are'} in {check.name}. Where should they go?
              </p>
              <div className="mt-3 space-y-2" role="radiogroup">
                {check.spread && check.students > 1 && (
                  <Choice on={spreading} onSelect={() => setMoveTo(SPREAD)}>
                    <span className="flex-1">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Split className="h-4 w-4 text-[var(--agora-blue)]" /> Share them across the other arms
                      </span>
                      <span className="mt-1.5 flex flex-wrap gap-1.5">
                        {check.spread.map((x) => {
                          const sib = check.siblings.find((s) => s.id === x.id);
                          const after = (sib?.students ?? 0) + x.adds;
                          const full = sib?.capacity != null && after > sib.capacity;
                          return (
                            <span
                              key={x.id}
                              className={cn('rounded-full px-2 py-0.5 tabular-nums', full ? 'bg-amber-100 text-amber-800' : 'bg-black/[0.05] text-[var(--light-text-secondary)]')}
                              style={{ fontSize: 'var(--text-tiny)' }}
                            >
                              {x.name.split(' ').pop()} +{x.adds} → {after}
                            </span>
                          );
                        })}
                      </span>
                      <span className="mt-1 block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                        Evens out class sizes, keeping to capacity where it can.
                      </span>
                    </span>
                  </Choice>
                )}
                {check.siblings.map((s) => {
                  const on = moveTo === s.id;
                  const after = s.students + check.students;
                  const full = s.capacity != null && after > s.capacity;
                  return (
                    <Choice key={s.id} on={on} onSelect={() => setMoveTo(s.id)}>
                      <span className="flex-1 font-medium">{check.spread && check.students > 1 ? `All to ${s.name}` : s.name}</span>
                      <span className={cn('tabular-nums', full ? 'text-amber-600' : 'text-[var(--light-text-muted)]')} style={{ fontSize: 'var(--text-small)' }}>
                        {s.students} <ArrowRight className="inline h-3 w-3" /> {after}
                        {s.capacity != null && ` of ${s.capacity}`}
                      </span>
                    </Choice>
                  );
                })}
              </div>
              {overCapacity && (
                <p className="mt-2 text-amber-700" style={{ fontSize: 'var(--text-small)' }}>
                  {target!.name} goes over its capacity of {target!.capacity}. You can still move them.
                </p>
              )}
            </div>
          )}

          {!check.hasHistory && (check.timetablePeriods > 0 || check.teacherAssignments > 0) && (
            <ul className="space-y-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
              <li className="font-medium text-[var(--light-text-secondary)]">Also removed with it:</li>
              {check.timetablePeriods > 0 && <li>· {check.timetablePeriods} timetable {plural(check.timetablePeriods, 'period')}</li>}
              {check.teacherAssignments > 0 && <li>· {check.teacherAssignments} teacher {plural(check.teacherAssignments, 'assignment')}</li>}
            </ul>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={onClose} disabled={isLoading}>
              {blocked ? 'Close' : 'Cancel'}
            </Button>
            {check.students > 0 && check.siblings.length === 0 && !check.hasHistory && onAddArm && (
              <Button variant="primary" onClick={() => { onClose(); onAddArm(); }}>
                <Plus className="mr-1.5 h-4 w-4" /> Add an arm
              </Button>
            )}
            {!blocked && (
              <Button variant="danger" onClick={confirm} disabled={isLoading || (check.students > 0 && !moveTo)}>
                {isLoading && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                {check.students > 0 ? 'Move and remove' : 'Remove'}
              </Button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

const SPREAD = 'spread';

function Choice({ on, onSelect, children }: { on: boolean; onSelect: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onSelect}
      className={cn(
        'flex w-full items-start gap-3 rounded-2xl border px-4 py-3 text-left transition-colors',
        on ? 'border-[var(--agora-blue)] bg-[color-mix(in_srgb,var(--agora-blue)_6%,white)]' : 'border-[var(--light-border)] hover:border-[var(--light-text-muted)]',
      )}
    >
      <span className={cn('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 transition-colors', on ? 'border-[var(--agora-blue)] bg-[var(--agora-blue)] text-white' : 'border-[var(--light-border)]')}>
        <AnimatePresence>
          {on && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 25 }}>
              <Check className="h-3 w-3" />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      {children}
    </button>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-3 rounded-2xl bg-[var(--light-card)] p-4 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--agora-blue)]" />
      <p>{children}</p>
    </div>
  );
}

const room = (s: { students: number; capacity: number | null }) => (s.capacity ?? 1000) - s.students;
const plural = (n: number, w: string) => (n === 1 ? w : `${w}s`);
