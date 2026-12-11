'use client';

/**
 * SchoolDayEditor.tsx
 *
 * The school day every timetable is built on: when it starts, how long lessons are,
 * where break, lunch and assembly fall. Changing a time moves everything after it, so
 * nobody retimes the rest of the day by hand. Saving can also move this term's
 * existing timetables onto the new times (each lesson keeps its place in the day).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ChevronDown, Loader2, Plus, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { TimeInput } from '@/components/ui/TimeInput';
import { cn } from '@/lib/utils';
import { useUpdateSettingsSectionMutation } from '@/lib/store/api/schoolSettingsApi';
import { useRetimeTermTimetablesMutation } from '@/lib/store/api/schoolAdminApi';
import { getScheduleForSchoolType, runsOnDay, type SchedulePeriod } from '@/lib/utils/nigerianSchoolSchedule';

type Kind = SchedulePeriod['type'];
type Row = { key: number; type: Kind; start: string; end: string };

const KIND_LABEL: Record<Kind, string> = { LESSON: 'Lesson', BREAK: 'Break', LUNCH: 'Lunch', ASSEMBLY: 'Assembly' };
const DEFAULT_LENGTH: Record<Kind, number> = { LESSON: 40, BREAK: 20, LUNCH: 40, ASSEMBLY: 15 };

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
const fromMin = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
const fits = (n: number) => n >= 0 && n <= 23 * 60 + 59;
const lengthText = (mins: number) => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
};

let nextKey = 1;
const toRows = (periods: SchedulePeriod[]): Row[] =>
  [...periods]
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
    .map((p) => ({ key: nextKey++, type: p.type, start: p.startTime, end: p.endTime }));

export interface SchoolDayEditorProps {
  isOpen: boolean;
  onClose: () => void;
  schoolId: string;
  schoolType: 'PRIMARY' | 'SECONDARY' | 'TERTIARY';
  /** The day as saved now (the school's own, or the standard one). */
  periods: SchedulePeriod[];
  /** Terms that haven't ended: their timetables can be moved to the new times. */
  terms?: { id: string; label: string }[];
  /** False while the school is still on the standard day: saving it unchanged then confirms it. */
  isSaved?: boolean;
  /** The school's working days, for days that end earlier (e.g. Friday). */
  workingDays?: string[];
}

const DEFAULT_DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'];
const DAY_NAME: Record<string, string> = {
  MONDAY: 'Monday', TUESDAY: 'Tuesday', WEDNESDAY: 'Wednesday', THURSDAY: 'Thursday',
  FRIDAY: 'Friday', SATURDAY: 'Saturday', SUNDAY: 'Sunday',
};

/** Days that end early, as "how many lessons that day" (it survives times moving). */
function shortDaysFrom(periods: SchedulePeriod[], days: string[]): Record<string, number> {
  const lessons = periods.filter((p) => p.type === 'LESSON');
  const out: Record<string, number> = {};
  for (const d of days) {
    const n = lessons.filter((p) => runsOnDay(p, d)).length;
    if (n > 0 && n < lessons.length) out[d] = n;
  }
  return out;
}

