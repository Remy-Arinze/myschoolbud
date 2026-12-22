'use client';

import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { CheckCheck, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Notice, card, errMsg, muted } from '@/components/results/kit';
import { Tag } from '@/components/dashboard/PageKit';
import { useGetRegisterQuery, useSaveRegisterMutation, type Register } from '@/lib/store/api/attendanceApi';
import { STATUS, addDays, lagosToday, longDay, timeOfDay } from './kit';

type Draft = Record<string, { status: string; remarks: string }>;

/**
 * One class's register for one day: mark everyone present in one tap, change the few who aren't,
 * save. Teachers can fix it until the school's window closes; admins any time.
 */
export function RegisterSheet({ schoolId, classArmId, initialDate, onDateChange }: { schoolId: string; classArmId: string; initialDate?: string; onDateChange?: (d: string) => void }) {
  const [date, setDate] = useState(initialDate || lagosToday());
  const pick = (d: string) => {
    setDate(d);
    onDateChange?.(d);
  };
  const { currentData, isFetching, error } = useGetRegisterQuery({ schoolId, classArmId, date });
  const reg = currentData?.data;
  const today = reg?.today ?? lagosToday();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" aria-label="Day before" onClick={() => pick(addDays(date, -1))}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <input
          type="date"
          aria-label="Register day"
          value={date}
          max={today}
          onChange={(e) => e.target.value && pick(e.target.value)}
          className="h-9 rounded-lg border border-light-border bg-transparent px-2 text-sm dark:border-dark-border"
        />
        <Button size="sm" variant="outline" aria-label="Next day" disabled={date >= today} onClick={() => pick(addDays(date, 1))}>
          <ChevronRight className="h-4 w-4" />
        </Button>
        {date !== today && (
          <Button size="sm" variant="ghost" onClick={() => pick(today)}>
            Today
          </Button>
        )}
        <span className={cn('text-sm', muted)}>{longDay(date)}</span>
      </div>

      {error ? (
        <Notice tone="error">{errMsg(error)}</Notice>
      ) : !reg ? (
        <div className={cn(card, 'p-6 text-sm', muted)}>{isFetching ? 'Loading the register…' : ''}</div>
      ) : (
        <RegisterBody key={`${reg.arm.id}:${reg.date}:${reg.markedAt ?? ''}`} schoolId={schoolId} reg={reg} />
      )}
    </div>
  );
}

