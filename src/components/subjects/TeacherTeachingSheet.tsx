'use client';

import { useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { initials, useTeachingModel, type SchoolKind, type TeachingModel } from './useTeachingModel';
import { AcceptOverload } from './LoadHealth';
import { useUpdateTeacherLoadMutation } from '@/lib/store/api/schoolAdminApi';
import toast from 'react-hot-toast';

/**
 * Teacher-first: everything one teacher teaches, on one screen. Tap a class chip to give them
 * that subject there (taking it from whoever had it); tap the subject name to toggle every arm.
 * Primary schools add "class teacher of", which covers every subject without a specialist.
 */
export function TeacherTeachingSheet({
  model,
  teacherId,
  isOpen,
  onClose,
}: {
  model: TeachingModel;
  teacherId: string | null;
  isOpen: boolean;
  onClose: () => void;
}) {
  const { board, teacherById, loads, isPrimary, changeCount, isSaving } = model;
  const teacher = teacherId ? teacherById.get(teacherId) : undefined;

  const footer = (
    <div className="flex w-full items-center gap-3">
      <span className="text-[13px] text-light-text-secondary dark:text-dark-text-secondary">
        {changeCount ? `${changeCount} unsaved change${changeCount === 1 ? '' : 's'}` : 'Tap a class to give it to them'}
      </span>
      <div className="ml-auto flex gap-2">
        <Button variant="ghost" size="sm" onClick={onClose}>
          {changeCount ? 'Later' : 'Done'}
        </Button>
        {changeCount > 0 && (
          <Button
            variant="primary"
            size="sm"
            disabled={isSaving}
            onClick={async () => {
              if (await model.save()) onClose();
            }}
          >
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save
          </Button>
        )}
      </div>
    </div>
  );

  const load = teacher ? loads.get(teacher.id) ?? 0 : 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      footer={footer}
      title={
        teacher ? (
          <div className="flex items-center gap-3">
            <Avatar name={teacher.name} photo={teacher.photo} />
            <div className="min-w-0">
              <div className="truncate">What {teacher.name.split(' ')[0]} teaches</div>
              <div className={cn('text-[12px] font-normal tabular-nums', model.stateOf(teacher.id) === 'OVER' ? 'text-red-600 dark:text-red-400' : 'text-light-text-muted dark:text-dark-text-muted')}>
                {load} of {teacher.cap} lessons a week
              </div>
            </div>
          </div>
        ) : (
          'What they teach'
        )
      }
    >
      {!board || !teacher ? (
        <div className="flex justify-center py-16 text-light-text-muted">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : !board.session ? (
        <p className="py-10 text-center text-sm text-light-text-secondary">Start the academic session first; teaching is set per session.</p>
      ) : (
        <div className="space-y-5">
          <LoadRange model={model} teacherId={teacher.id} />
          {isPrimary && <ClassTeacherOf model={model} teacherId={teacher.id} />}
          <SubjectsByLevel model={model} teacherId={teacher.id} />
        </div>
      )}
    </Modal>
  );
}

/** Opens the sheet with its own data; for pages that are not the board (Staff). */
export function TeacherTeachingSheetStandalone({
  schoolId,
  schoolType,
  teacherId,
  onClose,
}: {
  schoolId: string;
  schoolType: SchoolKind;
  teacherId: string | null;
  onClose: () => void;
}) {
  // Fetched only once a sheet is opened, not on every visit to the page that hosts it.
  const model = useTeachingModel(schoolId, schoolType, { skip: !teacherId });
  return (
    <TeacherTeachingSheet
      model={model}
      teacherId={teacherId}
      isOpen={!!teacherId}
      onClose={() => {
        model.discard();
        onClose();
      }}
    />
  );
}

function Avatar({ name, photo, size = 36 }: { name: string; photo: string | null; size?: number }) {
  return photo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={photo} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-neutral-200 text-[13px] font-semibold text-neutral-700 dark:bg-white/15 dark:text-neutral-200"
      style={{ width: size, height: size }}
    >
      {initials(name)}
    </span>
  );
}

/**
 * Their range (own or the school's) and any accepted overload. Advisory: it changes what
 * counts as healthy and who gets alerted, never what can be assigned.
 */
