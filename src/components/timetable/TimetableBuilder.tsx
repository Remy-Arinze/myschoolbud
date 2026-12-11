'use client';

import { useState, useMemo } from 'react';
import {
  DndContext,
  DragOverlay,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  useDroppable,
  DragOverEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Check, ChevronDown, GripVertical, Loader2, Plus, Info } from 'lucide-react';
import { FadeInUp } from '@/components/ui/FadeInUp';
import { BodyPortal } from '@/components/ui/BodyPortal';
import { LoisOrb } from '@/components/ai/LoisOrb';
import Link from 'next/link';
import {
  type TimetablePeriod,
  type DayOfWeek,
  type PeriodType,
} from '@/lib/store/api/schoolAdminApi';
import { getScheduleFromBellTemplates, getLessonPeriods } from '@/lib/utils/nigerianSchoolSchedule';
import { useRuntimePolicies, useWorkingDays } from '@/hooks/useRuntimePolicies';
import { useStreamMismatchConfirm } from '@/hooks/useStreamMismatchConfirm';
import { usePreviewCurateTimetableMutation } from '@/lib/store/api/schoolAdminApi';
import { useToolAccess } from '@/hooks/useToolAccess';
import { ProChip } from '@/components/timetable/ProChip';
import { AutoGenerateButton } from '@/components/ui/AutoGenerateButton';
import { LoisAutoFillUpgradeModal, curateErrorMessage } from '@/components/timetable/LoisAutoFillUpgradeModal';
import { toast } from 'react-hot-toast';

const DAY_LABELS: Record<DayOfWeek, string> = {
  MONDAY: 'Mon',
  TUESDAY: 'Tue',
  WEDNESDAY: 'Wed',
  THURSDAY: 'Thu',
  FRIDAY: 'Fri',
  SATURDAY: 'Sat',
  SUNDAY: 'Sun',
};

interface DraggableSubject {
  id: string;
  name: string;
  code?: string;
  type: 'subject' | 'course' | 'free';
  levelStream?: string | null;
  agoraLevelStreams?: string[] | null;
  classLevelName?: string | null;
  streamChip?: string | null;
}

export interface TimetableSlot {
  dayOfWeek: DayOfWeek;
  period: { startTime: string; endTime: string; type: string };
  periodData?: TimetablePeriod;
}

interface GeneratedPeriod {
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  type: 'LESSON' | 'BREAK' | 'LUNCH' | 'ASSEMBLY';
  subjectId?: string;
  subjectName?: string;
  courseId?: string;
  courseName?: string;
  // Teacher fields (for SECONDARY)
  teacherId?: string;
  teacherName?: string;
  hasTeacherWarning?: boolean;
  warningMessage?: string;
}

// Extended subject type that includes teachers (for SECONDARY)
interface SubjectWithTeachers {
  id: string;
  name: string;
  code?: string;
  type: 'subject' | 'course' | 'free';
  levelStream?: string | null;
  agoraLevelStreams?: string[] | null;
  classLevelName?: string | null;
  /** Who teaches this subject in this class: the default when it is dropped on the grid. */
  assignedTeacherId?: string;
  teachers?: Array<{
    id: string;
    firstName: string;
    lastName: string;
    periodCount?: number;
    classCount?: number;
  }>;
}

// Callback for teacher selection in SECONDARY schools
interface TeacherSelectionRequest {
  slot: TimetableSlot;
  subject: { id: string; name: string; code?: string };
  teachers: Array<{
    id: string;
    firstName: string;
    lastName: string;
    periodCount?: number;
    classCount?: number;
  }>;
}