function RegisterBody({ schoolId, reg }: { schoolId: string; reg: Register }) {
  const [draft, setDraft] = useState<Draft>(() =>
    Object.fromEntries(reg.students.filter((s) => s.status).map((s) => [s.enrollmentId, { status: s.status!, remarks: s.remarks ?? '' }])),
  );
  const [save, { isLoading: saving }] = useSaveRegisterMutation();

  const marked = reg.students.filter((s) => draft[s.enrollmentId]).length;
  const left = reg.students.length - marked;
  const changed = useMemo(
    () => reg.students.some((s) => (draft[s.enrollmentId]?.status ?? null) !== s.status || (draft[s.enrollmentId]?.remarks ?? '') !== (s.remarks ?? '')),
    [draft, reg.students],
  );
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const d of Object.values(draft)) c[d.status] = (c[d.status] ?? 0) + 1;
    return c;
  }, [draft]);

  const set = (id: string, status: string) => setDraft((d) => ({ ...d, [id]: { status, remarks: status === 'PRESENT' ? '' : d[id]?.remarks ?? '' } }));
  const restPresent = () =>
    setDraft((d) => {
      const next = { ...d };
      for (const s of reg.students) if (!next[s.enrollmentId]) next[s.enrollmentId] = { status: 'PRESENT', remarks: '' };
      return next;
    });

  const submit = async () => {
    try {
      await save({
        schoolId,
        classArmId: reg.arm.id,
        date: reg.date,
        entries: reg.students.map((s) => ({ enrollmentId: s.enrollmentId, status: draft[s.enrollmentId].status, remarks: draft[s.enrollmentId].remarks || null })),
      }).unwrap();
      const absent = counts.ABSENT ?? 0;
      toast.success(`Register saved. ${marked - absent} in school${absent ? `, ${absent} absent` : ''}.`);
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  if (!reg.schoolDay) return <Notice>{reg.reason}: there is no register for this day.</Notice>;
  if (!reg.students.length) return <Notice>No students are in this class yet.</Notice>;

  const editable = reg.canEdit;
  return (
    <div className={cn(card, 'overflow-hidden')}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-light-border px-4 py-3 dark:border-dark-border">
        <div className="min-w-0">
          <div className="font-medium">{reg.arm.name}</div>
          <p className={cn('text-xs', muted)}>
            {reg.taken
              ? `Taken${reg.markedBy ? ` by ${reg.markedBy}` : ''}${reg.markedAt ? ` at ${timeOfDay(reg.markedAt)}` : ''}${reg.complete ? '' : ' · some students not marked'}`
              : 'Not taken yet'}
            {reg.term ? ` · ${reg.term.name}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {reg.statuses.map((s) =>
            counts[s] ? (
              <span key={s} className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums', STATUS[s]?.chip ?? STATUS.OTHER.chip)}>
                {counts[s]} {STATUS[s]?.label.toLowerCase() ?? s.toLowerCase()}
              </span>
            ) : null,
          )}
          {editable && left > 0 && (
            <Button size="sm" variant="outline" onClick={restPresent}>
              <CheckCheck className="mr-1.5 h-4 w-4" />
              {marked ? `Mark the other ${left} present` : 'Everyone present'}
            </Button>
          )}
        </div>
      </div>

      {!editable && reg.cannotEditReason && (
        <div className="border-b border-light-border px-4 py-2 text-xs text-amber-700 dark:border-dark-border dark:text-amber-300">{reg.cannotEditReason}</div>
      )}

      <ul className="divide-y divide-light-border dark:divide-dark-border">
        {reg.students.map((s, i) => {
          const d = draft[s.enrollmentId];
          return (
            <li key={s.enrollmentId} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
              <span className={cn('w-6 text-right text-xs tabular-nums', muted)}>{i + 1}</span>
              <div className="min-w-[10rem] flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{s.name}</span>
                  {s.absentBefore >= 2 && <Tag tone="amber">Away {s.absentBefore} days</Tag>}
                </div>
                {d && d.status !== 'PRESENT' && editable && (
                  <input
                    value={d.remarks}
                    maxLength={200}
                    placeholder="Note (optional), e.g. reason given"
                    onChange={(e) => setDraft((x) => ({ ...x, [s.enrollmentId]: { ...d, remarks: e.target.value } }))}
                    className="mt-1 h-8 w-full max-w-xs rounded-lg border border-light-border bg-transparent px-2 text-xs dark:border-dark-border"
                  />
                )}
                {d && d.remarks && !editable && <p className={cn('text-xs', muted)}>{d.remarks}</p>}
              </div>
              <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={`${s.name}'s mark`}>
                {reg.statuses.map((st) => {
                  const on = d?.status === st;
                  const look = STATUS[st] ?? STATUS.OTHER;
                  return (
                    <button
                      key={st}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      disabled={!editable}
                      title={look.label}
                      onClick={() => set(s.enrollmentId, st)}
                      className={cn(
                        'h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors',
                        on ? look.on : 'border-light-border text-light-text-secondary hover:bg-light-bg dark:border-dark-border dark:text-dark-text-secondary dark:hover:bg-dark-bg',
                        !editable && !on && 'opacity-40',
                        !editable && 'cursor-default',
                      )}
                    >
                      {look.label}
                    </button>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>

      {editable && (
        <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-light-border bg-white px-4 py-3 dark:border-dark-border dark:bg-dark-card">
          <p className={cn('text-xs', muted)}>
            {left > 0 ? `${left} student${left === 1 ? '' : 's'} still to mark` : changed ? 'Everyone is marked.' : 'Saved.'}
            {reg.editableUntil && ` Teachers can change this until ${timeOfDay(reg.editableUntil, true)}.`}
          </p>
          <Button disabled={saving || left > 0 || !changed} onClick={submit}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {reg.taken ? 'Save changes' : 'Save register'}
          </Button>
        </div>
      )}
    </div>
  );
}