function LoadRange({ model, teacherId }: { model: TeachingModel; teacherId: string }) {
  const { board, teacherById, loads, schoolId, stateOf } = model;
  const t = teacherById.get(teacherId)!;
  const [editing, setEditing] = useState(false);
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [note, setNote] = useState('');
  const [update, { isLoading }] = useUpdateTeacherLoadMutation();
  const load = loads.get(teacherId) ?? 0;
  const state = stateOf(teacherId);
  const school = board!.loadPolicy;
  const own = t.ownMax !== null || t.ownMin !== null;

  const save = async (body: Parameters<typeof update>[0]) => {
    try {
      await update(body).unwrap();
      toast.success('Saved');
      setEditing(false);
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not save');
    }
  };

  return (
    <section className="rounded-xl border border-light-border px-3 py-2.5 dark:border-white/10">
      {!editing ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
          <span className="text-light-text-secondary dark:text-dark-text-secondary">
            Should teach{' '}
            <span className="font-medium tabular-nums text-light-text-primary dark:text-dark-text-primary">
              {t.min} to {t.cap} lessons a week
            </span>
            {own ? (t.loadNote ? ` · ${t.loadNote}` : ' · set for them') : " · the school's usual"}
          </span>
          <button
            type="button"
            onClick={() => {
              setMin(t.ownMin?.toString() ?? '');
              setMax(t.ownMax?.toString() ?? '');
              setNote(t.loadNote ?? '');
              setEditing(true);
            }}
            className="text-[12px] font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            Change
          </button>
          {state === 'OVER' && <AcceptOverload schoolId={schoolId} teacherId={teacherId} load={load} className="ml-auto" />}
          <span className="w-full text-[11px] text-light-text-muted dark:text-dark-text-muted">
            Below {t.min} they have free time to take more. Above {t.cap} is more than they should carry.
          </span>
          {t.overloadApprovedUpTo !== null && (
            <span className="w-full text-[12px] text-light-text-muted dark:text-dark-text-muted">
              Allowed up to {t.overloadApprovedUpTo} for now
              {t.overloadReason ? `: ${t.overloadReason}` : ''}.{' '}
              <button
                type="button"
                onClick={() => save({ schoolId, teacherId, overloadApprovedUpTo: null, overloadReason: null })}
                className="font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                Withdraw
              </button>
            </span>
          )}
        </div>
      ) : (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const n = (v: string) => (v.trim() === '' ? null : Math.max(0, Math.round(Number(v))));
            save({ schoolId, teacherId, minPeriodsPerWeek: n(min), maxPeriodsPerWeek: n(max), loadNote: note.trim() || null });
          }}
        >
          <Field label="At least" value={min} onChange={setMin} placeholder={String(school.min)} />
          <Field label="At most" value={max} onChange={setMax} placeholder={String(school.max)} />
          <label className="flex min-w-[12rem] flex-1 flex-col gap-1 text-[11px] text-light-text-muted">
            Why (optional)
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Vice principal, part-time"
              maxLength={200}
              className="h-8 rounded-lg border border-light-border bg-transparent px-2 text-[13px] text-light-text-primary outline-none focus:border-blue-500 dark:border-white/10 dark:text-dark-text-primary"
            />
          </label>
          <Button size="sm" variant="primary" type="submit" disabled={isLoading}>
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save'}
          </Button>
          <Button size="sm" variant="ghost" type="button" onClick={() => setEditing(false)}>
            Cancel
          </Button>
          <p className="w-full text-[11px] text-light-text-muted">Lessons a week this teacher should take. Leave blank to use the school&apos;s usual {school.min} to {school.max}. Useful for part-time staff or teachers with other duties.</p>
        </form>
      )}
    </section>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="flex w-20 flex-col gap-1 text-[11px] text-light-text-muted">
      {label}
      <input
        type="number"
        min={0}
        max={60}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-8 rounded-lg border border-light-border bg-transparent px-2 text-[13px] tabular-nums text-light-text-primary outline-none focus:border-blue-500 dark:border-white/10 dark:text-dark-text-primary"
      />
    </label>
  );
}

function ClassTeacherOf({ model, teacherId }: { model: TeachingModel; teacherId: string }) {
  const { board, classTeacherAt, teacherById, setClassTeacher } = model;
  return (
    <section>
      <h3 className="text-[13px] font-semibold text-light-text-primary dark:text-dark-text-primary">Class teacher of</h3>
      <p className="mb-2 text-[12px] text-light-text-muted dark:text-dark-text-muted">
        Teaches that class every subject that has no specialist.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {board!.levels.flatMap((l) =>
          l.arms.map((a) => {
            const holder = classTeacherAt(a.id);
            const mine = holder === teacherId;
            const other = holder && !mine ? teacherById.get(holder) : undefined;
            return (
              <Chip
                key={a.id}
                on={mine}
                label={`${l.name} ${a.name}`}
                taken={other?.name}
                onClick={() => setClassTeacher([a.id], mine ? null : teacherId)}
              />
            );
          }),
        )}
      </div>
    </section>
  );
}