interface TimetableBuilderProps {
  schoolType: 'PRIMARY' | 'SECONDARY' | 'TERTIARY' | null;
  subjects: DraggableSubject[];
  courses: DraggableSubject[];
  timetable: TimetablePeriod[];
  classArmId: string;
  termId: string;
  schoolId?: string;
  classId?: string;
  onPeriodUpdate: (slot: TimetableSlot, subjectId?: string, courseId?: string, teacherId?: string) => Promise<void>;
  onPeriodDelete: (periodId: string) => Promise<void>;
  onAutoGenerate?: (periods: GeneratedPeriod[], analysis?: import('@/hooks/useAutoGenerateWithTeachers').GenerationAnalysis) => Promise<void>;
  isLoading?: boolean;
  readOnly?: boolean; // If true, disable drag-and-drop and editing
  // SECONDARY-specific props
  subjectsWithTeachers?: SubjectWithTeachers[]; // Subjects with teacher info for SECONDARY
  onTeacherSelectionNeeded?: (request: TeacherSelectionRequest) => void; // Callback when teacher selection is needed
  onEditPeriodTeacher?: (period: TimetablePeriod, teachers: TeacherSelectionRequest['teachers']) => void; // Edit existing period's teacher
  autoFillSubjects?: DraggableSubject[];
  autoFillSubjectsWithTeachers?: SubjectWithTeachers[];
  classStream?: 'JUNIOR' | 'SENIOR' | 'ALL' | null;
  classLevelName?: string;
  /** Lessons a week each subject should get in this class (weekly plan), by subject id. */
  lessonTargets?: Map<string, number>;
}

// Muted accent per subject, so the same subject reads the same across the week
const ACCENTS = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#65a30d', '#dc2626', '#4f46e5', '#0d9488'];
function accentFor(id: string | undefined) {
  if (!id) return 'transparent';
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return ACCENTS[h % ACCENTS.length];
}

const GAP_LABEL: Record<string, string> = { BREAK: 'Break', LUNCH: 'Lunch', ASSEMBLY: 'Assembly' };

// Draggable Subject/Course Item
function DraggableItem({ item, placed, target }: { item: DraggableSubject; placed?: number; target?: number }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };
  const met = !!target && (placed ?? 0) >= target;
  const over = !!target && (placed ?? 0) > target;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="group flex cursor-grab items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-black/[0.04] active:cursor-grabbing dark:hover:bg-white/[0.06]"
    >
      <GripVertical className="h-3.5 w-3.5 shrink-0 text-light-text-muted opacity-40 group-hover:opacity-100 dark:text-dark-text-muted" />
      {item.type !== 'free' && (
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: accentFor(item.id) }} aria-hidden />
      )}
      <p
        className={cn('min-w-0 flex-1 truncate', item.type === 'free' ? 'text-light-text-muted' : 'text-light-text-primary dark:text-dark-text-primary')}
        style={{ fontSize: 'var(--text-small)' }}
        title={item.name}
      >
        {item.name}
      </p>
      {item.streamChip && (
        <span className="shrink-0 rounded px-1 text-[10px] font-semibold text-light-text-muted bg-black/5 dark:bg-white/10">{item.streamChip}</span>
      )}
      {item.type !== 'free' && (placed || target) ? (
        <span
          className={cn(
            'shrink-0 tabular-nums',
            over ? 'text-amber-600' : met ? 'text-emerald-600' : 'text-light-text-muted',
          )}
          style={{ fontSize: 'var(--text-tiny)' }}
          title={target ? `${placed ?? 0} of ${target} lessons a week placed` : `${placed} placed`}
        >
          {met && !over ? <Check className="inline h-3 w-3" /> : null} {placed ?? 0}{target ? `/${target}` : ''}
        </span>
      ) : null}
    </div>
  );
}