export function SchoolDayEditor({ isOpen, onClose, schoolId, schoolType, periods, terms = [], isSaved = true, workingDays = DEFAULT_DAYS }: SchoolDayEditorProps) {
  const [rows, setRows] = useState<Row[]>(() => toRows(periods));
  const [notice, setNotice] = useState<string | null>(null);
  const [moveExisting, setMoveExisting] = useState(true);
  // What's being done right now, said in words, so a slow save never looks stuck
  const [phase, setPhase] = useState<null | 'day' | 'timetables'>(null);
  // The day as it was when the editor opened; the saved copy refreshes mid-save and mustn't reset this
  const [openedWith, setOpenedWith] = useState<SchedulePeriod[]>(periods);
  const [shortDays, setShortDays] = useState<Record<string, number>>(() => shortDaysFrom(periods, workingDays));
  const [updateSection, { isLoading: isSavingDay }] = useUpdateSettingsSectionMutation();
  const [retime, { isLoading: isMoving }] = useRetimeTermTimetablesMutation();
  const saving = isSavingDay || isMoving;

  // Start from what's saved each time it opens (only then, so edits are never wiped)
  const wasOpen = useRef(false);
  useEffect(() => {
    if (isOpen && !wasOpen.current) {
      setRows(toRows(periods));
      setOpenedWith(periods);
      setShortDays(shortDaysFrom(periods, workingDays));
      setNotice(null);
      setMoveExisting(true);
      setPhase(null);
    }
    wasOpen.current = isOpen;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, periods]);

  const lessons = rows.filter((r) => r.type === 'LESSON');
  const first = rows[0];
  const last = rows[rows.length - 1];
  const commonLesson = useMemo(() => {
    const counts = new Map<number, number>();
    for (const r of lessons) {
      const d = toMin(r.end) - toMin(r.start);
      counts.set(d, (counts.get(d) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? DEFAULT_LENGTH.LESSON;
  }, [lessons]);
  // A short day only counts while it really is shorter than the full day
  const effectiveShort = Object.fromEntries(
    Object.entries(shortDays).filter(([d, n]) => workingDays.includes(d) && n >= 1 && n < lessons.length),
  ) as Record<string, number>;
  /** The day as it will be saved: each period lists the days it runs when that isn't every day. */
  const buildDay = (): SchedulePeriod[] => {
    let seen = 0;
    return rows.map((r) => {
      if (r.type === 'LESSON') seen++;
      // A period runs on a short day if it comes no later than that day's last lesson
      const days = workingDays.filter((d) => {
        const n = effectiveShort[d];
        if (n === undefined) return true;
        return r.type === 'LESSON' ? seen <= n : seen < n;
      });
      return {
        startTime: r.start,
        endTime: r.end,
        type: r.type,
        label: KIND_LABEL[r.type],
        ...(days.length < workingDays.length ? { days } : {}),
      };
    });
  };
  const shapeOf = (list: SchedulePeriod[]) =>
    JSON.stringify(
      [...list]
        .sort((a, b) => a.startTime.localeCompare(b.startTime))
        .map((p) => [p.type, p.startTime, p.endTime, workingDays.filter((d) => runsOnDay(p, d)).join()]),
    );
  const savedShape = useMemo(() => shapeOf(openedWith), [openedWith]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = shapeOf(buildDay()) !== savedShape;
  const weekly = (list: SchedulePeriod[]) =>
    workingDays.reduce((n, d) => n + list.filter((p) => p.type === 'LESSON' && runsOnDay(p, d)).length, 0);
  // Ends of each lesson, for "Friday ends after lesson N"
  const lessonEnds = lessons.map((r) => r.end);

  /** Shift rows from index `from` on by `delta` minutes; null if the day would run past midnight. */
  const shift = (list: Row[], from: number, delta: number): Row[] | null => {
    const out = list.map((r, i) => (i < from ? r : { ...r, start: fromMin(toMin(r.start) + delta), end: fromMin(toMin(r.end) + delta) }));
    return out.slice(from).every((r) => fits(toMin(r.start)) && fits(toMin(r.end))) && delta > -24 * 60 ? out : null;
  };
  const apply = (next: Row[] | null, msg = 'That would run the day past midnight.') => {
    if (!next) {
      setNotice(msg);
      return;
    }
    setNotice(null);
    setRows(next);
  };

  // Moving a start moves that row and everything after it; the row before ends earlier if it must
  const setStart = (i: number, t: string) => {
    if (!t || t === rows[i].start) return;
    let next = shift(rows, i, toMin(t) - toMin(rows[i].start));
    if (next && i > 0 && toMin(t) < toMin(next[i - 1].end)) {
      if (toMin(t) - toMin(next[i - 1].start) < 5) {
        apply(null, `That leaves no time for the ${KIND_LABEL[rows[i - 1].type].toLowerCase()} before it.`);
        return;
      }
      next = next.map((r, j) => (j === i - 1 ? { ...r, end: t } : r));
    }
    apply(next);
  };
  // Making a row longer or shorter moves everything after it
  const setEnd = (i: number, t: string) => {
    if (!t || t === rows[i].end) return;
    if (toMin(t) - toMin(rows[i].start) < 5) {
      apply(null, 'Make it at least 5 minutes long.');
      return;
    }
    const delta = toMin(t) - toMin(rows[i].end);
    const next = shift(rows, i + 1, delta);
    apply(next && next.map((r, j) => (j === i ? { ...r, end: t } : r)));
  };
  const setType = (i: number, type: Kind) => setRows((prev) => prev.map((r, j) => (j === i ? { ...r, type } : r)));
  const remove = (i: number) => {
    const mins = toMin(rows[i].end) - toMin(rows[i].start);
    const rest = rows.filter((_, j) => j !== i);
    apply(shift(rest, i, -mins));
  };
  const insertAfter = (i: number, type: Kind) => {
    const len = type === 'LESSON' ? commonLesson : DEFAULT_LENGTH[type];
    const start = i >= 0 ? rows[i].end : first ? fromMin(toMin(first.start) - len) : '08:00';
    if (!fits(toMin(start))) return apply(null);
    const row: Row = { key: nextKey++, type, start, end: fromMin(toMin(start) + len) };
    const pushed = shift(rows, i + 1, len);
    apply(pushed && [...pushed.slice(0, i + 1), row, ...pushed.slice(i + 1)]);
  };
  /**
   * Lay the day out from three answers: when it starts, when it ends, how many lessons.
   * Breaks, lunch and assembly keep their length and their place between lessons; the
   * lessons share the time that's left equally.
   */
  const layout = (startT: string, endT: string, count: number) => {
    if (!startT || !endT || count < 1) return;
    const oldLessons = rows.filter((r) => r.type === 'LESSON').length;
    // Each non-lesson row sits after a number of lessons
    let seen = 0;
    const fixed: Array<{ type: Kind; len: number; after: number }> = [];
    for (const r of rows) {
      if (r.type === 'LESSON') seen++;
      else {
        // Anything mid-day stays mid-day when lessons are dropped
        const after = seen >= oldLessons ? count : Math.min(seen, Math.max(count - 1, 0));
        fixed.push({ type: r.type, len: toMin(r.end) - toMin(r.start), after });
      }
    }
    const total = toMin(endT) - toMin(startT);
    const free = total - fixed.reduce((n, f) => n + f.len, 0);
    if (total <= 0) return apply(null, 'The day has to end after it starts.');
    const each = Math.floor(free / count);
    if (each < 20) {
      return apply(null, `That leaves ${Math.max(each, 0)} min a lesson. Make the day longer or have fewer lessons.`);
    }
    const extra = free - each * count; // a few spare minutes go to the last lessons, one each
    let at = toMin(startT);
    const out: Row[] = [];
    const push = (type: Kind, len: number) => {
      out.push({ key: nextKey++, type, start: fromMin(at), end: fromMin(at + len) });
      at += len;
    };
    for (let l = 0; l <= count; l++) {
      for (const f of fixed) if (f.after === l) push(f.type, f.len);
      if (l < count) push('LESSON', each + (l >= count - extra ? 1 : 0));
    }
    apply(out);
  };
  const lessonLengths = [...new Set(lessons.map((r) => toMin(r.end) - toMin(r.start)))].sort((a, b) => a - b);
  const lessonText =
    lessonLengths.length === 0
      ? ''
      : lessonLengths.length === 1
        ? `${lessons.length} lessons of ${lessonLengths[0]} min`
        : lessonLengths[lessonLengths.length - 1] - lessonLengths[0] <= 1
          ? `${lessons.length} lessons of about ${lessonLengths[0]} min`
          : `${lessons.length} lessons of ${lessonLengths[0]}–${lessonLengths[lessonLengths.length - 1]} min`;
  const fixedText = rows
    .filter((r) => r.type !== 'LESSON')
    .map((r) => `${KIND_LABEL[r.type].toLowerCase()} ${toMin(r.end) - toMin(r.start)} min`)
    .join(' · ');
  const [showPeriods, setShowPeriods] = useState(false);
  const resetToStandard = () => apply(toRows(getScheduleForSchoolType(schoolType).periods));

  const save = async () => {
    if (lessons.length === 0) {
      setNotice('The day needs at least one lesson.');
      return;
    }
    const day = buildDay();
    setPhase('day');
    try {
      await updateSection({
        section: 'timetable',
        body: { bellScheduleTemplates: [{ schoolType, periods: day, isDefault: true }] },
      }).unwrap();
    } catch (e) {
      setNotice((e as { data?: { message?: string } })?.data?.message ?? 'Could not save the school day. Try again.');
      setPhase(null);
      return;
    }
    if (dirty && terms.length && moveExisting) {
      setPhase('timetables');
      try {
        const results = await Promise.all(
          terms.map((t) => retime({ schoolId, termId: t.id, schoolType, periods: day }).unwrap()),
        );
        const moved = results.reduce((n, r) => n + r.data.moved, 0);
        const skipped = results.flatMap((r, i) =>
          r.data.skipped.map((label) => (terms.length > 1 ? `${label} (${terms[i].label})` : label)),
        );
        if (skipped.length) {
          toast(`School day saved. ${moved} timetable${moved === 1 ? '' : 's'} moved; ${skipped.join(', ')} kept their old times (more lessons than the new day has room for).`, { duration: 8000 });
        } else {
          toast.success(`School day saved. ${moved} timetable${moved === 1 ? '' : 's'} moved to the new times.`);
        }
      } catch (e) {
        toast.error((e as { data?: { message?: string } })?.data?.message ?? 'School day saved, but the timetables could not be moved.');
      }
    } else {
      toast.success(dirty ? 'School day saved.' : 'School day confirmed. New timetables will use it.');
    }
    setPhase(null);
    onClose();
  };

  const dayLength = first && last ? toMin(last.end) - toMin(first.start) : 0;

  const savedWeekly = weekly(openedWith);
  const newWeekly = weekly(buildDay());
  const lessonChange = newWeekly - savedWeekly;
  const canMove = terms.length > 0;
  const termNames = terms.map((t) => t.label);
  const termsText =
    termNames.length <= 1 ? termNames.join('') : `${termNames.slice(0, -1).join(', ')} and ${termNames[termNames.length - 1]}`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={
        <div>
          <div>School day</div>
          <div className="mt-0.5 text-[13px] font-normal text-light-text-muted dark:text-dark-text-muted">
            The bell times every class&apos;s timetable is built on.
          </div>
        </div>
      }
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          {phase ? (
            <span role="status" className="mr-auto flex items-center gap-2 text-[13px] text-light-text-secondary dark:text-dark-text-secondary">
              <Loader2 className="h-4 w-4 animate-spin" />
              {phase === 'day'
                ? 'Saving the school day…'
                : `Moving timetables to the new times${terms.length > 1 ? ` in ${terms.length} terms` : ''}…`}
            </span>
          ) : (
            !dirty &&
            !isSaved && (
              <span className="mr-auto text-[13px] text-light-text-muted dark:text-dark-text-muted">
                This is the standard Nigerian day. Keep it, or change it first.
              </span>
            )
          )}
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save} disabled={(isSaved && !dirty) || saving}>
            {saving ? 'Saving…' : dirty || isSaved ? 'Save school day' : 'Keep this day'}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* The three answers most schools need */}
        <div className="grid grid-cols-3 gap-3">
          <Field label="Day starts">
            <TimeInput
              label="Day starts at"
              value={first?.start ?? ''}
              commitOnBlur
              className="w-full"
              onChange={(t) => last && layout(t, last.end, lessons.length)}
            />
          </Field>
          <Field label="Day ends">
            <TimeInput
              label="Day ends at"
              value={last?.end ?? ''}
              commitOnBlur
              className="w-full"
              onChange={(t) => first && layout(first.start, t, lessons.length)}
            />
          </Field>
          <Field label="Lessons a day">
            <div className="flex h-9 items-center overflow-hidden rounded-lg border border-light-border bg-white dark:border-dark-border dark:bg-dark-surface">
              <button
                type="button"
                aria-label="One lesson fewer"
                disabled={lessons.length <= 1}
                onClick={() => first && last && layout(first.start, last.end, lessons.length - 1)}
                className="h-full w-9 text-[16px] text-light-text-secondary hover:bg-black/[0.04] disabled:opacity-40"
              >
                −
              </button>
              <span className="flex-1 text-center text-[14px] font-semibold tabular-nums">{lessons.length}</span>
              <button
                type="button"
                aria-label="One more lesson"
                disabled={lessons.length >= 14}
                onClick={() => first && last && layout(first.start, last.end, lessons.length + 1)}
                className="h-full w-9 text-[16px] text-light-text-secondary hover:bg-black/[0.04] disabled:opacity-40"
              >
                +
              </button>
            </div>
          </Field>
        </div>

        {/* The day at a glance */}
        {first && last && (
          <div>
            <DayBar rows={rows} />
            <div className="mt-2 flex items-baseline justify-between gap-3 text-[13px]">
              <span className="text-light-text-secondary dark:text-dark-text-secondary">
                <span className="font-medium text-light-text-primary dark:text-dark-text-primary">{lessonText}</span>
                {fixedText && <span className="text-light-text-muted dark:text-dark-text-muted"> · {fixedText}</span>}
              </span>
              <span className="shrink-0 text-light-text-muted dark:text-dark-text-muted">{lengthText(dayLength)}</span>
            </div>
          </div>
        )}

        {/* Days that finish early, e.g. Friday for Jumat */}
        {lessons.length > 1 && (
          <div>
            {Object.keys(effectiveShort).length === 0 ? (
              <button
                type="button"
                onClick={() => {
                  const day = workingDays.includes('FRIDAY') ? 'FRIDAY' : workingDays[workingDays.length - 1];
                  setShortDays({ [day]: Math.max(1, lessons.length - 2) });
                }}
                className="text-[13px] font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                A day ends earlier (e.g. Friday)?
              </button>
            ) : (
              <div className="rounded-xl border border-light-border px-3 py-2.5 dark:border-dark-border">
                <div className="mb-2 text-[12px] font-medium text-light-text-secondary dark:text-dark-text-secondary">Days that end earlier</div>
                <ul className="space-y-2">
                  {Object.entries(effectiveShort).map(([d, n]) => (
                    <li key={d} className="flex flex-wrap items-center gap-2 text-[13px]">
                      <select
                        aria-label="Day"
                        value={d}
                        onChange={(e) => {
                          const next = { ...effectiveShort };
                          delete next[d];
                          next[e.target.value] = n;
                          setShortDays(next);
                        }}
                        className="h-8 rounded-lg border border-light-border bg-white px-2 dark:border-dark-border dark:bg-dark-surface"
                      >
                        {workingDays
                          .filter((w) => w === d || effectiveShort[w] === undefined)
                          .map((w) => (
                            <option key={w} value={w}>
                              {DAY_NAME[w] ?? w}
                            </option>
                          ))}
                      </select>
                      <span className="text-light-text-secondary dark:text-dark-text-secondary">ends after lesson</span>
                      <select
                        aria-label={`Last lesson on ${DAY_NAME[d] ?? d}`}
                        value={n}
                        onChange={(e) => setShortDays({ ...effectiveShort, [d]: Number(e.target.value) })}
                        className="h-8 rounded-lg border border-light-border bg-white px-2 tabular-nums dark:border-dark-border dark:bg-dark-surface"
                      >
                        {lessonEnds.slice(0, -1).map((end, i) => (
                          <option key={i} value={i + 1}>
                            {i + 1} · {end}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        aria-label={`${DAY_NAME[d] ?? d} runs the full day`}
                        onClick={() => {
                          const next = { ...effectiveShort };
                          delete next[d];
                          setShortDays(next);
                        }}
                        className="ml-auto rounded-lg p-1 text-light-text-muted hover:bg-black/[0.04] hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
                {Object.keys(effectiveShort).length < workingDays.length - 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const free = workingDays.find((w) => effectiveShort[w] === undefined);
                      if (free) setShortDays({ ...effectiveShort, [free]: Math.max(1, lessons.length - 2) });
                    }}
                    className="mt-2 text-[12px] text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Another day
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {notice && (
          <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
            {notice}
          </p>
        )}

        {lessonChange !== 0 && (
          <p className="rounded-lg bg-blue-50/70 px-3 py-2 text-[13px] text-light-text-secondary dark:bg-blue-900/20 dark:text-dark-text-secondary">
            Each class will have <strong className="font-medium text-light-text-primary dark:text-dark-text-primary">{newWeekly} lessons a week</strong>{' '}
            instead of {savedWeekly}.{' '}
            {lessonChange > 0
              ? 'The new slots start empty, ready to fill.'
              : 'A class already using every slot keeps its old times until you clear some lessons.'}
          </p>
        )}

        {/* Fine-tuning, for the few who need it */}
        <div>
          <button
            type="button"
            aria-expanded={showPeriods}
            onClick={() => setShowPeriods((v) => !v)}
            className="flex items-center gap-1.5 text-[13px] font-medium text-light-text-secondary hover:text-light-text-primary dark:text-dark-text-secondary"
          >
            <ChevronDown className={cn('h-4 w-4 transition-transform', !showPeriods && '-rotate-90')} />
            Adjust each period
            <span className="font-normal text-light-text-muted dark:text-dark-text-muted">· move a break, add assembly, change one lesson</span>
          </button>

          {showPeriods && (
            <div className="mt-3">
              <ol className="divide-y divide-light-border/70 rounded-xl border border-light-border dark:divide-white/5 dark:border-white/10">
                {rows.map((r, i) => {
                  const len = toMin(r.end) - toMin(r.start);
                  const quiet = r.type !== 'LESSON';
                  return (
                    <li key={r.key} className={cn('flex items-center gap-3 px-3 py-2', quiet && 'bg-black/[0.025] dark:bg-white/[0.03]')}>
                      <select
                        aria-label="Kind"
                        value={r.type}
                        onChange={(e) => setType(i, e.target.value as Kind)}
                        className="h-8 w-[104px] rounded-lg border border-light-border bg-white px-2 text-[13px] dark:border-dark-border dark:bg-dark-surface"
                      >
                        {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
                          <option key={k} value={k}>
                            {KIND_LABEL[k]}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1.5">
                        <TimeInput label="Starts" value={r.start} commitOnBlur className="w-[76px]" onChange={(t) => setStart(i, t)} />
                        <span className="text-light-text-muted" aria-hidden>
                          –
                        </span>
                        <TimeInput label="Ends" value={r.end} commitOnBlur className="w-[76px]" onChange={(t) => setEnd(i, t)} />
                      </div>
                      <span className="w-14 text-[12px] text-light-text-muted dark:text-dark-text-muted">{len} min</span>
                      <div className="ml-auto flex items-center gap-1">
                        <AddAfter onPick={(type) => insertAfter(i, type)} />
                        <button
                          type="button"
                          aria-label={`Remove ${KIND_LABEL[r.type].toLowerCase()} at ${r.start}`}
                          onClick={() => remove(i)}
                          className="rounded-lg p-1.5 text-light-text-muted hover:bg-black/[0.04] hover:text-red-600 dark:hover:bg-white/[0.06]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ol>
              <div className="mt-2 flex items-center justify-between gap-3">
                <Button variant="ghost" size="sm" onClick={() => insertAfter(rows.length - 1, 'LESSON')}>
                  <Plus className="mr-1 h-4 w-4" />
                  Add a lesson at the end
                </Button>
                <button
                  type="button"
                  onClick={resetToStandard}
                  className="text-[12px] text-light-text-muted underline-offset-2 hover:underline dark:text-dark-text-muted"
                >
                  Use the standard Nigerian day
                </button>
              </div>
            </div>
          )}
        </div>

        {/* What happens to timetables already made */}
        {canMove && dirty && (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-light-border px-3 py-3 dark:border-dark-border">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-gray-300"
              checked={moveExisting}
              onChange={(e) => setMoveExisting(e.target.checked)}
            />
            <span className="text-[13px]">
              <span className="block font-medium text-light-text-primary dark:text-dark-text-primary">
                Update timetables already made for {termsText}
              </span>
              <span className="mt-0.5 block text-light-text-secondary dark:text-dark-text-secondary">
                Lessons stay in the same order and only their times change. Maths in the 2nd lesson stays in the 2nd lesson.
                Untick to leave them on the old times.
              </span>
            </span>
          </label>
        )}
      </div>
    </Modal>
  );
}

/** The day drawn to scale: lessons numbered, breaks marked, times underneath. */
function DayBar({ rows }: { rows: Row[] }) {
  const start = toMin(rows[0].start);
  const total = Math.max(toMin(rows[rows.length - 1].end) - start, 1);
  let n = 0;
  const marks = rows.filter((r) => r.type !== 'LESSON');
  return (
    <div>
      <div className="flex h-10 w-full gap-[2px] overflow-hidden rounded-lg" aria-hidden>
        {rows.map((r) => {
          const len = toMin(r.end) - toMin(r.start);
          const lesson = r.type === 'LESSON';
          if (lesson) n++;
          return (
            <div
              key={r.key}
              title={`${KIND_LABEL[r.type]} ${r.start}–${r.end}`}
              style={{ flexGrow: len, flexBasis: 0 }}
              className={cn(
                'flex min-w-0 items-center justify-center text-[11px] font-medium',
                lesson
                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200'
                  : 'bg-black/[0.06] text-light-text-muted dark:bg-white/[0.08] dark:text-dark-text-muted',
              )}
            >
              <span className="truncate px-1">{lesson ? n : len >= 20 ? KIND_LABEL[r.type] : ''}</span>
            </div>
          );
        })}
      </div>
      <div className="relative mt-1 h-4 text-[11px] tabular-nums text-light-text-muted dark:text-dark-text-muted">
        <span className="absolute left-0">{rows[0].start}</span>
        {marks.map((r) => {
          const at = ((toMin(r.start) - start) / total) * 100;
          if (at < 8 || at > 88) return null;
          return (
            <span key={r.key} className="absolute -translate-x-1/2" style={{ left: `${at}%` }}>
              {r.start}
            </span>
          );
        })}
        <span className="absolute right-0">{rows[rows.length - 1].end}</span>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-[12px] font-medium text-light-text-secondary dark:text-dark-text-secondary">{label}</div>
      {children}
    </div>
  );
}

/** Small "+" that adds a lesson, break, lunch or assembly right after a row. */
function AddAfter({ onPick }: { onPick: (type: Kind) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Add after this"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="rounded-lg p-1.5 text-light-text-muted hover:bg-black/[0.04] hover:text-light-text-primary dark:hover:bg-white/[0.06]"
      >
        <Plus className="h-4 w-4" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-10 mt-1 w-40 rounded-xl border border-light-border bg-white p-1 dark:border-dark-border dark:bg-dark-surface"
          onMouseLeave={() => setOpen(false)}
        >
          <div className="px-2 py-1 text-[11px] text-light-text-muted">Add after this</div>
          {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
            <button
              key={k}
              role="menuitem"
              type="button"
              onClick={() => {
                onPick(k);
                setOpen(false);
              }}
              className="block w-full rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
            >
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
