'use client';

import { HelpVideoButton } from '@/components/ui/HelpVideoButton';
import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FadeInUp } from '@/components/ui/FadeInUp';
import {
  Clock,
  Plus,
  Loader2,
  AlertCircle,
  BookOpen,
  Calendar,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  AlertTriangle,
  GraduationCap,
  Info,
  Settings,
} from 'lucide-react';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import { EmptyStateIcon } from '@/components/ui/EmptyStateIcon';
import { LoisFocus } from '@/components/ai/LoisFocus';
import {
  useGetMySchoolQuery,
  useGetActiveSessionQuery,
  useGetSessionsQuery,
  useGetClassesQuery,
  useGetTimetableForClassQuery,
  useGetTimetablesForSchoolTypeQuery,
  useCreateTimetablePeriodMutation,
  useUpdateTimetablePeriodMutation,
  useDeleteTimetablePeriodMutation,
  useDeleteTimetableForClassMutation,
  useGetSubjectsQuery,
  useGetCoursesQuery,
  useGetRoomsQuery,
  useGetStaffListQuery,
  useCreateMasterScheduleMutation,
  useReplaceTimetableMutation,
  useApplyCurateTimetableMutation,
  useApplyCurateAllMutation,
  useCopyTermTimetablesMutation,
  useGetTeachingBoardQuery,
  schoolAdminApi,
  useGetSubjectPlanQuery,
  type TimetablePeriod,
  type Class,
  type DayOfWeek,
  type PeriodType,
  type TeacherWithWorkload,
  useGetSubjectTracksQuery,
} from '@/lib/store/api/schoolAdminApi';
import { useSchoolType } from '@/hooks/useSchoolType';
import { TimetableBuilder, type TimetableSlot } from '@/components/timetable/TimetableBuilder';
import { EditableTimetableTable } from '@/components/timetable/EditableTimetableTable';
import { TeacherSelectionPopup } from '@/components/timetable/TeacherSelectionPopup';
import { TimetablePreviewModal } from '@/components/timetable/TimetablePreviewModal';
import { runsOnDay, getScheduleFromBellTemplates } from '@/lib/utils/nigerianSchoolSchedule';
import { ConfirmModal, Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import type { GeneratedPeriodWithTeacher, GenerationAnalysis } from '@/hooks/useAutoGenerateWithTeachers';
import { curateErrorMessage } from '@/components/timetable/LoisAutoFillUpgradeModal';
import { useRuntimePolicies, useWorkingDays } from '@/hooks/useRuntimePolicies';
import toast from 'react-hot-toast';
import { useRouter, useSearchParams } from 'next/navigation';
import { useDispatch } from 'react-redux';
import type { AppDispatch } from '@/lib/store/store';
import Link from 'next/link';
import { ExamTimetablesTab } from '@/components/timetable/ExamTimetablesTab';
import { buildTermOptions } from '@/lib/academic/buildTermOptions';
import { SectionTabs, TabPanel } from '@/components/ui/SectionTabs';
import { TimetableClassList } from '@/components/timetable/TimetableClassList';
import { TimetablePrintMenu } from '@/components/timetable/TimetablePrintMenu';
import { TermPicker } from '@/components/ui/TermPicker';
import { SchoolDayEditor } from '@/components/timetable/SchoolDayEditor';
import { CopyFromTermCard, FillAllModal, type FillAllMode } from '@/components/timetable/TimetableBulkActions';
import { ProChip } from '@/components/timetable/ProChip';
import { LoisAutoFillUpgradeModal } from '@/components/timetable/LoisAutoFillUpgradeModal';
import { useToolAccess } from '@/hooks/useToolAccess';
import { ViewToggle, usePersistedView } from '@/components/ui/ViewToggle';
import { useCurrentAdminPermissions } from '@/hooks/usePermissions';
import { classStreamFromClass } from '@/hooks/useStreamMismatchConfirm';
import { streamChipLabel, subjectOfferedInStream, subjectStreamFromSchoolSubject } from '@/lib/utils/subject-level-stream';

// Types for teacher selection state
interface TeacherSelectionState {
  slot: TimetableSlot;
  subject: { id: string; name: string; code?: string };
  teachers: TeacherWithWorkload[];
}

/** How a block sits in the week while editing (Lois uses the same id) */
const BLOCK_ID_PREFIX = 'block:';

export default function TimetablesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get('tab') === 'exam' ? 'exam' : 'class';

  const timetableTabHref = (tab: 'class' | 'exam') => {
    const params = new URLSearchParams(searchParams.toString());
    if (tab === 'class') {
      params.delete('tab');
    } else {
      params.set('tab', tab);
    }
    const qs = params.toString();
    return `/dashboard/school/timetables${qs ? `?${qs}` : ''}`;
  };

  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedTermId, setSelectedTermId] = useState<string>('');
  const [classView, setClassView] = usePersistedView('timetables', 'list');
  const [startingClassId, setStartingClassId] = useState<string | null>(null);
  const [startPrompt, setStartPrompt] = useState<{ id: string; name: string } | null>(null);
  const [highlightClassId, setHighlightClassId] = useState<string | null>(null);
  const { hasPermission } = useCurrentAdminPermissions();
  const canWrite = hasPermission(PermissionResource.TIMETABLES, PermissionType.WRITE);
  // The school day lives in settings, so changing it needs settings access too
  const canEditDay = canWrite && hasPermission(PermissionResource.SETTINGS, PermissionType.WRITE);
  const { hasLoisAccess } = useToolAccess();
  const [showSchoolDay, setShowSchoolDay] = useState(false);
  const [showFillAll, setShowFillAll] = useState(false);
  const [showLoisUpgrade, setShowLoisUpgrade] = useState(false);
  const [applyCurateAll, { isLoading: isFillingAll }] = useApplyCurateAllMutation();
  const [copyTermTimetables, { isLoading: isCopyingTerm }] = useCopyTermTimetablesMutation();
  const [dismissedCopy, setDismissedCopy] = useState<Record<string, true>>({});

  const { data: schoolResponse, isLoading: isLoadingSchool } = useGetMySchoolQuery();
  const schoolId = schoolResponse?.data?.id;
  const { currentType } = useSchoolType();
  const { policies } = useRuntimePolicies();
  const workingDays = useWorkingDays();

  const { data: activeSessionResponse, isLoading: isLoadingActiveSession } = useGetActiveSessionQuery(
    { schoolId: schoolId!, schoolType: currentType || undefined },
    { skip: !schoolId }
  );

  const activeTermId = activeSessionResponse?.data?.term?.id;
  const termId = selectedTermId || activeTermId || '';


  const { data: sessionsResponse } = useGetSessionsQuery(
    { schoolId: schoolId!, schoolType: currentType || undefined },
    { skip: !schoolId }
  );

  // Get classes filtered by school type (same as courses page)
  const { data: classesResponse, isLoading: isLoadingClasses, isFetching: isFetchingClasses } = useGetClassesQuery(
    { schoolId: schoolId!, type: currentType || undefined },
    { skip: !schoolId }
  );

  // Get all timetables for current school type
  const { data: timetablesResponse, refetch: refetchTimetables, isLoading: isLoadingTimetables } = useGetTimetablesForSchoolTypeQuery(
    {
      schoolId: schoolId!,
      schoolType: currentType || undefined,
      termId: termId || undefined,
    },
    { skip: !schoolId || !termId }
  );

  // Get timetable for selected class
  const { data: timetableResponse, refetch: refetchTimetable, isLoading: isLoadingTimetable } = useGetTimetableForClassQuery(
    {
      schoolId: schoolId!,
      classId: selectedClassId,
      termId,
    },
    { skip: !schoolId || !selectedClassId || !termId }
  );

  // For SECONDARY, include termId to get teacher workload data
  const { data: subjectsResponse, refetch: refetchSubjects } = useGetSubjectsQuery(
    {
      schoolId: schoolId!,
      schoolType: currentType || undefined,
      termId: currentType === 'SECONDARY' ? termId : undefined,
    },
    { skip: !schoolId || (currentType === 'SECONDARY' && !termId) }
  );

  const { data: coursesResponse } = useGetCoursesQuery(
    { schoolId: schoolId!, schoolType: currentType || undefined },
    { skip: !schoolId || currentType !== 'TERTIARY' }
  );

  const { data: roomsResponse } = useGetRoomsQuery(
    { schoolId: schoolId! },
    { skip: !schoolId }
  );

  const { data: staffResponse } = useGetStaffListQuery(
    { role: 'teacher', limit: 100 },
    { skip: !schoolId }
  );

  const dispatch = useDispatch<AppDispatch>();
  const [createPeriod, { isLoading: isCreating }] = useCreateTimetablePeriodMutation();
  const [updatePeriod, { isLoading: isUpdating }] = useUpdateTimetablePeriodMutation();
  const [deletePeriod, { isLoading: isDeleting }] = useDeleteTimetablePeriodMutation();
  const [deleteTimetable, { isLoading: isDeletingTimetable }] = useDeleteTimetableForClassMutation();
  const [createMasterSchedule, { isLoading: isCreatingMaster }] = useCreateMasterScheduleMutation();
  const [replaceTimetable, { isLoading: isReplacing }] = useReplaceTimetableMutation();
  const [applyCurate] = useApplyCurateTimetableMutation();

  const [deleteConfirmModal, setDeleteConfirmModal] = useState<{ classId: string; className: string; termId: string } | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);

  // SECONDARY-specific state for teacher assignment
  const [teacherSelectionState, setTeacherSelectionState] = useState<TeacherSelectionState | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewPeriods, setPreviewPeriods] = useState<GeneratedPeriodWithTeacher[]>([]);
  const [previewAnalysis, setPreviewAnalysis] = useState<GenerationAnalysis | null>(null);
  const [isApplyingPreview, setIsApplyingPreview] = useState(false);

  const classes = useMemo(() => classesResponse?.data || [], [classesResponse]);
  const subjects = useMemo(() => subjectsResponse?.data || [], [subjectsResponse]);
  const courses = coursesResponse?.data || [];
  const rooms = roomsResponse?.data || [];
  const teachers = staffResponse?.data?.items || [];
  const timetable = useMemo(() => timetableResponse?.data || [], [timetableResponse]);
  const timetablesByClass = useMemo(() => timetablesResponse?.data || {}, [timetablesResponse]);
  const selectedClass = classes.find((c) => c.id === selectedClassId);
  const classStream = classStreamFromClass(selectedClass);
  const classLevelName = selectedClass?.classLevel || selectedClass?.name || '';
  // Who teaches what in this class (Subjects, Who teaches). Auto-fill gives each assigned
  // subject to its teacher instead of picking the least loaded.
  const { data: boardResponse } = useGetTeachingBoardQuery(
    { schoolId: schoolId || '', schoolType: 'SECONDARY' },
    { skip: !schoolId || currentType !== 'SECONDARY' },
  );
  const assignedBySubject = useMemo(() => {
    const map = new Map<string, TeacherWithWorkload>();
    const board = boardResponse?.data;
    const armId = selectedClass?.classArmId || selectedClassId;
    if (!board || !armId) return map;
    for (const a of board.assignments) {
      if (a.classArmId !== armId) continue;
      const t = board.teachers.find((x) => x.id === a.teacherId);
      if (!t) continue;
      const [firstName, ...rest] = t.name.split(' ');
      map.set(a.subjectId, { id: t.id, firstName, lastName: rest.join(' ') });
    }
    return map;
  }, [boardResponse, selectedClass?.classArmId, selectedClassId]);
  // Each teacher's weekly limit, from Subjects ▸ Who teaches
  const teacherCaps = useMemo(() => {
    const out: Record<string, number> = {};
    for (const t of boardResponse?.data?.teachers ?? []) out[t.id] = t.cap;
    return out;
  }, [boardResponse]);
  const assignedTeacherIds = useMemo(
    () => new Map([...assignedBySubject].map(([subjectId, t]) => [subjectId, t.id])),
    [assignedBySubject],
  );
  const teachersFor = (s: { id: string; teachers?: TeacherWithWorkload[] }) => {
    const assigned = assignedBySubject.get(s.id);
    if (!assigned) return s.teachers;
    return [s.teachers?.find((t) => t.id === assigned.id) ?? assigned];
  };

  // Weekly plan (Subjects, Weekly plan): how many lessons each subject gets at each level.
  const { data: planResponse } = useGetSubjectPlanQuery(
    { schoolId: schoolId || '', schoolType: currentType === 'PRIMARY' ? 'PRIMARY' : 'SECONDARY' },
    { skip: !schoolId || (currentType !== 'PRIMARY' && currentType !== 'SECONDARY') },
  );
  const weeklyTargetByLevel = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of planResponse?.data?.entries ?? []) {
      map.set(e.classLevelId, (map.get(e.classLevelId) ?? 0) + e.periods);
    }
    return map;
  }, [planResponse]);
  // SS arms on a track (Science, Arts...) only offer that track's electives
  const { data: tracksResponse } = useGetSubjectTracksQuery(
    { schoolId: schoolId || '' },
    { skip: !schoolId || currentType !== 'SECONDARY' },
  );
  const trackFilter = useMemo(() => {
    const t = tracksResponse?.data;
    if (!t || !selectedClassId) return null;
    const arm = t.levels.flatMap((l) => l.arms).find((a) => a.id === selectedClassId);
    const track = arm?.trackId ? t.tracks.find((x) => x.id === arm.trackId) : null;
    if (!track) return null;
    return { name: track.name, electives: new Set(t.electives.map((e) => e.id)), mine: new Set(track.subjectIds) };
  }, [tracksResponse, selectedClassId]);

  // Option blocks of the selected arm's level: they sit in the week as `block:<id>` lessons
  const levelBlocks = useMemo(() => {
    const t = tracksResponse?.data;
    if (!t || !selectedClassId) return [];
    return t.levels.find((l) => l.arms.some((a) => a.id === selectedClassId))?.blocks ?? [];
  }, [tracksResponse, selectedClassId]);
  const blockedSubject = useMemo(() => {
    const m = new Map<string, string>();
    for (const b of levelBlocks) for (const o of b.options) m.set(o.subjectId, b.name);
    return m;
  }, [levelBlocks]);
  const timetableView = useMemo(
    () =>
      timetable.map((p) =>
        p.optionBlockId
          ? {
              ...p,
              subjectId: `${BLOCK_ID_PREFIX}${p.optionBlockId}`,
              teacherName: (p.blockOptions ?? []).map((o) => o.subjectName).join(' · ') || undefined,
            }
          : p,
      ),
    [timetable],
  );

  const lessonTargets = useMemo(() => {
    const map = new Map<string, number>();
    const levelId = selectedClass?.classLevelId;
    if (!levelId) return map;
    for (const e of planResponse?.data?.entries ?? []) {
      if (e.classLevelId === levelId && e.periods > 0) map.set(e.subjectId, e.periods);
    }
    for (const b of levelBlocks) {
      map.set(`${BLOCK_ID_PREFIX}${b.id}`, b.periods);
      for (const o of b.options) map.delete(o.subjectId);
    }
    return map;
  }, [planResponse, selectedClass?.classLevelId, levelBlocks]);

  const offeredSubjects = useMemo(() => {
    if (currentType !== 'SECONDARY') return subjects;
    return subjects.filter(
      (s) =>
        (!classStream || subjectOfferedInStream(subjectStreamFromSchoolSubject(s), classStream)) &&
        (!trackFilter || !trackFilter.electives.has(s.id) || trackFilter.mine.has(s.id)),
    );
  }, [subjects, currentType, classStream, trackFilter]);

  const allTerms = useMemo(() => {
    return buildTermOptions(sessionsResponse?.data, {
      schoolType: currentType || null,
    });
  }, [sessionsResponse, currentType]);

  // Reset selected class when school type changes
  useEffect(() => {
    setSelectedClassId('');
    setIsEditMode(false);
  }, [currentType]);

  const paramsProcessed = useRef(false);

  useEffect(() => {
    if (paramsProcessed.current || isLoadingTimetables) return;
    
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const classIdParam = searchParams.get('class') || searchParams.get('classId');
      const actionParam = searchParams.get('action');
      if (classIdParam) {
        if (classes.length === 0) return;
        paramsProcessed.current = true;
        
        const cls = classes.find(c => c.id === classIdParam);
        if (cls) {
          const classTimetable = timetablesByClass[classIdParam] || [];
          if (classTimetable.length > 0) {
            setSelectedClassId(classIdParam);
          } else {
            setHighlightClassId(classIdParam);
            setStartPrompt({ id: cls.id, name: cls.name });
          }
        }
      } else if (actionParam === 'add') {
        // Every class is listed with its own Start button; nothing else to open.
        paramsProcessed.current = true;
      } else if (actionParam === 'school-day') {
        paramsProcessed.current = true;
        setShowSchoolDay(true);
      }
    }
  }, [classes, timetablesByClass, isLoadingTimetables]);

  /** Lay out an empty week for a class from the school's bell times, then open it. */
  const startTimetable = async (classId: string) => {
    if (!schoolId || !termId) {
      toast.error('Start a term first, then come back to build timetables.');
      return;
    }
    const schedule = getScheduleFromBellTemplates(currentType, policies.bellScheduleTemplates);
    const DAYS = workingDays.length ? workingDays : (['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'] as DayOfWeek[]);
    const periods = schedule.periods
      .filter((p) => p.type === 'LESSON')
      .flatMap((period) =>
        DAYS.filter((day) => runsOnDay(period, day)).map((day) => ({
          dayOfWeek: day,
          startTime: period.startTime,
          endTime: period.endTime,
          type: 'LESSON' as PeriodType,
        }))
      );
    // Arm-based classes (primary/secondary) are saved by arm; older plain classes by class.
    const cls = classes.find((c) => c.id === classId);
    setStartingClassId(classId);
    try {
      await createMasterSchedule({
        schoolId,
        data: {
          termId,
          ...(cls?.classArmId ? { classArmId: classId } : { classId }),
          periods,
        },
      }).unwrap();
      await refetchTimetables();
      setStartPrompt(null);
      setSelectedClassId(classId);
    } catch (error: any) {
      toast.error(error?.data?.message || 'Could not start this timetable');
    } finally {
      setStartingClassId(null);
    }
  };

  const handlePeriodUpdate = async (
    slot: { dayOfWeek: DayOfWeek; period: { startTime: string; endTime: string; type: string }; periodData?: TimetablePeriod },
    subjectId?: string,
    courseId?: string,
    teacherId?: string  // NEW: Teacher ID for SECONDARY schools
  ) => {
    if (!schoolId || !selectedClassId || !termId) return;
    // An option block placed as a lesson (`block:<id>`): no subject or teacher of its own
    const blockId = subjectId?.startsWith(BLOCK_ID_PREFIX) ? subjectId.slice(BLOCK_ID_PREFIX.length) : null;

    try {
      if (slot.periodData && blockId) {
        await updatePeriod({ schoolId, periodId: slot.periodData.id, data: { optionBlockId: blockId } }).unwrap();
        return;
      }
      if (!slot.periodData && blockId) {
        await createPeriod({
          schoolId,
          data: {
            dayOfWeek: slot.dayOfWeek,
            startTime: slot.period.startTime,
            endTime: slot.period.endTime,
            type: 'LESSON' as PeriodType,
            optionBlockId: blockId,
            ...(selectedClass?.classArmId ? { classArmId: selectedClassId } : { classId: selectedClassId }),
            termId,
          },
        }).unwrap();
        await refetchTimetable();
        refetchTimetables();
        return;
      }
      if (slot.periodData) {
        // For Free Period, explicitly pass null to clear the subject/course
        // undefined means "don't change", null means "clear it"
        const isFreeperiod = subjectId === undefined && courseId === undefined;

        // Show the change straight away; the server confirms in the background.
        const periodId = slot.periodData.id;
        const subjectRow = subjectId ? subjects.find((x) => x.id === subjectId) : undefined;
        const teacherRow = teacherId
          ? subjectRow?.teachers?.find((t) => t.id === teacherId) ?? teachers.find((t) => t.id === teacherId)
          : undefined;
        const patch = dispatch(
          schoolAdminApi.util.updateQueryData('getTimetableForClass', { schoolId, classId: selectedClassId, termId }, (draft) => {
            const p = draft.data?.find((x) => x.id === periodId);
            if (!p) return;
            if (currentType === 'TERTIARY') {
              p.courseId = isFreeperiod ? undefined : courseId;
              p.courseName = isFreeperiod ? undefined : courses.find((c) => c.id === courseId)?.name;
            } else {
              p.subjectId = isFreeperiod ? undefined : subjectId;
              p.subjectName = isFreeperiod ? undefined : subjectRow?.name;
            }
            if (currentType === 'SECONDARY') {
              p.teacherId = isFreeperiod ? undefined : teacherId;
              p.teacherName = teacherRow ? `${teacherRow.firstName} ${teacherRow.lastName}`.trim() : undefined;
            }
          }),
        );

        await updatePeriod({
          schoolId,
          periodId: slot.periodData.id,
          data: {
            subjectId: currentType !== 'TERTIARY'
              ? (isFreeperiod ? null : subjectId)
              : undefined,
            courseId: currentType === 'TERTIARY'
              ? (isFreeperiod ? null : courseId)
              : undefined,
            // For SECONDARY, use the provided teacherId; otherwise keep existing
            teacherId: currentType === 'SECONDARY'
              ? (teacherId || undefined)
              : (slot.periodData.teacherId || undefined),
            roomId: slot.periodData.roomId || undefined,
            startTime: slot.periodData.startTime,
            endTime: slot.periodData.endTime,
          },
        }).unwrap().catch((e) => {
          patch.undo();
          throw e;
        });
        if (
          policies.timetable.roomCapacityWarningEnabled &&
          slot.periodData.roomId
        ) {
          const room = rooms.find((r) => r.id === slot.periodData?.roomId);
          const cls = classes.find((c) => c.id === selectedClassId);
          if (room?.capacity && cls && cls.studentsCount > room.capacity) {
            toast(`Room ${room.name} holds ${room.capacity} but this class has ${cls.studentsCount} students.`, {
              icon: '⚠️',
            });
          }
        }
        // The update refreshes timetables by itself (cache tags); no extra reload or toast needed.
        return;
      } else {
        // Check if the selected class has a classArmId (ClassArm-based class)
        const hasClassArmId = selectedClass?.classArmId;

        await createPeriod({
          schoolId,
          data: {
            dayOfWeek: slot.dayOfWeek,
            startTime: slot.period.startTime,
            endTime: slot.period.endTime,
            type: slot.period.type as PeriodType,
            subjectId: currentType !== 'TERTIARY' ? subjectId : undefined,
            courseId: currentType === 'TERTIARY' ? courseId : undefined,
            // Include teacherId for SECONDARY schools
            teacherId: currentType === 'SECONDARY' ? teacherId : undefined,
            // Use classArmId if the class has one, otherwise use classId
            ...(hasClassArmId
              ? { classArmId: selectedClassId }
              : { classId: selectedClassId }
            ),
            termId,
          },
        }).unwrap();
        toast.success('Period created successfully');
      }
      // Refetch to update the UI with new times
      await refetchTimetable();
      refetchTimetables();
    } catch (error: any) {
      if (error?.status === 409) {
        toast.error(error?.data?.message || 'Conflict detected: Teacher or room already booked');
      } else {
        toast.error(error?.data?.message || 'Failed to save period');
      }
    }
  };

  const handlePeriodDelete = async (periodId: string) => {
    if (!schoolId) return;
    try {
      await deletePeriod({ schoolId, periodId }).unwrap();
      toast.success('Period deleted successfully');
      refetchTimetable();
    } catch (error: any) {
      toast.error(error?.data?.message || 'Failed to delete period');
    }
  };

  const handleAutoGenerate = async (generatedPeriods: GeneratedPeriodWithTeacher[], analysis?: GenerationAnalysis) => {
    if (!schoolId || !selectedClassId || !termId) return;
    try {
      const res = await applyCurate({
        schoolId,
        data: {
          termId,
          classId: selectedClassId,
          mode: 'FILL_EMPTY',
          periods: generatedPeriods.map((p) => ({
            dayOfWeek: p.dayOfWeek,
            startTime: p.startTime,
            endTime: p.endTime,
            type: p.type as PeriodType,
            subjectId: currentType !== 'TERTIARY' ? p.subjectId : undefined,
            courseId: currentType === 'TERTIARY' ? p.courseId : undefined,
            teacherId: p.teacherId,
          })),
        },
      }).unwrap();
      toast.success(`Timetable applied: ${res.data.replaced} periods saved.`);
      await refetchTimetable();
      refetchTimetables();
    } catch (error: unknown) {
      toast.error(curateErrorMessage(error));
    }
  };

  // ============================================
  // SECONDARY-SPECIFIC HANDLERS
  // ============================================

  /**
   * Handle teacher selection request from TimetableBuilder
   * Shows the teacher selection popup
   */
  const handleTeacherSelectionNeeded = useCallback((request: TeacherSelectionState) => {
    if (request.teachers.length === 0) {
      // Nobody teaches it yet: place the lesson anyway, the cell asks for a teacher later.
      void handlePeriodUpdate(request.slot, request.subject.id, undefined, undefined);
      return;
    }
    setTeacherSelectionState(request);
  }, [handlePeriodUpdate]);

  // Teachers already in another class at the chosen time (they can't be in two places)
  const busyTeachers = useMemo(() => {
    const out: Record<string, string> = {};
    if (!teacherSelectionState) return out;
    const { dayOfWeek, period } = teacherSelectionState.slot;
    for (const [classId, periods] of Object.entries(timetablesByClass)) {
      if (classId === selectedClassId) continue;
      for (const p of periods as TimetablePeriod[]) {
        if (p.type !== 'LESSON' || !p.teacherId || p.dayOfWeek !== dayOfWeek) continue;
        if (p.startTime < period.endTime && p.endTime > period.startTime) {
          out[p.teacherId] = classes.find((c) => c.id === classId)?.name ?? 'another class';
        }
      }
    }
    return out;
  }, [teacherSelectionState, timetablesByClass, selectedClassId, classes]);

  /**
   * Handle teacher selection from popup
   */
  const handleTeacherSelect = useCallback(async (teacherId: string, applyToAllSubjectPeriods: boolean) => {
    if (!teacherSelectionState || !schoolId) return;

    const { slot, subject } = teacherSelectionState;

    // Close popup first
    setTeacherSelectionState(null);

    if (applyToAllSubjectPeriods) {
      // Apply teacher to ALL periods of this subject in the timetable
      const periodsToUpdate = timetable.filter(
        (period) => period.subjectId === subject.id && period.teacherId !== teacherId
      );

      if (periodsToUpdate.length === 0) {
        // Only the current period needs updating
        await handlePeriodUpdate(slot, subject.id, undefined, teacherId);
      } else {
        // Update every lesson of this subject at once (one round trip each, in parallel)
        const results = await Promise.allSettled(
          periodsToUpdate.map((period) =>
            updatePeriod({ schoolId, periodId: period.id, data: { teacherId } }).unwrap(),
          ),
        );
        const updatedCount = results.filter((r) => r.status === 'fulfilled').length;
        const failed = results.length - updatedCount;
        if (failed > 0) {
          const first = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
          const msg = (first?.reason as { data?: { message?: string } })?.data?.message;
          toast.error(msg ? `${failed} lesson${failed === 1 ? '' : 's'} not changed: ${msg}` : `${failed} lesson${failed === 1 ? '' : 's'} could not be changed`);
        }

        // Also update the current slot if it's new (no periodId)
        if (!slot.periodData?.id) {
          await handlePeriodUpdate(slot, subject.id, undefined, teacherId);
        }

        if (updatedCount > 0) toast.success(`Teacher set for ${updatedCount} ${subject.name} lesson${updatedCount === 1 ? '' : 's'}`);
        await refetchTimetable();
      }
    } else {
      // Apply only to this period
      await handlePeriodUpdate(slot, subject.id, undefined, teacherId);
    }

    // Refetch subjects to update teacher workload counts
    if (currentType === 'SECONDARY') {
      refetchSubjects();
    }
  }, [teacherSelectionState, handlePeriodUpdate, currentType, refetchSubjects, timetable, schoolId, updatePeriod, refetchTimetable]);

  /**
   * Handle editing teacher for an existing period (SECONDARY)
   */
  const handleEditPeriodTeacher = useCallback((period: TimetablePeriod, teachers: TeacherWithWorkload[]) => {
    if (!period.subjectId || !period.subjectName) return;

    // Create a "slot" from the period for reusing the teacher selection popup
    const slot: TimetableSlot = {
      dayOfWeek: period.dayOfWeek,
      period: {
        startTime: period.startTime,
        endTime: period.endTime,
        type: period.type || 'LESSON',
      },
      periodData: period,
    };

    setTeacherSelectionState({
      slot,
      subject: { id: period.subjectId, name: period.subjectName },
      teachers,
    });
  }, []);

  /**
   * Handle auto-generate with teacher preview (SECONDARY)
   */
  const handleAutoGenerateWithPreview = useCallback(async (
    generatedPeriods: GeneratedPeriodWithTeacher[],
    analysis?: GenerationAnalysis,
  ) => {
    if (currentType === 'SECONDARY') {
      setPreviewPeriods(generatedPeriods);
      setPreviewAnalysis(analysis ?? null);
      setShowPreviewModal(true);
    } else {
      await handleAutoGenerate(generatedPeriods, analysis);
    }
  }, [currentType, handleAutoGenerate]);

  const handleApplyPreview = useCallback(async (periods: GeneratedPeriodWithTeacher[]) => {
    if (!schoolId || !selectedClassId || !termId) return;
    setIsApplyingPreview(true);
    try {
      await handleAutoGenerate(periods);
      setShowPreviewModal(false);
      setPreviewPeriods([]);
      setPreviewAnalysis(null);
    } finally {
      setIsApplyingPreview(false);
    }
  }, [schoolId, selectedClassId, termId, handleAutoGenerate]);

  const subjectsWithoutTeachers = useMemo(
    () =>
      currentType === 'SECONDARY'
        ? offeredSubjects.filter((s) => !s.teachers || s.teachers.length === 0)
        : [],
    [currentType, offeredSubjects],
  );

  const emptyPreviewAnalysis: GenerationAnalysis = {
    totalPeriods: 0,
    assignedWithTeacher: 0,
    unassignedTeacher: 0,
    freePeriods: 0,
    subjectsUsed: 0,
    teachersInvolved: 0,
    teacherAssignments: [],
    subjectsWithoutTeachers: [],
    warnings: [],
  };

  const handleDeleteTimetable = async () => {
    if (!schoolId || !deleteConfirmModal) return;
    try {
      await deleteTimetable({
        schoolId,
        classId: deleteConfirmModal.classId,
        termId: deleteConfirmModal.termId,
      }).unwrap();
      toast.success('Timetable deleted successfully');
      setDeleteConfirmModal(null);
      setSelectedClassId('');
      setIsEditMode(false);
      refetchTimetables();
    } catch (error: any) {
      toast.error(error?.data?.message || 'Failed to delete timetable');
    }
  };

  const handleBulkSave = async (periods: Array<{
    id?: string;
    dayOfWeek: DayOfWeek;
    startTime: string;
    endTime: string;
    subjectId?: string;
    courseId?: string;
    teacherId?: string;
    type: 'LESSON' | 'BREAK' | 'LUNCH' | 'ASSEMBLY';
  }>, opts?: { notify: boolean }) => {
    if (!schoolId || !selectedClassId || !termId) return;

    const selectedClass = classes.find((c) => c.id === selectedClassId);
    const hasClassArmId = selectedClass?.classArmId;

    try {
      await replaceTimetable({
        schoolId,
        classId: selectedClassId,
        data: {
              termId,
          ...(hasClassArmId
            ? { classArmId: selectedClassId }
            : { classId: selectedClassId }
          ),
          notify: opts?.notify ?? false,
          periods: periods.map((p) => ({
            dayOfWeek: p.dayOfWeek,
            startTime: p.startTime,
            endTime: p.endTime,
            type: p.type as PeriodType,
            ...(p.subjectId?.startsWith(BLOCK_ID_PREFIX)
              ? { optionBlockId: p.subjectId.slice(BLOCK_ID_PREFIX.length) }
              : {
                  subjectId: currentType !== 'TERTIARY' ? p.subjectId || undefined : undefined,
                  teacherId: p.teacherId || undefined,
                }),
            courseId: currentType === 'TERTIARY' ? p.courseId || undefined : undefined,
          })),
        },
      }).unwrap();

      toast.success('Timetable saved successfully');
      setIsEditMode(false);
      await refetchTimetable();
      refetchTimetables();
    } catch (error: any) {
      // The editor shows this next to Save (a toast would sit behind it)
      throw new Error(error?.data?.message || 'Could not save the timetable. Try again.');
    }
  };

  const selectedTerm = allTerms.find((t) => t.id === termId);
  // Earlier terms are kept for reference (view only); later terms can be planned ahead.
  const activeTerm = allTerms.find((t) => t.id === activeTermId);
  const termOrder = (t?: { startDate?: string | Date | null }) => (t?.startDate ? new Date(t.startDate).getTime() : NaN);
  const viewingOtherTerm = !!activeTermId && termId !== activeTermId;
  const termEnded = (t?: { status?: string }) => t?.status === 'COMPLETED' || t?.status === 'ARCHIVED';
  const viewingPastTerm =
    termEnded(selectedTerm) ||
    (viewingOtherTerm && !(termOrder(selectedTerm) > termOrder(activeTerm))); // unknown dates: treat as past
  const planningAhead = viewingOtherTerm && !viewingPastTerm;
  const termLabel = selectedTerm ? `${selectedTerm.sessionName} · ${selectedTerm.name}` : 'this term';

  // The term just before this one: offered as a starting point when classes here have no timetable yet
  const previousTerm = useMemo(() => {
    const at = termOrder(selectedTerm);
    if (Number.isNaN(at)) return null;
    return allTerms.filter((t) => termOrder(t) < at).sort((a, b) => termOrder(b) - termOrder(a))[0] ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allTerms, selectedTerm]);
  const notStartedCount = classes.filter((c) => !(timetablesByClass[c.id]?.length)).length;
  const startedCount = classes.length - notStartedCount;
  const mightCopy = !!previousTerm && canWrite && !viewingPastTerm && notStartedCount > 0 && !dismissedCopy[termId];
  const { data: previousTimetablesResponse } = useGetTimetablesForSchoolTypeQuery(
    { schoolId: schoolId!, schoolType: currentType || undefined, termId: previousTerm?.id },
    { skip: !schoolId || !mightCopy },
  );
  // Only classes that had a timetable last term and have none here yet: nothing else would be copied
  const previousCount = Object.entries(previousTimetablesResponse?.data ?? {}).filter(
    ([id, p]) => (p as unknown[])?.length > 0 && !(timetablesByClass[id]?.length),
  ).length;

  useEffect(() => {
    try {
      setDismissedCopy(JSON.parse(localStorage.getItem('timetables:copy-dismissed') || '{}'));
    } catch {
      /* ignore */
    }
  }, []);
  const dismissCopy = () => {
    const next = { ...dismissedCopy, [termId]: true as const };
    setDismissedCopy(next);
    try {
      localStorage.setItem('timetables:copy-dismissed', JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };
  const copyFromPrevious = async () => {
    if (!schoolId || !previousTerm || !termId) return;
    try {
      const res = await copyTermTimetables({
        schoolId,
        fromTermId: previousTerm.id,
        toTermId: termId,
        schoolType: currentType || undefined,
      }).unwrap();
      const { classesCopied, classesSkipped, teachersCleared } = res.data;
      const kept = classesSkipped ? ` ${classesSkipped} kept their own.` : '';
      const cleared = teachersCleared ? ` ${teachersCleared} lesson${teachersCleared === 1 ? '' : 's'} need a teacher again (they would have clashed, or the teacher has left).` : '';
      toast.success(`Copied ${classesCopied} timetable${classesCopied === 1 ? '' : 's'}.${kept}${cleared}`, { duration: 6000 });
      refetchTimetables();
    } catch (e) {
      toast.error((e as { data?: { message?: string } })?.data?.message ?? 'Could not copy the timetables.');
    }
  };

  const fillAll = async (mode: FillAllMode) => {
    if (!schoolId || !termId) return;
    try {
      const res = await applyCurateAll({
        schoolId,
        termId,
        mode,
        targets: classes.map((c) => (c.classArmId ? { classArmId: c.id } : { classId: c.id })),
      }).unwrap();
      const { filled, skipped } = res.data;
      const noTeacher = filled.reduce((n, f) => n + f.withoutTeacher, 0);
      setShowFillAll(false);
      toast.success(
        `Filled ${filled.length} timetable${filled.length === 1 ? '' : 's'}.` +
          (noTeacher ? ` ${noTeacher} lesson${noTeacher === 1 ? '' : 's'} still need a teacher.` : '') +
          (skipped.length ? ` Skipped: ${skipped.map((x) => x.label).join(', ')}.` : ''),
        { duration: 7000 },
      );
      refetchTimetables();
    } catch (e) {
      const status = (e as { status?: number })?.status;
      if (status === 403 && !hasLoisAccess) {
        setShowFillAll(false);
        setShowLoisUpgrade(true);
        return;
      }
      toast.error((e as { data?: { message?: string } })?.data?.message ?? 'Could not fill the timetables.');
    }
  };
  // The school day is school-wide, so every term that hasn't ended follows it
  const openTerms = useMemo(
    () => allTerms.filter((t) => !termEnded(t)).map((t) => ({ id: t.id, label: t.name })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allTerms],
  );
  const hasOwnSchoolDay = (policies.bellScheduleTemplates ?? []).some(
    (t: { schoolType?: string }) => t.schoolType === currentType,
  );
  const schoolDayPeriods = useMemo(
    () => getScheduleFromBellTemplates(currentType, policies.bellScheduleTemplates).periods,
    [currentType, policies.bellScheduleTemplates],
  );
  const schoolDayBounds = useMemo(() => {
    const sorted = [...schoolDayPeriods].sort((a, b) => a.startTime.localeCompare(b.startTime));
    if (!sorted.length) return undefined;
    return { start: sorted[0].startTime, end: sorted.reduce((m, p) => (p.endTime > m ? p.endTime : m), sorted[0].endTime) };
  }, [schoolDayPeriods]);
  const isClassTabLoading =
    isLoadingSchool || isLoadingActiveSession || (!!termId && isLoadingTimetables);

  // Classes you can flip between inside the open timetable
  const openableClasses = useMemo(
    () =>
      classes
        .filter((c) => (timetablesByClass[c.id]?.length ?? 0) > 0 || c.id === selectedClassId)
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
    [classes, timetablesByClass, selectedClassId],
  );
  const openIndex = openableClasses.findIndex((c) => c.id === selectedClassId);
  const openStatus = useMemo(() => {
    if (!timetable.length) return null;
    const lessons = timetable.filter((p) => p.type === 'LESSON');
    return { slots: lessons.length, placed: lessons.filter((p) => p.subjectId || p.courseId || p.optionBlockId).length };
  }, [timetable]);

  const closeTimetableModal = () => {
    setSelectedClassId('');
    setIsEditMode(false);
  };

  // Get classes that have timetables
  const classesWithTimetables = useMemo(() => {
    return classes.filter((cls) => {
      const classTimetable = timetablesByClass[cls.id];
      return classTimetable && classTimetable.length > 0;
    });
  }, [classes, timetablesByClass]);

  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <div className="w-full">
        {schoolId && (
          <LoisFocus
            context={{
              type: 'timetable',
              schoolId,
              classId: selectedClassId || undefined,
              label: selectedClass?.name || 'Timetable',
              path: '/dashboard/school/timetables',
            }}
          />
        )}
        {/* Header */}
        <FadeInUp from={{ opacity: 0, y: -20 }} to={{ opacity: 1, y: 0 }} duration={0.5} className="mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-light-text-primary dark:text-dark-text-primary" style={{ fontSize: 'var(--text-page-title)' }}>
                  Timetables
                </h1>
                <HelpVideoButton tutorial="timetables" />
              </div>
              <p className="text-light-text-secondary dark:text-dark-text-secondary mt-1" style={{ fontSize: 'var(--text-page-subtitle)' }}>
                Each class&apos;s week of lessons, and exam timetables.
              </p>
            </div>
            {activeTab === 'class' && (
              <div className="flex shrink-0 items-center gap-2">
                {canEditDay && currentType && (
                  <Button variant="secondary" size="sm" onClick={() => setShowSchoolDay(true)}>
                    <Settings className="mr-1.5 h-4 w-4" />
                    School day
                  </Button>
                )}
                <TimetablePrintMenu
                  classes={classes.map((c) => ({ id: c.id, name: c.name }))}
                  timetablesByClass={timetablesByClass}
                  selectedClassId={selectedClassId}
                  schoolName={schoolResponse?.data?.name}
                  termLabel={selectedTerm ? `${selectedTerm.name} · ${selectedTerm.sessionName ?? ''}`.replace(/ · $/, '') : undefined}
                  days={workingDays.length ? workingDays : (['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'] as DayOfWeek[])}
                />
                {allTerms.length > 1 && (
                  <TermPicker terms={allTerms} value={termId} currentTermId={activeTermId} onChange={setSelectedTermId} />
                )}
              </div>
            )}
          </div>
        </FadeInUp>

        <SectionTabs
          ariaLabel="Timetable sections"
          activeTab={activeTab}
          tabs={[
            {
              key: 'class',
              label: 'Class schedules',
              href: timetableTabHref('class'),
              icon: <Clock className="h-4 w-4" />,
            },
            {
              key: 'exam',
              label: 'Exam timetable',
              href: timetableTabHref('exam'),
              icon: <GraduationCap className="h-4 w-4" />,
            },
          ]}
        />

        <TabPanel tabKey={activeTab}>
        {activeTab === 'class' && (
          <>
        {isClassTabLoading ? (
          <div className="py-24 flex flex-col items-center justify-center">
            <Loader2 className="h-12 w-12 text-blue-500 animate-spin mb-4" />
            <p className="text-light-text-secondary dark:text-dark-text-secondary font-medium animate-pulse" style={{ fontSize: 'var(--text-body)' }}>
              Loading timetables...
            </p>
          </div>
        ) : (
          <>
            {(viewingPastTerm || planningAhead) && (
              <p className="mb-3 rounded-xl bg-black/[0.03] px-3 py-2 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
                {viewingPastTerm
                  ? `You are looking at ${termLabel}. Timetables from earlier terms are kept for reference and can't be changed.`
                  : `You are planning ${selectedTerm ? `${selectedTerm.sessionName} · ${selectedTerm.name}` : 'a later term'} ahead. Changes here don't touch this term's timetables.`}
              </p>
            )}
            {classes.length === 0 ? (
              <div className="rounded-2xl border border-[var(--light-border)] bg-white py-12 text-center">
                <EmptyStateIcon type="statistics" />
                <p className="mb-4 text-light-text-secondary" style={{ fontSize: 'var(--text-body)' }}>
                  Add classes first. Each class gets its own timetable.
                </p>
                <Link href="/dashboard/school/courses">
                  <Button variant="secondary" size="sm">Go to classes</Button>
                </Link>
              </div>
            ) : (
              <>
              {mightCopy && previousTerm && previousCount > 0 && (
                <CopyFromTermCard
                  fromLabel={`${previousTerm.sessionName === selectedTerm?.sessionName ? '' : `${previousTerm.sessionName} · `}${previousTerm.name}`}
                  toLabel={selectedTerm?.name ?? 'this term'}
                  classCount={previousCount}
                  isCopying={isCopyingTerm}
                  onCopy={() => void copyFromPrevious()}
                  onDismiss={dismissCopy}
                />
              )}
              <TimetableClassList
                classes={classes}
                timetablesByClass={timetablesByClass}
                weeklyTargetByLevel={weeklyTargetByLevel}
                showTeachers={currentType === 'SECONDARY'}
                canWrite={canWrite && !viewingPastTerm}
                startingId={startingClassId}
                highlightId={highlightClassId}
                onOpen={setSelectedClassId}
                onStart={(id) => void startTimetable(id)}
                view={classView}
                toolbar={
                  <div className="flex shrink-0 items-center gap-2">
                    {canWrite && !viewingPastTerm && classes.length > 1 && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => (hasLoisAccess ? setShowFillAll(true) : setShowLoisUpgrade(true))}
                      >
                        Fill every class
                        {!hasLoisAccess && <ProChip className="ml-1.5 text-[10px]" />}
                      </Button>
                    )}
                    <ViewToggle value={classView} onChange={setClassView} className="shrink-0" />
                  </div>
                }
              />
              </>
            )}
          </>
        )}

        <Modal
          isOpen={!!selectedClassId && !!termId}
          onClose={closeTimetableModal}
          size="full"
          title={
            <div className="min-w-0">
              <p className="truncate">{selectedClass?.name || 'Timetable'}</p>
              <p className="truncate font-normal text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                {selectedTerm ? `${selectedTerm.sessionName} · ${selectedTerm.name}` : 'This term'}
                {openStatus ? ` · ${openStatus.placed} of ${openStatus.slots} lessons placed` : ''}
              </p>
            </div>
          }
          contentClassName="p-4 md:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            {openableClasses.length > 1 ? (
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" aria-label="Previous class" disabled={openIndex <= 0} onClick={() => setSelectedClassId(openableClasses[openIndex - 1].id)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Select
                  aria-label="Class"
                  inline
                  wrapperClassName="w-auto min-w-[160px]"
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                >
                  {openableClasses.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </Select>
                <Button variant="ghost" size="icon" aria-label="Next class" disabled={openIndex < 0 || openIndex >= openableClasses.length - 1} onClick={() => setSelectedClassId(openableClasses[openIndex + 1].id)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            ) : <span />}
            <div className="flex flex-wrap items-center gap-1">
              {canWrite && !viewingPastTerm && timetable.length > 0 && (
                <Button variant="ghost" size="sm" onClick={() => setIsEditMode(true)}>
                  <Edit className="mr-1.5 h-4 w-4" />
                  Edit whole week
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => router.push(`/dashboard/school/courses/${selectedClassId}`)}>
                Class page
              </Button>
              {canWrite && !viewingPastTerm && timetable.length > 0 && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Delete this timetable"
                  title="Delete this timetable"
                  onClick={() => setDeleteConfirmModal({ classId: selectedClassId, className: selectedClass?.name || '', termId })}
                  className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-900/20"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
          {isLoadingTimetable ? (
            <div className="py-12 text-center">
              <Loader2 className="h-12 w-12 text-light-text-muted dark:text-dark-text-muted mx-auto mb-4 animate-spin" />
              <p className="text-light-text-secondary dark:text-dark-text-secondary" style={{ fontSize: 'var(--text-body)' }}>
                Loading timetable...
              </p>
            </div>
          ) : timetable.length === 0 ? (
            <div className="py-12 text-center">
              <EmptyStateIcon type="statistics" />
              <p className="text-light-text-secondary dark:text-dark-text-secondary mb-4" style={{ fontSize: 'var(--text-body)' }}>
                {selectedClass?.name} has no timetable this term.
              </p>
              {canWrite && !viewingPastTerm && (
                <Button onClick={() => void startTimetable(selectedClassId)} disabled={!!startingClassId}>
                  <Plus className="h-4 w-4 mr-2" />
                  Start timetable
                </Button>
              )}
            </div>
          ) : (
            <>
              {currentType === 'SECONDARY' && subjectsWithoutTeachers.length > 0 && !viewingPastTerm && (
                <p className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-amber-800 dark:text-amber-300" style={{ fontSize: 'var(--text-small)' }}>
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                  <span title={subjectsWithoutTeachers.map((s) => s.name).join(', ')}>
                    {subjectsWithoutTeachers.length === 1
                      ? `${subjectsWithoutTeachers[0].name} has nobody to teach it yet.`
                      : `${subjectsWithoutTeachers.length} subjects for this class have nobody to teach them yet.`}
                  </span>
                  <Link href="/dashboard/school/subjects?view=teachers" className="font-medium underline underline-offset-2 hover:no-underline">
                    Choose who teaches
                  </Link>
                </p>
              )}

              <TimetableBuilder
                schoolType={currentType}
                subjects={[...levelBlocks.map((b) => ({
                  id: `${BLOCK_ID_PREFIX}${b.id}`,
                  name: b.name,
                  code: undefined,
                  type: 'subject' as const,
                  levelStream: undefined,
                  agoraLevelStreams: undefined,
                  classLevelName: undefined,
                  streamChip: null,
                })), ...subjects.map((s) => {
                  const stream = subjectStreamFromSchoolSubject(s);
                  return {
                    id: s.id,
                    name: s.name,
                    code: s.code,
                    type: 'subject' as const,
                    levelStream: s.levelStream,
                    agoraLevelStreams: s.agoraLevelStreams,
                    classLevelName: s.classLevelName,
                    streamChip:
                      classStream && stream !== 'ALL' && stream !== classStream
                        ? streamChipLabel(stream)
                        : blockedSubject.has(s.id)
                          ? `In ${blockedSubject.get(s.id)}`
                          : trackFilter && trackFilter.electives.has(s.id) && !trackFilter.mine.has(s.id)
                            ? 'Other track'
                            : null,
                  };
                })]}
                courses={courses.map((c) => ({ id: c.id, name: c.name, code: c.code, type: 'course' as const }))}
                timetable={timetableView}
                classArmId={''}
                termId={termId}
                schoolId={schoolId}
                classId={selectedClassId}
                onPeriodUpdate={handlePeriodUpdate}
                onPeriodDelete={handlePeriodDelete}
                onAutoGenerate={currentType === 'SECONDARY' ? handleAutoGenerateWithPreview : handleAutoGenerate}
                isLoading={isCreating || isUpdating || isDeleting}
                subjectsWithTeachers={currentType === 'SECONDARY' ? subjects.map(s => ({
                  id: s.id,
                  name: s.name,
                  code: s.code,
                  type: 'subject' as const,
                  levelStream: s.levelStream,
                  agoraLevelStreams: s.agoraLevelStreams,
                  classLevelName: s.classLevelName,
                  teachers: s.teachers,
                  assignedTeacherId: assignedBySubject.get(s.id)?.id,
                })) : undefined}
                autoFillSubjects={offeredSubjects.map((s) => ({
                  id: s.id,
                  name: s.name,
                  code: s.code,
                  type: 'subject' as const,
                }))}
                autoFillSubjectsWithTeachers={currentType === 'SECONDARY' ? offeredSubjects.map(s => ({
                  id: s.id,
                  name: s.name,
                  code: s.code,
                  type: 'subject' as const,
                  teachers: teachersFor(s),
                })) : undefined}
                classStream={classStream}
                classLevelName={classLevelName}
                lessonTargets={lessonTargets}
                readOnly={viewingPastTerm || !canWrite}
                onTeacherSelectionNeeded={currentType === 'SECONDARY' ? handleTeacherSelectionNeeded : undefined}
                onEditPeriodTeacher={currentType === 'SECONDARY' ? handleEditPeriodTeacher : undefined}
              />
            </>
          )}
        </Modal>
        {isEditMode && selectedClassId && (
          <EditableTimetableTable
            timetable={timetableView}
            subjects={[
              ...levelBlocks.map((b) => ({ id: `${BLOCK_ID_PREFIX}${b.id}`, name: b.name } as (typeof subjects)[number])),
              ...subjects,
            ]}
            courses={courses}
            schoolType={currentType}
            workingDays={workingDays}
            autoFillSubjects={offeredSubjects}
            classStream={classStream}
            classLevelName={classLevelName}
            schoolId={schoolId}
            classId={selectedClassId}
            termId={termId}
            assignedTeacherBySubject={assignedTeacherIds}
            schoolDay={schoolDayBounds}
            canNotify={selectedTerm?.status === 'ACTIVE'}
              isClosed={(start, end, day) => {
                const p = schoolDayPeriods.find((x) => x.startTime === start && x.endTime === end);
                return !!p && !runsOnDay(p, day);
              }}
            onSave={handleBulkSave}
            onClose={() => setIsEditMode(false)}
            isLoading={isUpdating || isReplacing}
          />
        )}

        <ConfirmModal
          isOpen={!!startPrompt}
          onClose={() => setStartPrompt(null)}
          onConfirm={() => { if (startPrompt) void startTimetable(startPrompt.id); }}
          title={`Start a timetable for ${startPrompt?.name ?? 'this class'}?`}
          message="We'll lay out an empty week using your school's bell times. Then drag subjects in, or let Lois fill it."
          confirmText="Start timetable"
          cancelText="Not now"
          isLoading={!!startingClassId}
        />

        {/* Delete Confirmation Modal */}
        <ConfirmModal
          isOpen={!!deleteConfirmModal}
          onClose={() => setDeleteConfirmModal(null)}
          onConfirm={handleDeleteTimetable}
          title={`Delete ${deleteConfirmModal?.className ?? 'this'} timetable?`}
          message={`This clears the whole week for ${deleteConfirmModal?.className}, including the ${
            (timetablesByClass[deleteConfirmModal?.classId || ''] ?? []).filter((p) => p.type === 'LESSON' && (p.subjectId || p.courseId || p.optionBlockId)).length
          } lessons already placed. It can't be undone; you'd start the week again.`}
          confirmText="Delete timetable"
          cancelText="Cancel"
          variant="danger"
          isLoading={isDeletingTimetable}
        />

        {currentType && schoolId && (
          <SchoolDayEditor
            isOpen={showSchoolDay}
            onClose={() => setShowSchoolDay(false)}
            schoolId={schoolId}
            schoolType={currentType}
            periods={schoolDayPeriods}
            isSaved={hasOwnSchoolDay}
            workingDays={workingDays.length ? workingDays : undefined}
            terms={openTerms}
          />
        )}
        <FillAllModal
          isOpen={showFillAll}
          onClose={() => setShowFillAll(false)}
          termLabel={termLabel}
          classCount={classes.length}
          startedCount={startedCount}
          isFilling={isFillingAll}
          onConfirm={(mode) => void fillAll(mode)}
        />
        <LoisAutoFillUpgradeModal isOpen={showLoisUpgrade} onClose={() => setShowLoisUpgrade(false)} scope="all" />

        {/* SECONDARY: Teacher Selection Popup */}
        {teacherSelectionState && (
          <TeacherSelectionPopup
            subject={teacherSelectionState.subject}
            slot={{
              dayOfWeek: teacherSelectionState.slot.dayOfWeek,
              startTime: teacherSelectionState.slot.period.startTime,
              endTime: teacherSelectionState.slot.period.endTime,
            }}
            teachers={teacherSelectionState.teachers}
            busy={busyTeachers}
            caps={teacherCaps}
            currentTeacherId={teacherSelectionState.slot.periodData?.teacherId ?? null}
            onSelect={handleTeacherSelect}
            onCancel={() => setTeacherSelectionState(null)}
            isLoading={isCreating || isUpdating}
          />
        )}

        {/* SECONDARY: Timetable Preview Modal */}
        {showPreviewModal && previewPeriods.length > 0 && (
          <TimetablePreviewModal
            className={selectedClass?.name || 'Unknown Class'}
            periods={previewPeriods}
            analysis={previewAnalysis ?? emptyPreviewAnalysis}
            subjects={subjects.map(s => ({
              id: s.id,
              name: s.name,
              teachers: s.teachers,
            }))}
            onApply={handleApplyPreview}
            onCancel={() => {
              setShowPreviewModal(false);
              setPreviewPeriods([]);
            }}
            isLoading={isApplyingPreview}
          />
        )}
          </>
        )}

        {activeTab === 'exam' && <ExamTimetablesTab />}
        </TabPanel>
      </div>
    </ProtectedRoute>
  );
}