// Timetable Grid Cell (Droppable)
function TimetableCell({
  slot,
  onCellClick,
  onEditTeacher,
  readOnly = false,
  showEditTeacher = false,
}: {
  slot: TimetableSlot;
  onCellClick: () => void;
  onEditTeacher?: () => void;
  readOnly?: boolean;
  showEditTeacher?: boolean; // For SECONDARY: show edit teacher option
}) {
  const { period, periodData } = slot;
  const slotId = `${slot.dayOfWeek}-${period.startTime}`;

  const { setNodeRef, isOver } = useDroppable({
    id: slotId,
    disabled: period.type !== 'LESSON' || readOnly,
  });

  if (period.type !== 'LESSON') return null;

  const hasSubject = !!(periodData?.subjectId || periodData?.courseId);
  const name = periodData?.subjectName || periodData?.courseName;

  return (
    <td ref={setNodeRef} className="p-1 align-top">
      <div
        role={readOnly ? undefined : 'button'}
        tabIndex={readOnly ? undefined : 0}
        onClick={readOnly ? undefined : onCellClick}
        onKeyDown={readOnly ? undefined : (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onCellClick(); } }}
        aria-label={readOnly ? undefined : `${slot.dayOfWeek.toLowerCase()} ${period.startTime}: ${hasSubject ? name : 'free'}. Choose a subject`}
        className={cn(
          'flex min-h-[52px] flex-col justify-center rounded-lg px-2.5 py-1.5 transition-colors',
          hasSubject ? 'bg-black/[0.03] dark:bg-white/[0.05]' : 'border border-dashed border-transparent',
          !readOnly && 'cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--agora-blue)]/50',
          !readOnly && (hasSubject ? 'hover:bg-black/[0.06] dark:hover:bg-white/[0.08]' : 'hover:border-black/15 dark:hover:border-white/20'),
          isOver && !readOnly && 'border-[var(--agora-blue)] bg-[var(--agora-blue)]/[0.06]',
        )}
        style={hasSubject ? { borderLeft: `3px solid ${accentFor(periodData?.subjectId || periodData?.courseId)}` } : undefined}
      >
        {hasSubject ? (
          <>
            <p className="truncate font-medium text-light-text-primary dark:text-dark-text-primary" style={{ fontSize: 'var(--text-small)' }} title={name}>
              {name}
            </p>
            {periodData?.subjectId?.startsWith('block:') ? (
              // An option block: each group has its own teacher (set on Subjects, Electives)
              <p className="truncate text-light-text-muted" style={{ fontSize: 'var(--text-tiny)' }} title={periodData.teacherName}>
                {periodData.teacherName || 'Option block'}
              </p>
            ) : showEditTeacher ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEditTeacher?.();
                }}
                className={cn(
                  'w-fit truncate text-left hover:underline',
                  periodData?.teacherName ? 'text-light-text-muted' : 'text-amber-700 dark:text-amber-400',
                )}
                style={{ fontSize: 'var(--text-tiny)' }}
              >
                {periodData?.teacherName || 'Choose teacher'}
              </button>
            ) : periodData?.teacherName ? (
              <p className="truncate text-light-text-muted" style={{ fontSize: 'var(--text-tiny)' }}>{periodData.teacherName}</p>
            ) : null}
            {periodData?.roomName && (
              <p className="truncate text-light-text-muted" style={{ fontSize: 'var(--text-tiny)' }}>{periodData.roomName}</p>
            )}
          </>
        ) : (
          <p className="text-center text-light-text-muted/70" style={{ fontSize: 'var(--text-tiny)' }}>
            {readOnly ? '' : 'Free'}
          </p>
        )}
      </div>
    </td>
  );
}

