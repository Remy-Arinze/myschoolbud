'use client';

import { useState, useMemo, useEffect, useRef, useLayoutEffect, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { TimeInput, parseTimeInput } from '@/components/ui/TimeInput';
import { X, Save, Loader2, Plus, ChevronDown, Trash2, Undo2 } from 'lucide-react';
import { FadeInUp } from '@/components/ui/FadeInUp';
import { AnimatedList } from '@/components/ui/AnimatedList';
import { LoisOrb } from '@/components/ai/LoisOrb';
import {
  type TimetablePeriod,
  type DayOfWeek,
} from '@/lib/store/api/schoolAdminApi';
import { usePreviewCurateTimetableMutation } from '@/lib/store/api/schoolAdminApi';
import { DEFAULT_WORKING_DAYS } from '@/lib/calendar/instructionalDays';
import { BodyPortal } from '@/components/ui/BodyPortal';
import { useStreamMismatchConfirm } from '@/hooks/useStreamMismatchConfirm';
import { type LevelStream } from '@/lib/utils/subject-level-stream';
import { useToolAccess } from '@/hooks/useToolAccess';
import { ProChip } from '@/components/timetable/ProChip';
import { LoisAutoFillUpgradeModal, curateErrorMessage } from '@/components/timetable/LoisAutoFillUpgradeModal';
import { useEscapeToClose } from '@/components/ui/Modal';
import { toast } from 'react-hot-toast';
import {
  type ActionType,
  type EditablePeriod,
  type OpResult,
  type PeriodType,
  type SlotRow,
  addLessonAtEnd,
  addMinutes,
  toMinutes,
  buildRows,
  collectErrors,
  defaultDuration,
  durationOf,
  formatRange,
  hydratePeriods,
  insertRow,
  moveRowEnd,
  moveRowStart,
  removeRow as removeRowOp,
  suggestInsertTimes,
  typeLabel,
} from '@/lib/timetable/weekOps';

const FALLBACK_DAYS: DayOfWeek[] = [...DEFAULT_WORKING_DAYS];
const DAY_LABELS: Record<DayOfWeek, string> = {
  MONDAY: 'Mon',
  TUESDAY: 'Tue',
  WEDNESDAY: 'Wed',
  THURSDAY: 'Thu',
  FRIDAY: 'Fri',
  SATURDAY: 'Sat',
  SUNDAY: 'Sun',
};

interface EditableTimetableTableProps {
  timetable: TimetablePeriod[];
  subjects: Array<{
    id: string;
    name: string;
    code?: string;
    levelStream?: string | null;
    agoraLevelStreams?: string[] | null;
    classLevelName?: string | null;
  }>;
  courses: Array<{ id: string; name: string; code?: string }>;
  schoolType: 'PRIMARY' | 'SECONDARY' | 'TERTIARY' | null;
  workingDays?: DayOfWeek[];
  autoFillSubjects?: Array<{ id: string; name: string; code?: string }>;
  classStream?: LevelStream | null;
  classLevelName?: string;
  schoolId?: string;
  classId?: string;
  termId?: string;
  /** Subject id → who teaches it in this class (Subjects, Who teaches). Picking the subject fills them in. */
  assignedTeacherBySubject?: Map<string, string>;
  /** The school's day; a class running outside it gets a gentle warning (not an error). */
  schoolDay?: { start: string; end: string };
  /** True when the school day has no such period on that day (e.g. after a shorter Friday ends). */
  isClosed?: (startTime: string, endTime: string, day: DayOfWeek) => boolean;
  onSave: (periods: Omit<EditablePeriod, 'slotId'>[], opts: { notify: boolean }) => Promise<void>;
  /** The term is running, so saving can tell the class's teachers and students. */
  canNotify?: boolean;
  onClose: () => void;
  isLoading?: boolean;
}

const DURATION_PRESETS = [10, 15, 20, 30, 40, 45, 60] as const;

export function EditableTimetableTable({
  timetable,
  subjects,
  courses,
  schoolType,
  workingDays,
  autoFillSubjects,
  classStream = null,
  classLevelName = '',
  schoolId,
  classId,
  termId,
  assignedTeacherBySubject,
  schoolDay,
  isClosed,
  canNotify = false,
  onSave,
  onClose,
  isLoading = false,
}: EditableTimetableTableProps) {
  const DAYS = workingDays?.length ? workingDays : FALLBACK_DAYS;
  const { confirmIfNeeded, mismatchModal } = useStreamMismatchConfirm({
    classStream,
    classLevelName,
  });

  const [editablePeriods, setPeriodsState] = useState<EditablePeriod[]>(() => hydratePeriods(timetable));
  // Every change can be taken back, one step at a time (up to 50)
  const [history, setHistory] = useState<EditablePeriod[][]>([]);
  const setEditablePeriods = (next: EditablePeriod[]) => {
    if (next === editablePeriods) return;
    setHistory((h) => [...h.slice(-49), editablePeriods]);
    setPeriodsState(next);
  };
  const undo = () => {
    if (history.length === 0) return;
    setPeriodsState(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    setActionNotice(null);
  };
  const applyOp = (result: OpResult) => {
    if (result.error !== undefined) {
      setActionNotice(result.error);
      return;
    }
    setActionNotice(null);
    setEditablePeriods(result.periods);
  };
  const initialPeriodsRef = useRef(hydratePeriods(timetable));

  const [showAutoGenerateModal, setShowAutoGenerateModal] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  // Why the last save was refused (e.g. a teacher would be in two classes at once)
  const [saveError, setSaveError] = useState<string | null>(null);
  const [notify, setNotify] = useState(true);
  // Any edit after a refused save clears the old reason
  useEffect(() => setSaveError(null), [editablePeriods]);
  const [showProModal, setShowProModal] = useState(false);
  const [isAutoGenerating, setIsAutoGenerating] = useState(false);
  const { hasLoisAccess } = useToolAccess();
  const [previewCurate] = usePreviewCurateTimetableMutation();
  const canGenerate = (autoFillSubjects ?? subjects).length > 0;

  const handleAutoGenerate = async () => {
    if (!hasLoisAccess) {
      setShowProModal(true);
      return;
    }
    if (!schoolId || !termId) {
      toast.error('Missing class or term for Auto-Fill.');
      return;
    }
    setIsAutoGenerating(true);
    try {
      const res = await previewCurate({
        schoolId,
        data: { termId, classId, mode: 'FILL_EMPTY' },
      }).unwrap();
      setEditablePeriods(hydratePeriods(res.data.periods));
      setShowAutoGenerateModal(false);
    } catch (error) {
      toast.error(curateErrorMessage(error));
    } finally {
      setIsAutoGenerating(false);
    }
  };

  const rows = useMemo(() => buildRows(editablePeriods), [editablePeriods]);
  const validationErrors = useMemo(() => collectErrors(rows, editablePeriods), [rows, editablePeriods]);
  // Allowed, but worth knowing: this class starts before or ends after the rest of the school
  const outsideSchoolDay = useMemo(() => {
    if (!schoolDay || rows.length === 0) return null;
    const start = rows[0].startTime;
    const end = rows.reduce((m, r) => (r.endTime > m ? r.endTime : m), rows[0].endTime);
    const parts: string[] = [];
    if (start < schoolDay.start) parts.push(`starts at ${start}, before the school day (${schoolDay.start})`);
    if (end > schoolDay.end) parts.push(`ends at ${end}, after the school day (${schoolDay.end})`);
    return parts.length ? `This class ${parts.join(' and ')}. That's fine if it's meant to; otherwise shorten a period or remove one.` : null;
  }, [rows, schoolDay]);

  // Ctrl/Cmd+Z undoes, unless someone is typing in a field (the field's own undo wins there)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || e.shiftKey) return;
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      e.preventDefault();
      undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const isDirty = useMemo(() => {
    const initial = initialPeriodsRef.current;
    if (editablePeriods.length !== initial.length) return true;
    const key = (p: EditablePeriod) =>
      `${p.dayOfWeek}|${p.startTime}|${p.endTime}|${p.subjectId ?? ''}|${p.courseId ?? ''}|${p.teacherId ?? ''}|${p.type}`;
    const sortedCurrent = [...editablePeriods].map(key).sort();
    const sortedInitial = [...initial].map(key).sort();
    return sortedCurrent.some((k, i) => k !== sortedInitial[i]);
  }, [editablePeriods]);

  useEffect(() => {
    if (!actionNotice) return;
    const timer = window.setTimeout(() => setActionNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [actionNotice]);

  const getPeriodForSlot = (day: DayOfWeek, slotId: string) =>
    editablePeriods.find((p) => p.slotId === slotId && p.dayOfWeek === day);

  const updatePeriodInSlot = (day: DayOfWeek, slotId: string, updates: Partial<EditablePeriod>) => {
    setEditablePeriods(
      editablePeriods.map((period) =>
        period.slotId === slotId && period.dayOfWeek === day ? { ...period, ...updates } : period
      )
    );
  };

  const addPeriodToSlot = (day: DayOfWeek, row: SlotRow, updates: Partial<EditablePeriod>) => {
    setEditablePeriods([
      ...editablePeriods,
      {
        slotId: row.slotId,
        dayOfWeek: day,
        startTime: row.startTime,
        endTime: row.endTime,
        type: 'LESSON',
        ...updates,
      },
    ]);
  };

  const changeSlotType = (slotId: string, type: ActionType) => {
    setEditablePeriods(
      editablePeriods.map((period) =>
        period.slotId === slotId
          ? { ...period, type, subjectId: undefined, courseId: undefined, teacherId: undefined }
          : period
      )
    );
  };

  // Time changes move everything after them; the rules live in weekOps
  const updateRowStart = (row: SlotRow, newStart: string) => applyOp(moveRowStart(editablePeriods, row.slotId, newStart));
  const updateRowEnd = (row: SlotRow, newEnd: string) => applyOp(moveRowEnd(editablePeriods, row.slotId, newEnd));
  const insertAction = (type: ActionType, afterSlotId: string | null, startTime: string, endTime: string) =>
    applyOp(insertRow(editablePeriods, type, afterSlotId, startTime, endTime, DAYS));
  const removeRow = (row: SlotRow) => {
    const hadLessons = editablePeriods.some((p) => p.slotId === row.slotId && (p.subjectId || p.courseId));
    applyOp(removeRowOp(editablePeriods, row.slotId));
    if (hadLessons) setActionNotice(`Removed the ${row.startTime} row and its lessons. Press Undo to bring it back.`);
  };
  const addLessonRow = () => applyOp(addLessonAtEnd(editablePeriods, schoolType, DAYS));

  const handleSave = async () => {
    if (validationErrors.length > 0) return;
    setSaveError(null);
    try {
      await onSave(
        editablePeriods.map(({ slotId: _slotId, ...period }) => period),
        { notify: canNotify && notify },
      );
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Could not save. Try again.');
    }
  };

  const handleClose = () => {
    if (isDirty) {
      setShowDiscardConfirm(true);
    } else {
      onClose();
    }
  };
  // Escape asks before throwing away edits, like the close button; on the
  // "Discard changes?" prompt it means Keep editing.
  useEscapeToClose(true, () => (showDiscardConfirm ? setShowDiscardConfirm(false) : handleClose()));

  const isTertiary = schoolType === 'TERTIARY';
  const options = isTertiary ? courses : subjects;
  // This class's subjects first; the rest (other stream) under "Other subjects"
  const offeredIds = new Set((autoFillSubjects ?? options).map((o) => o.id));
  const classOptions = options.filter((o) => isTertiary || offeredIds.has(o.id));
  const otherOptions = isTertiary ? [] : options.filter((o) => !offeredIds.has(o.id));

  return (
    <BodyPortal>
    <div className="fixed inset-0 bg-black/50 z-[10050] flex items-center justify-center p-4">
      <div className="bg-[var(--light-card)] dark:bg-[var(--dark-card)] rounded-2xl w-full max-w-[95vw] max-h-[90vh] flex flex-col dark:[color-scheme:dark]">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-light-border dark:border-dark-border">
          <div className="min-w-0">
            <h2 className="font-semibold text-light-text-primary dark:text-dark-text-primary" style={{ fontSize: 'var(--text-section-title)' }}>
              Edit the whole week
            </h2>
            <p className="mt-1 text-light-text-muted max-w-3xl" style={{ fontSize: 'var(--text-small)' }}>
              Change subjects, lesson times and breaks in one table. Change a time, or add a break, lunch or assembly, and everything after it moves along, so you never retime the rest of the day by hand. Nothing is saved until you press Save.
            </p>
          </div>
          <button
            onClick={handleClose}
            aria-label="Close"
            className="rounded-lg p-1 text-light-text-muted dark:text-dark-text-muted hover:bg-black/[0.04] hover:text-light-text-primary dark:hover:text-dark-text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-6">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <InsertButton
              label="Add before the first lesson"
              schoolType={schoolType}
              getSuggestedTimes={(type) => suggestInsertTimes(type, null, rows, schoolType)}
              nextStart={rows[0]?.startTime}
              onInsert={(type, start, end) => insertAction(type, null, start, end)}
            />
            {actionNotice && (
              <p role="status" className="text-xs text-amber-700 dark:text-amber-300">{actionNotice}</p>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto"
              onClick={undo}
              disabled={history.length === 0}
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="mr-1.5 h-4 w-4" />
              Undo
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className="sticky left-0 z-20 bg-[var(--light-card)] dark:bg-[var(--dark-card)] border-b border-light-border dark:border-dark-border px-3 py-2 text-left font-medium text-light-text-muted min-w-[200px]" style={{ fontSize: 'var(--text-tiny)' }}>
                    Time
                  </th>
                  {DAYS.map((day) => (
                    <th
                      key={day}
                      className="border-b border-light-border dark:border-dark-border px-2 py-2 text-left font-semibold text-light-text-secondary dark:text-dark-text-secondary min-w-[140px]"
                      style={{ fontSize: 'var(--text-small)' }}
                    >
                      {DAY_LABELS[day]}
                    </th>
                  ))}
                  <th className="sticky right-0 z-20 bg-[var(--light-card)] dark:bg-[var(--dark-card)] border-b border-light-border dark:border-dark-border px-2 py-2 min-w-[120px]">
                    <span className="sr-only">Row actions</span>
                  </th>
                </tr>
              </thead>
              <AnimatedList as="tbody" stagger={0.04}>
                {rows.map((row, rowIndex) => {
                  const mins = durationOf(row.startTime, row.endTime);
                  const next = rows[rowIndex + 1];
                  const gap = next ? toMinutes(next.startTime) - toMinutes(row.endTime) : 0;
                  const isActionRow = row.type !== 'LESSON';

                  return (
                    <tr key={row.slotId}>
                      <td className="sticky left-0 z-10 bg-[var(--light-card)] dark:bg-[var(--dark-card)] border-b border-light-border dark:border-dark-border px-3 py-2 min-w-[200px]">
                        <div className="flex items-center gap-1.5">
                          <TimeInput
                            label="Start time"
                            value={row.startTime}
                            commitOnBlur
                            className="w-[76px]"
                            onChange={(newStartTime) => updateRowStart(row, newStartTime)}
                          />
                          <span className="text-light-text-muted" aria-hidden>–</span>
                          <TimeInput
                            label="End time"
                            value={row.endTime}
                            commitOnBlur
                            className="w-[76px]"
                            onChange={(newEndTime) => updateRowEnd(row, newEndTime)}
                          />
                        </div>
                        <p className={`mt-1 text-[10px] ${mins <= 0 || gap < 0 ? 'text-red-600' : 'text-light-text-muted'}`}>
                          {mins > 0 ? `${mins} min` : 'End is before start'}
                          {gap > 0 && ` · ${gap} min gap after`}
                          {gap < 0 && ' · runs into the next row'}
                        </p>
                      </td>
                      {isActionRow ? (
                        <td
                          colSpan={DAYS.length}
                          className="border-b border-light-border dark:border-dark-border px-2 py-2 bg-black/[0.025] dark:bg-white/[0.04]"
                        >
                          <div className="flex items-center justify-center gap-3">
                            <select
                              value={row.type}
                              onChange={(e) => changeSlotType(row.slotId, e.target.value as ActionType)}
                              className="px-2 py-1 rounded-lg border border-transparent hover:border-light-border bg-transparent font-medium uppercase tracking-wider text-light-text-secondary"
                              style={{ fontSize: 'var(--text-tiny)' }}
                              aria-label={`${typeLabel(row.type)} at ${row.startTime}: kind`}
                            >
                              <option value="ASSEMBLY">Assembly</option>
                              <option value="BREAK">Break</option>
                              <option value="LUNCH">Lunch</option>
                            </select>
                          </div>
                        </td>
                      ) : (
                        DAYS.map((day) => {
                          const period = getPeriodForSlot(day, row.slotId);
                          return (
                            <td
                              key={day}
                              className="border-b border-light-border dark:border-dark-border px-1 py-2"
                            >
                              {!period && isClosed?.(row.startTime, row.endTime, day) ? (
                                <div
                                  className="flex h-9 items-center justify-center rounded-lg bg-black/[0.03] text-[12px] text-light-text-muted dark:bg-white/[0.04]"
                                  title={`School has finished by then on ${DAY_LABELS[day]}`}
                                >
                                  Closed
                                </div>
                              ) : (
                              <select
                                aria-label={`${DAY_LABELS[day]} ${row.startTime}: ${isTertiary ? 'course' : 'subject'}`}
                                value={
                                  period
                                    ? isTertiary
                                      ? period.courseId || 'FREE_PERIOD'
                                      : period.subjectId || 'FREE_PERIOD'
                                    : 'FREE_PERIOD'
                                }
                                onChange={(e) => {
                                  const value = e.target.value;
                                  const assignment =
                                    value === 'FREE_PERIOD'
                                      ? { subjectId: undefined, courseId: undefined, teacherId: undefined }
                                      : {
                                          subjectId: isTertiary ? undefined : value,
                                          courseId: isTertiary ? value : undefined,
                                          // A new subject never keeps the old subject's teacher
                                          teacherId: isTertiary ? period?.teacherId : assignedTeacherBySubject?.get(value),
                                        };
                                  const apply = () => {
                                    if (period) {
                                      updatePeriodInSlot(day, row.slotId, assignment);
                                    } else {
                                      addPeriodToSlot(day, row, assignment);
                                    }
                                  };
                                  if (value === 'FREE_PERIOD' || isTertiary) {
                                    apply();
                                    return;
                                  }
                                  const subject = subjects.find((s) => s.id === value);
                                  confirmIfNeeded(subject, apply);
                                }}
                                className="w-full px-2 py-1.5 rounded-lg border border-[var(--light-border)] dark:border-[var(--dark-border)] bg-[var(--light-input)] dark:bg-[var(--dark-input)] text-light-text-primary dark:text-dark-text-primary"
                                style={{ fontSize: 'var(--text-small)' }}
                              >
                                <option value="FREE_PERIOD">Free</option>
                                {classOptions.map((option) => (
                                  <option key={option.id} value={option.id}>{option.name}</option>
                                ))}
                                {otherOptions.length > 0 && (
                                  <optgroup label="Other subjects">
                                    {otherOptions.map((option) => (
                                      <option key={option.id} value={option.id}>{option.name}</option>
                                    ))}
                                  </optgroup>
                                )}
                              </select>
                              )}
                            </td>
                          );
                        })
                      )}
                      <td className="sticky right-0 z-10 bg-[var(--light-card)] dark:bg-[var(--dark-card)] border-b border-light-border dark:border-dark-border px-2 py-2">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => removeRow(row)}
                            className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/20 p-1.5 rounded transition-colors flex items-center justify-center"
                            title={`Delete ${typeLabel(row.type).toLowerCase()} row`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                          <InsertButton
                            schoolType={schoolType}
                            getSuggestedTimes={(type) => suggestInsertTimes(type, row.slotId, rows, schoolType)}
                            previousEnd={row.endTime}
                            nextStart={rows[rowIndex + 1]?.startTime}
                            onInsert={(type, start, end) => insertAction(type, row.slotId, start, end)}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </AnimatedList>
            </table>
            <div className="mt-3 flex justify-start">
              <button
                type="button"
                onClick={addLessonRow}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Add a lesson row
              </button>
            </div>
          </div>
        </div>

        {outsideSchoolDay && validationErrors.length === 0 && (
          <div className="px-6 pb-2">
            <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
              {outsideSchoolDay}
            </p>
          </div>
        )}

        {validationErrors.length > 0 && (
          <div className="px-6 pb-2">
            <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-900/10 dark:border-red-800 p-4">
              <p className="text-sm font-semibold text-red-700 dark:text-red-400 mb-2">
                Please fix the following issues before saving:
              </p>
              <ul className="space-y-1">
                {validationErrors.map((err) => (
                  <li key={err} className="text-sm text-red-600 dark:text-red-400 flex items-start gap-2">
                    <span className="mt-0.5 shrink-0">•</span>
                    <span>{err}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 p-6 border-t border-light-border dark:border-dark-border">
          {saveError && (
            <p role="alert" className="mr-auto max-w-[70%] text-[13px] text-red-600 dark:text-red-400">
              Not saved. {saveError}
            </p>
          )}
          {canNotify && !saveError && isDirty && (
            <label className="mr-auto flex cursor-pointer items-center gap-2 text-[13px] text-light-text-secondary dark:text-dark-text-secondary">
              <input
                type="checkbox"
                checked={notify}
                onChange={(e) => setNotify(e.target.checked)}
                className="h-4 w-4 rounded border-light-border"
              />
              Tell this class&apos;s teachers and students what changed
            </label>
          )}
          <Button variant="ghost" onClick={handleClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSave} disabled={isLoading || validationErrors.length > 0}>
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Save
              </>
            )}
          </Button>
        </div>

        {showAutoGenerateModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[10060]">
            <FadeInUp from={{ opacity: 0, scale: 0.95 }} to={{ opacity: 1, scale: 1 }} duration={0.25} className="bg-[var(--light-card)] dark:bg-[var(--dark-card)] rounded-lg p-6 max-w-md w-full mx-4">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-full">
                  <LoisOrb size="sm" />
                </div>
                <h3 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">
                  Auto-Fill Timetable
                </h3>
              </div>

              <div className="space-y-3 mb-6">
                <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                  This will fill empty lesson slots with:
                </p>
                <ul className="text-sm text-light-text-secondary dark:text-dark-text-secondary space-y-1 ml-4">
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
                    Random {schoolType === 'TERTIARY' ? 'courses' : 'subjects'} (core subjects appear more often)
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-gray-400 rounded-full"></span>
                    1–2 free periods per day
                  </li>
                </ul>
                <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3 mt-3">
                  <p className="text-sm text-amber-800 dark:text-amber-300">
                    <strong>Note:</strong> Existing subjects, teachers, and any assembly/break/lunch rows you have already added are kept. Only empty lesson slots are filled.
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  variant="primary"
                  onClick={handleAutoGenerate}
                  className="flex-1"
                  disabled={isAutoGenerating}
                >
                  {isAutoGenerating ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <LoisOrb size="xs" className="mr-2" />
                  )}
                  Generate
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setShowAutoGenerateModal(false)}
                >
                  Cancel
                </Button>
              </div>
            </FadeInUp>
          </div>
        )}

        {showDiscardConfirm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[10060]">
            <div className="bg-[var(--light-card)] dark:bg-[var(--dark-card)] rounded-lg p-6 max-w-sm w-full mx-4 shadow-xl">
              <h3 className="text-base font-semibold text-light-text-primary dark:text-dark-text-primary mb-2">
                Discard changes?
              </h3>
              <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary mb-6">
                You have unsaved changes. Closing now will discard them permanently.
              </p>
              <div className="flex gap-3 justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowDiscardConfirm(false)}
                >
                  Keep editing
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => { setShowDiscardConfirm(false); onClose(); }}
                >
                  Discard changes
                </Button>
              </div>
            </div>
          </div>
        )}
        {mismatchModal}
        <LoisAutoFillUpgradeModal isOpen={showProModal} onClose={() => setShowProModal(false)} />
      </div>
    </div>
    </BodyPortal>
  );
}

interface InsertButtonProps {
  onInsert: (type: ActionType, startTime: string, endTime: string) => void;
  getSuggestedTimes: (type: ActionType) => { start: string; end: string };
  label?: string;
  schoolType: EditableTimetableTableProps['schoolType'];
  previousEnd?: string;
  nextStart?: string;
}

function InsertButton({
  onInsert,
  getSuggestedTimes,
  label = 'Insert',
  schoolType,
  previousEnd,
  nextStart,
}: InsertButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [insertType, setInsertType] = useState<ActionType | null>(null);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [menuPos, setMenuPos] = useState<{ top?: number; bottom?: number; right: number } | null>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const startInputRef = useRef<HTMLInputElement>(null);
  const endInputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setIsOpen(false);
    setInsertType(null);
    setStartTime('');
    setEndTime('');
  };

  const updatePosition = useCallback(() => {
    const el = anchorRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const estimatedHeight = insertType ? 280 : 150;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    setMenuPos({
      top: openUp ? undefined : rect.bottom + 4,
      bottom: openUp ? window.innerHeight - rect.top + 4 : undefined,
      right: Math.max(8, window.innerWidth - rect.right),
    });
  }, [insertType]);

  useLayoutEffect(() => {
    if (!isOpen && !insertType) {
      setMenuPos(null);
      return;
    }
    updatePosition();
    const handler = () => updatePosition();
    window.addEventListener('resize', handler);
    document.addEventListener('scroll', handler, true);
    return () => {
      window.removeEventListener('resize', handler);
      document.removeEventListener('scroll', handler, true);
    };
  }, [isOpen, insertType, updatePosition]);

  useEffect(() => {
    if (!isOpen && !insertType) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (anchorRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      reset();
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, insertType]);

  const handleTypeClick = (type: ActionType) => {
    const suggested = getSuggestedTimes(type);
    setInsertType(type);
    setStartTime(suggested.start);
    setEndTime(suggested.end);
    setIsOpen(false);
  };

  const applyDuration = (minutes: number) => {
    if (!startTime) return;
    const nextEnd = addMinutes(startTime, minutes);
    if (nextEnd) {
      setEndTime(nextEnd);
    }
  };

  const handleConfirm = () => {
    const parsedStart = parseTimeInput(startInputRef.current?.value ?? '') ?? startTime;
    const parsedEnd = parseTimeInput(endInputRef.current?.value ?? '') ?? endTime;
    if (!insertType || !parsedStart || !parsedEnd || parsedStart >= parsedEnd) return;
    if (durationOf(parsedStart, parsedEnd) < 5) return;
    onInsert(insertType, parsedStart, parsedEnd);
    reset();
  };

  const selectedDuration = startTime && endTime && startTime < endTime ? durationOf(startTime, endTime) : 0;
  const willShift = Boolean(nextStart && endTime && toMinutes(nextStart) < toMinutes(endTime));
  const shiftMinutes = willShift && nextStart ? toMinutes(endTime) - toMinutes(nextStart) : 0;
  const overlapsPrevious = Boolean(previousEnd && startTime && toMinutes(startTime) < toMinutes(previousEnd));
  const canInsert = Boolean(insertType && startTime && endTime && startTime < endTime && selectedDuration >= 5);

  return (
    <>
      <div ref={anchorRef}>
        <button
          type="button"
          onClick={() => {
            if (insertType || isOpen) {
              reset();
              return;
            }
            setIsOpen(true);
          }}
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-[var(--light-border)] dark:border-[var(--dark-border)] bg-[var(--light-input)] dark:bg-[var(--dark-input)] text-light-text-primary dark:text-dark-text-primary hover:bg-[var(--light-hover)] dark:hover:bg-[var(--dark-hover)] transition-colors"
          title="Insert assembly, break, or lunch"
          aria-label={label}
          aria-expanded={isOpen || Boolean(insertType)}
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="font-medium" style={{ fontSize: 'var(--text-tiny)' }}>{label}</span>
          <ChevronDown className={`h-3.5 w-3.5 text-light-text-secondary dark:text-dark-text-secondary transition-transform ${isOpen || insertType ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {(isOpen || insertType) && menuPos && (
        <BodyPortal>
          <div
            ref={popoverRef}
            style={{
              position: 'fixed',
              top: menuPos.top,
              bottom: menuPos.bottom,
              right: menuPos.right,
              zIndex: 10100,
            }}
            className="min-w-[168px] rounded-md border border-[var(--light-border)] dark:border-[var(--dark-border)] bg-[var(--light-card)] dark:bg-[var(--dark-card)] shadow-xl"
          >
            {insertType ? (
              <div className="p-3 flex flex-col gap-2 w-[248px]">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-medium text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-small)' }}>
                    Insert {typeLabel(insertType)}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setInsertType(null);
                      setIsOpen(true);
                    }}
                    className="text-[10px] text-light-text-muted dark:text-dark-text-muted hover:text-light-text-primary dark:hover:text-dark-text-primary"
                  >
                    Change
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {DURATION_PRESETS.map((minutes) => {
                    const active = selectedDuration === minutes;
                    return (
                      <button
                        key={minutes}
                        type="button"
                        onClick={() => applyDuration(minutes)}
                        className={`px-1.5 py-0.5 rounded text-[10px] border transition-colors ${
                          active
                            ? 'bg-[var(--agora-blue)] text-white border-[var(--agora-blue)]'
                            : 'border-[var(--light-border)] dark:border-[var(--dark-border)] text-light-text-secondary dark:text-dark-text-secondary hover:border-[var(--agora-blue)]'
                        }`}
                      >
                        {minutes}m
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-1.5">
                  <TimeInput
                    ref={startInputRef}
                    label="Start time"
                    value={startTime}
                    onChange={setStartTime}
                    className="flex-1"
                  />
                  <span className="text-xs text-light-text-muted dark:text-dark-text-muted">to</span>
                  <TimeInput
                    ref={endInputRef}
                    label="End time"
                    value={endTime}
                    onChange={setEndTime}
                    className="flex-1"
                  />
                </div>
                <p className="text-[10px] text-light-text-muted dark:text-dark-text-muted">
                  {selectedDuration > 0 ? `${selectedDuration} min` : 'Set a start and end'}
                  {willShift && ` · later slots shift ${shiftMinutes} min`}
                  {overlapsPrevious && ' · overlaps the previous period'}
                </p>
                <div className="flex gap-1">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleConfirm}
                    disabled={!canInsert}
                    className="flex-1 text-xs py-1"
                  >
                    Insert
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={reset}
                    className="text-xs py-1"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="px-3 pt-2 pb-1 text-[10px] uppercase tracking-wide text-light-text-muted dark:text-dark-text-muted">
                  {label === 'Insert' ? 'After this period' : 'Before first period'}
                </div>
                <div className="py-1">
                  {(['ASSEMBLY', 'BREAK', 'LUNCH'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => handleTypeClick(type)}
                      className="w-full text-left px-3 py-2 text-[var(--agora-blue)] hover:bg-[color-mix(in_srgb,var(--agora-blue)_16%,white)] dark:hover:bg-[color-mix(in_srgb,var(--agora-blue)_18%,var(--dark-card))] transition-colors"
                      style={{ fontSize: 'var(--text-body)' }}
                    >
                      {typeLabel(type)}
                      <span className="ml-2 text-[10px] text-light-text-muted dark:text-dark-text-muted">
                        {defaultDuration(type, schoolType)} min suggested
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </BodyPortal>
      )}
    </>
  );
}