function SubjectsByLevel({ model, teacherId }: { model: TeachingModel; teacherId: string }) {
  const { board, planByLevel, subjectById, specialistAt, teacherById, assign, isPrimary } = model;
  const teacher = teacherById.get(teacherId)!;
  // Subjects picked here but not yet given any class (nothing to save until a class is tapped).
  const [picked, setPicked] = useState<Set<string>>(() => new Set());

  // Subjects they are marked for, or already teach somewhere.
  const theirs = useMemo(() => {
    const ids = new Set(teacher.subjectIds);
    for (const l of board!.levels)
      for (const a of l.arms)
        for (const p of planByLevel.get(l.id) ?? []) if (specialistAt(a.id, p.subjectId) === teacherId) ids.add(p.subjectId);
    return ids;
  }, [board, planByLevel, specialistAt, teacher, teacherId]);
  const shown = (id: string) => theirs.has(id) || picked.has(id);

  // Every subject in the weekly plan, once.
  const allSubjects = useMemo(() => {
    const ids = new Set(board!.plan.map((p) => p.subjectId));
    return [...ids]
      .map((id) => ({ id, name: subjectById.get(id)?.name ?? '' }))
      .filter((s) => s.name)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [board, subjectById]);

  const levels = board!.levels
    .map((l) => ({
      ...l,
      subjects: (planByLevel.get(l.id) ?? [])
        .filter((p) => shown(p.subjectId))
        .map((p) => ({ id: p.subjectId, name: subjectById.get(p.subjectId)?.name ?? '', periods: p.periods }))
        .filter((s) => s.name)
        .sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .filter((l) => l.subjects.length > 0);

  const first = teacher.name.split(' ')[0];

  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-[13px] font-semibold text-light-text-primary dark:text-dark-text-primary">
          {isPrimary ? 'Specialist subjects' : `Subjects ${first} teaches`}
        </h3>
        <p className="mb-2 text-[12px] text-light-text-muted dark:text-dark-text-muted">
          {isPrimary
            ? 'Only for subjects they teach outside their own class, like French or Music.'
            : 'Pick their subjects, then tap the classes below.'}
        </p>
        {allSubjects.length === 0 ? (
          <p className="text-[13px] text-light-text-secondary">No subjects in the weekly plan yet.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {allSubjects.map((sub) => {
              const locked = theirs.has(sub.id);
              const on = locked || picked.has(sub.id);
              return (
                <Chip
                  key={sub.id}
                  on={on}
                  label={sub.name}
                  title={locked ? 'Teaches this. Remove their classes below to drop it.' : undefined}
                  onClick={() => {
                    if (locked) return;
                    setPicked((prev) => {
                      const next = new Set(prev);
                      if (next.has(sub.id)) next.delete(sub.id);
                      else next.add(sub.id);
                      return next;
                    });
                  }}
                />
              );
            })}
          </div>
        )}
      </div>

      {(() => {
        // A subject on its own isn't saved: it only sticks once a class is tapped for it.
        const waiting = [...picked].filter((id) => !theirs.has(id)).map((id) => subjectById.get(id)?.name).filter(Boolean);
        if (waiting.length === 0) return null;
        return (
          <p className="-mt-2 text-[12px] text-amber-700 dark:text-amber-400">
            Tap at least one class for {waiting.join(', ')} below, or it won&apos;t be kept.
          </p>
        );
      })()}

      {levels.length > 0 && (
        <div className="space-y-4">
          {levels.map((l) => (
            <div key={l.id}>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-light-text-muted dark:text-dark-text-muted">{l.name}</div>
              <div className="divide-y divide-light-border/70 rounded-xl border border-light-border dark:divide-white/5 dark:border-white/10">
                {l.subjects.map((s) => {
                  const mineAll = l.arms.every((a) => specialistAt(a.id, s.id) === teacherId);
                  return (
                    <div key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2">
                      <button
                        type="button"
                        onClick={() => assign(l.arms.map((a) => a.id), s.id, mineAll ? null : teacherId)}
                        className="w-44 shrink-0 text-left"
                        title={mineAll ? 'Remove from every arm' : 'Give them every arm'}
                      >
                        <div className="truncate text-[13px] font-medium text-light-text-primary hover:underline dark:text-dark-text-primary">{s.name}</div>
                        <div className="text-[11px] text-light-text-muted dark:text-dark-text-muted">{s.periods} a week per class</div>
                      </button>
                      <div className="flex flex-wrap gap-1.5">
                        {l.arms.map((a) => {
                          const holder = specialistAt(a.id, s.id);
                          const mine = holder === teacherId;
                          const other = holder && !mine ? teacherById.get(holder) : undefined;
                          return (
                            <Chip
                              key={a.id}
                              on={mine}
                              label={`${l.name} ${a.name}`}
                              taken={other?.name}
                              onClick={() => assign([a.id], s.id, mine ? null : teacherId)}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function Chip({ on, label, taken, title, onClick }: { on: boolean; label: string; taken?: string; title?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      title={title ?? (taken ? `Taught by ${taken}. Tap to give it to this teacher instead.` : undefined)}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors',
        on
          ? 'border-blue-600 bg-blue-600 text-white'
          : taken
            ? 'border-light-border bg-light-bg text-light-text-muted hover:border-neutral-300 dark:border-white/10 dark:bg-white/5'
            : 'border-neutral-300 bg-white text-light-text-primary hover:border-blue-400 dark:border-white/15 dark:bg-transparent dark:text-dark-text-primary',
      )}
    >
      {label}
      {taken && <span className="rounded bg-black/5 px-1 text-[10px] dark:bg-white/10">{initials(taken)}</span>}
    </button>
  );
}