export function TimetableBuilder({
  schoolType,
  subjects,
  courses,
  timetable,
  classArmId,
  termId,
  schoolId,
  classId,
  onPeriodUpdate,
  onPeriodDelete,
  onAutoGenerate,
  isLoading = false,
  readOnly = false,
  // SECONDARY-specific props
  subjectsWithTeachers,
  onTeacherSelectionNeeded,
  onEditPeriodTeacher,
  autoFillSubjects,
  autoFillSubjectsWithTeachers: _autoFillSubjectsWithTeachers,
  classStream = null,
  classLevelName = '',
  lessonTargets,
}: TimetableBuilderProps) {
  const DAYS = useWorkingDays();
  const { policies } = useRuntimePolicies();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pickSlot, setPickSlot] = useState<TimetableSlot | null>(null);
  const [showOther, setShowOther] = useState(false);
  const [showAutoGenerateModal, setShowAutoGenerateModal] = useState(false);
  const [isAutoGenerating, setIsAutoGenerating] = useState(false);
  const { confirmIfNeeded, mismatchModal } = useStreamMismatchConfirm({
    classStream,
    classLevelName,
  });

  const [showProModal, setShowProModal] = useState(false);
  const { hasLoisAccess } = useToolAccess();
  const [previewCurate] = usePreviewCurateTimetableMutation();
  const autoFillPool = autoFillSubjects ?? subjects;
  const canGenerate = (schoolType === 'TERTIARY' ? courses : autoFillPool).filter((s) => s.type !== 'free').length > 0;

  const handleAutoGenerate = async () => {
    if (!onAutoGenerate) return;
    if (!hasLoisAccess) {
      setShowProModal(true);
      return;
    }
    if (!schoolId || !termId) return;

    setIsAutoGenerating(true);
    try {
      const res = await previewCurate({
        schoolId,
        data: {
          termId,
          classId: classId || classArmId || undefined,
          classArmId: classArmId || undefined,
          mode: 'FILL_EMPTY',
        },
      }).unwrap();
      await onAutoGenerate(res.data.periods, res.data.analysis);
      setShowAutoGenerateModal(false);
    } catch (error) {
      toast.error(curateErrorMessage(error));
    } finally {
      setIsAutoGenerating(false);
    }
  };

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const schedule = useMemo(
    () => getScheduleFromBellTemplates(schoolType, policies.bellScheduleTemplates),
    [schoolType, policies.bellScheduleTemplates],
  );
  const lessonPeriods = useMemo(() => getLessonPeriods(schedule), [schedule]);

  // Get items based on school type, including "Free Period"
  const draggableItems = useMemo(() => {
    const freePeriod: DraggableSubject = {
      id: 'FREE_PERIOD',
      name: 'Free Period',
      type: 'free',
    };
    
    let items: DraggableSubject[];
    if (schoolType === 'TERTIARY') {
      items = courses;
    } else {
      items = subjects;
    }
    
    return [freePeriod, ...items];
  }, [schoolType, subjects, courses]);

  // Create timetable grid - index by day and startTime
  const timetableGrid = useMemo(() => {
    // Key by `${startTime}:${type}` so LESSON and BREAK periods at the same
    // start time do not overwrite each other in the grid.
    const grid: Record<string, Record<string, TimetablePeriod>> = {};
    timetable.forEach((period) => {
      if (!grid[period.dayOfWeek]) {
        grid[period.dayOfWeek] = {};
      }
      const key = `${period.startTime}:${period.type}`;
      grid[period.dayOfWeek][key] = period;
    });
    return grid;
  }, [timetable]);

  // Get all unique time periods from timetable data (sorted by start time)
  // ONLY include periods that exist in the database - don't add from schedule template
  const allTimePeriods = useMemo(() => {
    const timeSet = new Set<string>();
    
    // Only add periods from the database (timetable)
    timetable.forEach((period) => {
      timeSet.add(`${period.startTime}-${period.endTime}`);
    });
    
    return Array.from(timeSet)
      .map((timeStr) => {
        const [startTime, endTime] = timeStr.split('-');
        return { startTime, endTime };
      })
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [timetable]);

  // Create slots for the grid - based on actual timetable periods
  const slots = useMemo(() => {
    const allSlots: TimetableSlot[] = [];
    allTimePeriods.forEach((timePeriod) => {
      DAYS.forEach((day) => {
        const periodData = timetableGrid[day]?.[`${timePeriod.startTime}:LESSON`];
        if (periodData) {
          allSlots.push({
            dayOfWeek: day,
            period: {
              startTime: timePeriod.startTime,
              endTime: timePeriod.endTime,
              type: periodData.type || 'LESSON',
            },
            periodData,
          });
        }
      });
    });
    return allSlots;
  }, [allTimePeriods, timetableGrid]);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  /** Put a subject (or a free period) into one lesson slot. Drag and click both land here. */
  const placeItem = async (draggedItem: DraggableSubject, slot: TimetableSlot) => {
    if (slot.period.type !== 'LESSON') return;
    if (draggedItem.id === 'FREE_PERIOD') {
      await onPeriodUpdate(slot, undefined, undefined);
      return;
    }

    const assignSubject = async () => {
      if (schoolType === 'TERTIARY') {
        await onPeriodUpdate(slot, undefined, draggedItem.id);
      } else if (schoolType === 'SECONDARY' && subjectsWithTeachers && onTeacherSelectionNeeded) {
        const subjectWithTeachers = subjectsWithTeachers.find(s => s.id === draggedItem.id);
        const teachers = subjectWithTeachers?.teachers || [];
        const assigned = subjectWithTeachers?.assignedTeacherId;
        if (assigned) {
          await onPeriodUpdate(slot, draggedItem.id, undefined, assigned);
        } else if (teachers.length === 1) {
          await onPeriodUpdate(slot, draggedItem.id, undefined, teachers[0].id);
        } else {
          onTeacherSelectionNeeded({
            slot,
            subject: { id: draggedItem.id, name: draggedItem.name, code: draggedItem.code },
            teachers,
          });
        }
      } else {
        await onPeriodUpdate(slot, draggedItem.id, undefined);
      }
    };

    if (schoolType === 'TERTIARY' || draggedItem.type === 'free') {
      await assignSubject();
      return;
    }
    confirmIfNeeded(draggedItem, () => {
      void assignSubject();
    });
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    if (!over) return;
    const draggedItem = draggableItems.find((item) => item.id === active.id);
    if (!draggedItem) return;
    // Drop target id is "DAY-STARTTIME"
    const [dayOfWeek, startTime] = (over.id as string).split('-');
    const slot = slots.find((s) => s.dayOfWeek === dayOfWeek && s.period.startTime === startTime);
    if (slot) await placeItem(draggedItem, slot);
  };

  const activeItem = activeId ? draggableItems.find((item) => item.id === activeId) : null;

  // How many lessons each subject already has this week
  const placedCount = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of timetable) {
      const id = p.type === 'LESSON' ? p.subjectId || p.courseId : undefined;
      if (id) map.set(id, (map.get(id) ?? 0) + 1);
    }
    return map;
  }, [timetable]);

  // Subjects this class takes first; ones from the other stream tucked away
  const mainItems = draggableItems.filter((i) => i.type !== 'free' && !i.streamChip);
  const otherItems = draggableItems.filter((i) => i.type !== 'free' && i.streamChip);
  const freeItem = draggableItems.find((i) => i.type === 'free')!;

  // Rows for the week: lesson rows plus break rows. Breaks saved as periods show as they are;
  // gaps between lessons are named from the school's bell times (Break, Lunch).
  const rows = useMemo(() => {
    type Row = { kind: 'lesson'; startTime: string; endTime: string } | { kind: 'gap'; startTime: string; endTime: string; label: string };
    const out: Row[] = [];
    let prevEnd: string | null = null;
    for (const tp of allTimePeriods) {
      if (prevEnd && prevEnd < tp.startTime) {
        const named = schedule.periods.find((p) => p.type !== 'LESSON' && p.startTime === prevEnd);
        out.push({ kind: 'gap', startTime: prevEnd, endTime: tp.startTime, label: named ? named.label || GAP_LABEL[named.type] : 'Break' });
      }
      const hasLessons = DAYS.some((day) => timetableGrid[day]?.[`${tp.startTime}:LESSON`]);
      const saved = timetable.find((p) => p.startTime === tp.startTime && p.endTime === tp.endTime && p.type !== 'LESSON');
      if (!hasLessons && saved) {
        out.push({ kind: 'gap', startTime: tp.startTime, endTime: tp.endTime, label: GAP_LABEL[saved.type] || 'Break' });
      } else {
        out.push({ kind: 'lesson', startTime: tp.startTime, endTime: tp.endTime });
      }
      if (!prevEnd || tp.endTime > prevEnd) prevEnd = tp.endTime;
    }
    return out;
  }, [allTimePeriods, schedule, DAYS, timetableGrid, timetable]);

  const grid = (
    // No left padding here: the Time column pins flush to the edge, so lessons scrolling left
    // slide under it instead of showing in a strip beside it
    <div className="overflow-x-auto rounded-2xl border border-black/[0.06] bg-white py-3 pr-3 dark:border-white/10 dark:bg-dark-surface">
      <table className="w-full border-separate border-spacing-0" style={{ fontSize: 'var(--text-small)' }}>
        <thead>
          <tr>
            <th className="sticky left-0 w-[4.5rem] min-w-[4.5rem] border-r border-black/[0.06] bg-white pl-3 pr-2 dark:border-white/10 dark:bg-dark-surface z-20 pb-2 text-left font-medium text-light-text-muted" style={{ fontSize: 'var(--text-tiny)' }}>
              Time
            </th>
            {DAYS.map((day) => (
              <th key={day} className="min-w-[120px] pb-2 text-left pl-3 font-semibold text-light-text-secondary dark:text-dark-text-secondary">
                {DAY_LABELS[day]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) =>
            row.kind === 'gap' ? (
              <tr key={`gap-${row.startTime}`}>
                <td className="sticky left-0 w-[4.5rem] min-w-[4.5rem] border-r border-black/[0.06] bg-white pl-3 pr-2 dark:border-white/10 dark:bg-dark-surface z-10 py-1 align-middle text-light-text-muted tabular-nums" style={{ fontSize: 'var(--text-tiny)' }}>
                  {row.startTime}
                </td>
                <td colSpan={DAYS.length} className="px-1 py-1">
                  <div className="flex items-center gap-3 text-light-text-muted" style={{ fontSize: 'var(--text-tiny)' }}>
                    <span className="h-px flex-1 bg-black/[0.08] dark:bg-white/10" />
                    <span className="uppercase tracking-wider">{row.label} · {row.startTime}–{row.endTime}</span>
                    <span className="h-px flex-1 bg-black/[0.08] dark:bg-white/10" />
                  </div>
                </td>
              </tr>
            ) : (
              <tr key={row.startTime}>
                <td className="sticky left-0 w-[4.5rem] min-w-[4.5rem] border-r border-black/[0.06] bg-white pl-3 pr-2 dark:border-white/10 dark:bg-dark-surface z-10 py-1 align-top tabular-nums">
                  <p className="pt-1.5 font-medium text-light-text-primary dark:text-dark-text-primary">{row.startTime}</p>
                  <p className="text-light-text-muted" style={{ fontSize: 'var(--text-tiny)' }}>{row.endTime}</p>
                </td>
                {DAYS.map((day) => {
                  const periodData = timetableGrid[day]?.[`${row.startTime}:LESSON`];
                  const slot: TimetableSlot = {
                    dayOfWeek: day,
                    period: { startTime: row.startTime, endTime: row.endTime, type: periodData?.type || 'LESSON' },
                    periodData,
                  };
                  const subjectTeachers = periodData?.subjectId && subjectsWithTeachers
                    ? subjectsWithTeachers.find((x) => x.id === periodData.subjectId)?.teachers || []
                    : [];
                  return (
                    <TimetableCell
                      key={`${day}-${row.startTime}`}
                      slot={slot}
                      onCellClick={() => periodData && setPickSlot(slot)}
                      onEditTeacher={
                        schoolType === 'SECONDARY' && periodData && onEditPeriodTeacher
                          ? () => onEditPeriodTeacher(periodData, subjectTeachers)
                          : undefined
                      }
                      readOnly={readOnly || !periodData}
                      showEditTeacher={schoolType === 'SECONDARY' && !readOnly}
                    />
                  );
                })}
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );

  if (readOnly) {
    return isLoading ? (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-light-text-muted" />
      </div>
    ) : (
      grid
    );
  }

  const pickTitle = pickSlot
    ? `${DAY_LABELS[pickSlot.dayOfWeek]} ${pickSlot.period.startTime}–${pickSlot.period.endTime}`
    : '';
  const currentId = pickSlot?.periodData?.subjectId || pickSlot?.periodData?.courseId;

  // Editable mode with drag-and-drop
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
        {/* Subjects to place */}
        <aside className="md:sticky md:top-0 md:self-start">
          <div className="mb-2 flex items-baseline justify-between">
            <p className="font-semibold text-light-text-primary dark:text-dark-text-primary" style={{ fontSize: 'var(--text-body)' }}>
              {schoolType === 'TERTIARY' ? 'Courses' : 'Subjects'}
            </p>
            {lessonTargets && lessonTargets.size > 0 && (
              <span className="text-light-text-muted" style={{ fontSize: 'var(--text-tiny)' }}>placed / planned</span>
            )}
          </div>
          <p className="mb-3 text-light-text-muted" style={{ fontSize: 'var(--text-tiny)' }}>
            Drag onto the week, or click a lesson to choose.
          </p>
          {onAutoGenerate && canGenerate && (
            <AutoGenerateButton
              variant="primary"
              onClick={() => (hasLoisAccess ? setShowAutoGenerateModal(true) : setShowProModal(true))}
              isLoading={isAutoGenerating}
              disabled={isLoading}
              label="Fill empty lessons"
              loadingLabel="Filling…"
              trailing={hasLoisAccess ? null : <ProChip className="ml-2" />}
              className="mb-3 w-full"
            />
          )}

          <SortableContext items={draggableItems.map((item) => item.id)} strategy={verticalListSortingStrategy}>
            <div className="max-h-[60vh] space-y-0.5 overflow-y-auto pr-1">
              {mainItems.length === 0 && (
                <div className="mb-3 rounded-lg bg-black/[0.03] p-3">
                  <p className="mb-2 flex items-start gap-2 text-light-text-secondary" style={{ fontSize: 'var(--text-small)' }}>
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-light-text-muted" />
                    No {schoolType === 'TERTIARY' ? 'courses' : 'subjects'} yet.
                  </p>
                  <Link href={schoolType === 'TERTIARY' ? '/dashboard/school/courses' : '/dashboard/school/subjects'}>
                    <Button variant="ghost" size="sm" className="w-full">
                      <Plus className="mr-2 h-4 w-4" />
                      Add {schoolType === 'TERTIARY' ? 'courses' : 'subjects'}
                    </Button>
                  </Link>
                </div>
              )}
              {mainItems.map((item) => (
                <DraggableItem key={item.id} item={item} placed={placedCount.get(item.id)} target={lessonTargets?.get(item.id)} />
              ))}
              <div className="my-1.5 h-px bg-black/[0.06] dark:bg-white/10" />
              <DraggableItem item={freeItem} />
              {otherItems.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowOther((v) => !v)}
                    className="mt-2 flex w-full items-center gap-1 px-2 py-1 text-left text-light-text-muted hover:text-light-text-primary"
                    style={{ fontSize: 'var(--text-tiny)' }}
                    aria-expanded={showOther}
                  >
                    <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', !showOther && '-rotate-90')} />
                    Other subjects ({otherItems.length}) · not usually taken by this class
                  </button>
                  {showOther && otherItems.map((item) => (
                    <DraggableItem key={item.id} item={item} placed={placedCount.get(item.id)} />
                  ))}
                </>
              )}
            </div>
          </SortableContext>
        </aside>

        {/* The week */}
        <div className="relative min-w-0">
          {isLoading && (
            <p className="absolute right-3 top-3 z-30 flex items-center gap-1.5 rounded-full bg-white/90 px-2 py-0.5 text-light-text-muted dark:bg-dark-surface/90" style={{ fontSize: 'var(--text-tiny)' }}>
              <Loader2 className="h-3 w-3 animate-spin" /> Saving…
            </p>
          )}
          {grid}
        </div>
      </div>

      <Modal isOpen={!!pickSlot} onClose={() => setPickSlot(null)} size="sm" title={pickTitle} contentClassName="p-2">
        <div className="max-h-[60vh] overflow-y-auto">
          {[...mainItems, freeItem].map((item) => {
            const target = lessonTargets?.get(item.id);
            const placed = placedCount.get(item.id) ?? 0;
            const current = item.type === 'free' ? !currentId : item.id === currentId;
            return (
              <button
                key={item.id}
                type="button"
                disabled={current}
                onClick={() => {
                  const slot = pickSlot;
                  setPickSlot(null);
                  if (slot) void placeItem(item, slot);
                }}
                className={cn(
                  'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left transition-colors hover:bg-black/[0.04] disabled:cursor-default dark:hover:bg-white/[0.06]',
                  current && 'bg-[var(--agora-blue)]/[0.06]',
                )}
                style={{ fontSize: 'var(--text-small)' }}
              >
                {item.type !== 'free' ? (
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: accentFor(item.id) }} />
                ) : (
                  <span className="h-2 w-2 shrink-0 rounded-full border border-black/20" />
                )}
                <span className="min-w-0 flex-1 truncate">{item.type === 'free' ? 'Free period' : item.name}</span>
                {current ? (
                  <Check className="h-4 w-4 text-[var(--agora-blue)]" />
                ) : item.type !== 'free' && target ? (
                  <span className={cn('tabular-nums', placed >= target ? 'text-emerald-600' : 'text-light-text-muted')} style={{ fontSize: 'var(--text-tiny)' }}>
                    {placed}/{target}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </Modal>

      <DragOverlay>
        {activeItem ? (
          <div className="p-3 bg-white dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-lg shadow-lg">
            <p className="font-medium text-light-text-primary dark:text-dark-text-primary" style={{ fontSize: 'var(--text-body)' }}>
              {activeItem.name}
            </p>
          </div>
        ) : null}
      </DragOverlay>

      {/* Auto-Generate Confirmation Modal */}
      {showAutoGenerateModal && (
        <BodyPortal>
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[10050]">
          <FadeInUp from={{ opacity: 0, scale: 0.95 }} to={{ opacity: 1, scale: 1 }} duration={0.25} className="bg-white dark:bg-dark-surface rounded-lg p-6 max-w-md w-full mx-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-full">
                <LoisOrb size="sm" />
              </div>
              <h3 className="font-semibold text-light-text-primary dark:text-dark-text-primary" style={{ fontSize: 'var(--text-section-title)' }}>
                Auto-Fill Timetable
              </h3>
            </div>

            <div className="space-y-3 mb-6">
              <p className="text-light-text-secondary dark:text-dark-text-secondary" style={{ fontSize: 'var(--text-body)' }}>
                This will automatically fill empty slots with:
              </p>
              <ul className="text-light-text-secondary dark:text-dark-text-secondary space-y-1 ml-4" style={{ fontSize: 'var(--text-body)' }}>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
                  Random {schoolType === 'TERTIARY' ? 'courses' : 'subjects'} (core subjects appear more often)
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span>
                  Assembly, Break & Lunch periods
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-gray-400 rounded-full"></span>
                  1-2 Free periods per day
                </li>
              </ul>
              <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3 mt-3">
                <p className="text-amber-800 dark:text-amber-300" style={{ fontSize: 'var(--text-body)' }}>
                  <strong>Note:</strong> Existing assignments won&apos;t be changed. Only empty slots will be filled.
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <Button
                variant="primary"
                onClick={handleAutoGenerate}
                disabled={isAutoGenerating}
                className="flex-1"
              >
                {isAutoGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <LoisOrb size="xs" className="mr-2" />
                    Generate
                  </>
                )}
              </Button>
              <Button
                variant="ghost"
                onClick={() => setShowAutoGenerateModal(false)}
                disabled={isAutoGenerating}
              >
                Cancel
              </Button>
            </div>
          </FadeInUp>
        </div>
        </BodyPortal>
      )}
      {mismatchModal}
      <LoisAutoFillUpgradeModal isOpen={showProModal} onClose={() => setShowProModal(false)} />
    </DndContext>
  );
}


/** Read-only week for a class: the same grid as the timetable editor, without editing. */
export function TimetableWeekView({
  timetable,
  schoolType,
  isLoading,
}: {
  timetable: TimetablePeriod[];
  schoolType: 'PRIMARY' | 'SECONDARY' | 'TERTIARY' | null;
  isLoading?: boolean;
}) {
  return (
    <TimetableBuilder
      readOnly
      schoolType={schoolType}
      subjects={[]}
      courses={[]}
      timetable={timetable}
      classArmId=""
      termId=""
      isLoading={isLoading}
      onPeriodUpdate={async () => {}}
      onPeriodDelete={async () => {}}
    />
  );
}
