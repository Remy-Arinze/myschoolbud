'use client';

import { PersonHover } from '@/components/people/PersonHover';
import React, { useState, useMemo } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useSelector, useDispatch } from 'react-redux';
import Link from 'next/link';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { FadeInUp } from '@/components/ui/FadeInUp';
import {
  BookOpen,
  Users,
  FileText,
  Smartphone,
  ArrowLeft,
  Search,
  Calendar,
  Award,
  Clock,
  CheckCircle2,
  XCircle,
  Plus,
  Download,
  Upload,
  Loader2,
  AlertCircle,
  QrCode,
  Trash2,
  ChevronDown,
  ChevronUp,
  LayoutDashboard,
  FileCheck,
  ListChecks,
  BookMarked,
  ChevronRight,
  Edit,
  X,
  ClipboardList,
  ClipboardCheck,
  RefreshCw,
  History,
} from 'lucide-react';
import {
  useGetClassByIdQuery,
  useGetMyTeacherSchoolQuery,
  useGetActiveSessionQuery,
  useGetClassStudentsQuery,
  useGetCurriculumForClassQuery,
  useGetTimetableForClassQuery,
  useGetSessionsQuery,
  useGetClassAssessmentsQuery,
  useGetTeacherSubjectsForClassQuery,
  useDeleteAssessmentMutation,
  type StudentWithEnrollment,
  type Grade,
  type Assessment
} from '@/lib/store/api/schoolAdminApi';
import { useClassResources } from '@/hooks/useClassResources';
import { TeacherTimetableGrid } from '@/components/timetable/TeacherTimetableGrid';
import { SchemeOfWorkView } from '@/components/scheme-of-work/SchemeOfWorkView';
import toast from 'react-hot-toast';
import { safeDownload } from '@/lib/utils/download';
import { cn } from '@/lib/utils';
import { useSchoolType } from '@/hooks/useSchoolType';
import { useRuntimePolicies } from '@/hooks/useRuntimePolicies';
import { getTerminology } from '@/lib/utils/terminology';
import { LoisFocus } from '@/components/ai/LoisFocus';
import { LiveStatusBadge } from '@/components/ui/LiveStatusBadge';
import { ConfirmModal } from '@/components/ui/Modal';
import { useTeacherDashboard } from '@/hooks/useTeacherDashboard';
import { SectionTabs, TabPanel } from '@/components/ui/SectionTabs';
import { ClassScoresTab } from '@/components/classes/ClassScoresTab';
import { TeacherClassOverview } from '@/components/classes/TeacherClassOverview';
import { PageHeader, Tag } from '@/components/dashboard/PageKit';
import { RegisterSheet } from '@/components/attendance/RegisterSheet';

type TabType = 'overview' | 'curriculum' | 'students' | 'scores' | 'timetable' | 'resources' | 'assessments' | 'register' | 'scheme-of-work' | 'reports';

export default function ClassDetailPage() {
  const params = useParams();
  const router = useRouter();
  const classId = params.id as string;
  const searchParams = useSearchParams();
  const rawTab = searchParams.get('tab');
  // Old links: Grades became Scores; Roll call became Register
  const urlTab = (rawTab === 'grades' ? 'scores' : rawTab === 'roll-call' ? 'register' : rawTab) as TabType;
  const [activeTab, setActiveTab] = useState<TabType>(urlTab || 'overview');

  // Sync state with URL changes (for browser back/forward)
  React.useEffect(() => {
    if (urlTab && urlTab !== activeTab) {
      setActiveTab(urlTab);
    }
  }, [urlTab]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTimetableTermId, setSelectedTimetableTermId] = useState<string>('');
  const [showUploadResourceModal, setShowUploadResourceModal] = useState(false);
  const [assessmentToDelete, setAssessmentToDelete] = useState<Assessment | null>(null);
  const [assessmentTermFilter, setAssessmentTermFilter] = useState<string>('');
  const [showTermHistory, setShowTermHistory] = useState(false);
  const termHistoryRef = React.useRef<HTMLDivElement>(null);
  const [showDeleteAssessmentModal, setShowDeleteAssessmentModal] = useState(false);

  const { currentType } = useSchoolType();
  const terminology = getTerminology(currentType) || {
    courses: 'Classes',
    courseSingular: 'Class',
    staff: 'Teachers',
    staffSingular: 'Teacher',
    periods: 'Terms',
    periodSingular: 'Term',
    subjects: 'Subjects',
    subjectSingular: 'Subject',
  };

  // Get school ID from Redux auth state (populated during login)
  const { user } = useSelector((state: any) => state.auth);
  const schoolId = user?.schoolId;

  // Get class data first - we need the class type to fetch the correct active session
  const { data: classResponse, isLoading, error } = useGetClassByIdQuery(
    { schoolId: schoolId!, classId },
    { skip: !schoolId || !classId }
  );

  const classData = classResponse?.data;

  // Derive school type from the class being viewed (more accurate than localStorage)
  const classType = classData?.type as 'PRIMARY' | 'SECONDARY' | 'TERTIARY' | undefined;

  // Get active session - use the class type to get the correct session for this school type
  const {
    data: activeSessionResponse,
    isLoading: isLoadingActiveSession,
    isFetching: isFetchingActiveSession,
    isUninitialized: isActiveSessionUninitialized,
    isError: isActiveSessionError,
  } = useGetActiveSessionQuery(
    { schoolId: schoolId!, schoolType: classType || currentType || undefined },
    { skip: !schoolId }
  );
  const activeSession = activeSessionResponse?.data;

  // Use teacher dashboard hook to determine if this is the teacher's form class
  const { formClasses, teacher: teacherProfile } = useTeacherDashboard();
  const isFormTeacher = formClasses.some((form) => form.id === classId);

  const sessionSchoolType = classType || currentType || undefined;

  // Legacy sessions (null school type) feed the timetable selector.
  // Typed sessions are what the assessments history list needs for this class.
  const { data: sessionsResponse, isFetching: isFetchingSessions } = useGetSessionsQuery(
    { schoolId: schoolId! },
    { skip: !schoolId }
  );
  const { data: typedSessionsResponse, isFetching: isFetchingTypedSessions } = useGetSessionsQuery(
    { schoolId: schoolId!, schoolType: sessionSchoolType },
    { skip: !schoolId || !sessionSchoolType }
  );

  // Get students in class (always fetch so they're available for grade entry modal)
  const { data: studentsResponse, isLoading: isLoadingStudents } = useGetClassStudentsQuery(
    { schoolId: schoolId!, classId },
    { skip: !schoolId || !classId }
  );

  // Get teacher's subjects and roles for this class to determine permissions
  const { data: teacherSubjectsResponse } = useGetTeacherSubjectsForClassQuery(
    { classId },
    { skip: !classId }
  );

  const teacherSubjects = teacherSubjectsResponse?.data?.subjects || [];
  const canGradeAll = teacherSubjectsResponse?.data?.canGradeAllSubjects || false;
  const isPrimaryTeacher = teacherSubjectsResponse?.data?.isPrimaryTeacher || false;

  // READ-ONLY LOGIC:
  // In Secondary schools, if a teacher is a Form Teacher but has NO subjects assigned in this class,
  // they should only have view access to academic materials (assessments, curriculum, etc.)
  const isReadOnly = useMemo(() => {
    // If they have "manage all" permissions or are the primary/subject teacher, they are NOT read-only
    if (canGradeAll || isPrimaryTeacher || teacherSubjects.length > 0) return false;
    
    // If they are ONLY the form teacher (identified by dashboard context), they are read-only
    return isFormTeacher;
  }, [canGradeAll, isPrimaryTeacher, teacherSubjects.length, isFormTeacher]);

  // Overview always stays on the active term. The assessments tab can
  // switch to a previous term without changing those overview counts.
  const currentTermId = activeSession?.term?.id || '';
  const viewingHistoryTermId =
    assessmentTermFilter && assessmentTermFilter !== currentTermId ? assessmentTermFilter : '';
  const assessmentsTabTermId = viewingHistoryTermId || currentTermId;

  const { data: assessmentsResponse } = useGetClassAssessmentsQuery(
    {
      schoolId: schoolId!,
      classId,
      termId: currentTermId,
    },
    { skip: !schoolId || !classId || activeTab !== 'overview' || !currentTermId }
  );

  const {
    data: tabAssessmentsResponse,
    isLoading: isLoadingAssessments,
    isFetching: isFetchingAssessments,
  } = useGetClassAssessmentsQuery(
    {
      schoolId: schoolId!,
      classId,
      termId: assessmentsTabTermId,
    },
    { skip: !schoolId || !classId || activeTab !== 'assessments' || !assessmentsTabTermId }
  );

  const assessments = assessmentsResponse?.data || [];
  const tabAssessments = tabAssessmentsResponse?.data || [];

  const [deleteAssessment, { isLoading: isDeletingAssessment }] = useDeleteAssessmentMutation();

  const handleDeleteAssessment = async () => {
    if (!assessmentToDelete || !schoolId) return;

    if ((assessmentToDelete._count?.submissions ?? 0) > 0) {
      toast.error('Cannot delete an assessment that already has student submissions.');
      setShowDeleteAssessmentModal(false);
      return;
    }

    try {
      await deleteAssessment({
        schoolId,
        assessmentId: assessmentToDelete.id,
      }).unwrap();
      toast.success('Assessment deleted successfully');
      setShowDeleteAssessmentModal(false);
      setAssessmentToDelete(null);
    } catch (error: any) {
      toast.error(error?.data?.message || 'Failed to delete assessment');
    }
  };


  // Get curriculum for class (falls back to published SchemeOfWork on the backend)
  const { data: curriculumResponse, isLoading: isLoadingCurriculum, refetch: refetchCurriculum } = useGetCurriculumForClassQuery(
    {
      schoolId: schoolId!,
      classId,
      // Prefer an explicit subject when present; otherwise backend picks a published scheme for the level
      subject: classResponse?.data?.teachers?.[0]?.subject || undefined,
      academicYear: classResponse?.data?.academicYear || activeSession?.session?.name,
      termId: activeSession?.term?.id || undefined,
    },
    { skip: !schoolId || !classId || (activeTab !== 'curriculum' && activeTab !== 'overview') }
  );
  const students = studentsResponse?.data || [];


  // Extract all terms from sessions for timetable term selector - filtered by school type and deduplicated
  // Use classType (from the class being viewed) as primary, fallback to currentType (from localStorage)
  const effectiveSchoolType: 'PRIMARY' | 'SECONDARY' | 'TERTIARY' | null = classType || currentType || null;

  const timetableTerms = useMemo(() => {
    if (!sessionsResponse?.data) return [];

    // Filter sessions by the class's school type to show the correct terms
    const filteredSessions = sessionsResponse.data.filter((session: any) => {
      if (!effectiveSchoolType) return !session.schoolType;
      return session.schoolType === effectiveSchoolType;
    });

    // Deduplicate sessions by name (keep first/latest)
    const uniqueSessionsMap = new Map<string, any>();
    filteredSessions.forEach((session: any) => {
      if (!uniqueSessionsMap.has(session.name)) {
        uniqueSessionsMap.set(session.name, session);
      }
    });

    const terms: Array<{ id: string; name: string; sessionName: string }> = [];
    Array.from(uniqueSessionsMap.values()).forEach((session: any) => {
      if (session.terms && Array.isArray(session.terms)) {
        session.terms.forEach((term: any) => {
          terms.push({
            id: term.id,
            name: term.name,
            sessionName: session.name,
          });
        });
      }
    });
    return terms;
  }, [sessionsResponse, effectiveSchoolType]);

  const previousAssessmentTerms = useMemo(() => {
    const sessions = [
      ...(typedSessionsResponse?.data || []),
      ...(sessionsResponse?.data || []),
    ];
    const activeTerm = activeSession?.term;
    const activeStart = activeTerm?.startDate ? new Date(activeTerm.startDate).getTime() : NaN;
    const seenSessions = new Set<string>();
    const seenTerms = new Set<string>();
    const terms: Array<{ id: string; name: string; sessionName: string; startDate?: string; number: number }> = [];

    const startTime = (value?: string) => {
      const parsed = value ? new Date(value).getTime() : 0;
      return Number.isFinite(parsed) ? parsed : 0;
    };

    sessions.forEach((session: any) => {
      if (!session?.id || seenSessions.has(session.id)) return;
      seenSessions.add(session.id);
      if (sessionSchoolType && session.schoolType && session.schoolType !== sessionSchoolType) return;
      if (!sessionSchoolType && session.schoolType) return;
      if (!Array.isArray(session.terms)) return;

      session.terms.forEach((term: any) => {
        if (!term?.id || seenTerms.has(term.id)) return;
        if (activeTerm?.id && term.id === activeTerm.id) return;
        if (term.status === 'DRAFT') return;
        if (activeTerm && term.academicSessionId === activeTerm.academicSessionId && term.number > activeTerm.number) return;
        const termStart = startTime(term.startDate);
        if (Number.isFinite(activeStart) && termStart > activeStart) return;

        seenTerms.add(term.id);
        terms.push({
          id: term.id,
          name: term.name,
          sessionName: session.name,
          startDate: term.startDate,
          number: term.number ?? 0,
        });
      });
    });

    terms.sort((a, b) => {
      const byDate = startTime(b.startDate) - startTime(a.startDate);
      if (byDate !== 0) return byDate;
      return b.number - a.number;
    });
    return terms;
  }, [typedSessionsResponse, sessionsResponse, sessionSchoolType, activeSession?.term]);

  const selectedHistoryTerm = previousAssessmentTerms.find((term) => term.id === viewingHistoryTermId) || null;
  const viewingPastTerm = Boolean(viewingHistoryTermId);
  const activeTermPending =
    !assessmentsTabTermId &&
    !isActiveSessionError &&
    (isActiveSessionUninitialized || isLoadingActiveSession || isFetchingActiveSession);
  const isLoadingTermHistory = (isFetchingSessions || isFetchingTypedSessions) && previousAssessmentTerms.length === 0;

  React.useEffect(() => {
    if (activeTab !== 'assessments') setShowTermHistory(false);
  }, [activeTab]);

  React.useEffect(() => {
    if (!showTermHistory) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!termHistoryRef.current?.contains(event.target as Node)) {
        setShowTermHistory(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowTermHistory(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showTermHistory]);

  React.useEffect(() => {
    if (!assessmentTermFilter) return;
    if (currentTermId && assessmentTermFilter === currentTermId) {
      setAssessmentTermFilter('');
      return;
    }
    // Wait until both session lists have settled. A typed-session refetch can
    // briefly drop terms that are still valid, and clearing here would snap
    // the teacher back to the current term mid-click.
    if (isFetchingSessions || isFetchingTypedSessions) return;
    if (!previousAssessmentTerms.some((term) => term.id === assessmentTermFilter)) {
      setAssessmentTermFilter('');
    }
  }, [assessmentTermFilter, currentTermId, isFetchingSessions, isFetchingTypedSessions, previousAssessmentTerms]);

  // Determine which term to use for timetable
  const timetableTermId = selectedTimetableTermId || activeSession?.term?.id || '';

  // Warm the timetable cache before the Timetable tab is opened.
  useGetTimetableForClassQuery(
    { schoolId: schoolId!, classId, termId: timetableTermId },
    { skip: !schoolId || !classId || !timetableTermId },
  );

  const filteredStudents = useMemo(() => {
    if (!searchQuery) return students;

    const query = searchQuery.toLowerCase();
    return students.filter(
      (student: StudentWithEnrollment) =>
        student.firstName?.toLowerCase().includes(query) ||
        student.lastName?.toLowerCase().includes(query) ||
        student.uid?.toLowerCase().includes(query) ||
        (student.middleName?.toLowerCase().includes(query) ?? false)
    );
  }, [students, searchQuery]);

  // Get class resources using the hook
  const {
    resources,
    isLoading: isLoadingResources,
    isUploading: isUploadingResource,
    isDeleting: isDeletingResource,
    selectedFile,
    resourceDescription,
    setSelectedFile,
    setResourceDescription,
    handleUpload,
    handleDelete: handleDeleteResource,
    refetchResources,
  } = useClassResources({
    schoolId,
    classId,
    activeTab,
  });


  // Determine the next topic in the curriculum
  const nextCurriculumTopic = useMemo(() => {
    if (!curriculumResponse?.data?.items) return null;
    return curriculumResponse.data.items.find((item: any) => 
      item.status === 'PENDING' || item.status === 'IN_PROGRESS'
    );
  }, [curriculumResponse]);

  // Build tabs dynamically based on available plugins
  const tabs: { id: TabType; label: string; icon: React.ReactNode; available: boolean }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" />, available: true },
    { id: 'register', label: 'Register', icon: <ClipboardCheck className="h-4 w-4" />, available: classType !== 'TERTIARY' },
    { id: 'timetable', label: 'Timetable', icon: <Clock className="h-4 w-4" />, available: true },
    { id: 'students', label: 'Students', icon: <Users className="h-4 w-4" />, available: true },
    { id: 'scores', label: 'Scores', icon: <Award className="h-4 w-4" />, available: classType !== 'TERTIARY' },
    { id: 'assessments', label: 'Assessments', icon: <FileCheck className="h-4 w-4" />, available: true },
    { id: 'scheme-of-work', label: 'Scheme of Work', icon: <ListChecks className="h-4 w-4" />, available: true },
    // Curriculum tab hidden — Scheme of Work is the teacher-facing source of truth
    // { id: 'curriculum', label: 'Curriculum', icon: <BookMarked className="h-4 w-4" />, available: true },
    { id: 'resources', label: 'Resources', icon: <FileText className="h-4 w-4" />, available: true },
    { id: 'reports', label: 'Class results', icon: <ClipboardList className="h-4 w-4" />, available: isFormTeacher && classType !== 'TERTIARY' },
  ];

  if (isLoading) {
    return (
      <ProtectedRoute roles={['TEACHER']}>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <Loader2 className="h-8 w-8 text-light-text-muted dark:text-dark-text-muted mx-auto mb-4 animate-spin" />
            <p className="text-light-text-secondary dark:text-dark-text-secondary">
              Loading {terminology.courseSingular.toLowerCase()} details...
            </p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  if (error || !classData) {
    return (
      <ProtectedRoute roles={['TEACHER']}>
        <div className="w-full">
          <Link href={classType === 'PRIMARY' ? '/dashboard/teacher/overview' : '/dashboard/teacher/classes'}>
            <Button variant="ghost" size="sm" className="mb-4">
              <ArrowLeft className="h-4 w-4 mr-2" />
              {classType === 'PRIMARY' ? 'Back to Overview' : `Back to ${terminology.courses}`}
            </Button>
          </Link>
          <div className="text-center py-12">
            <AlertCircle className="h-12 w-12 text-light-text-muted dark:text-dark-text-muted mx-auto mb-4" />
            <p className="text-light-text-secondary dark:text-dark-text-secondary">
              {terminology.courseSingular} not found or error loading details.
            </p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute roles={['TEACHER']}>
      <div className="w-full">
        {(() => {
          const lead = classData.teachers?.find((t: any) => t.isFormTeacher || t.isPrimary);
          const leadLabel = classType === 'PRIMARY' ? 'Class teacher' : 'Form teacher';
          return (
            <PageHeader
              back={{
                href: classType === 'PRIMARY' ? '/dashboard/teacher/overview' : '/dashboard/teacher/classes',
                label: classType === 'PRIMARY' ? 'Back to overview' : `Back to ${terminology.courses.toLowerCase()}`,
              }}
              title={classData.name}
              badge={isFormTeacher ? <Tag>{classType === 'PRIMARY' ? 'Your class' : 'Your form class'}</Tag> : undefined}
              meta={
                <>
                  <span>{activeSession?.session?.name ?? classData.academicYear}</span>
                  {activeSession?.term && (
                    <>
                      <span aria-hidden>·</span>
                      <span>{activeSession.term.name}</span>
                    </>
                  )}
                  <span aria-hidden>·</span>
                  <span>
                    {classData.studentsCount || 0} student{(classData.studentsCount || 0) === 1 ? '' : 's'}
                  </span>
                  {lead && !isFormTeacher && classType !== 'TERTIARY' && (
                    <>
                      <span aria-hidden>·</span>
                      <span>
                        {leadLabel}{' '}
                        <span className="font-medium text-[var(--light-text-primary)] dark:text-white">
                          {lead.firstName} {lead.lastName}
                        </span>
                      </span>
                    </>
                  )}
                </>
              }
            />
          );
        })()}

        <SectionTabs
          ariaLabel="Class sections"
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            const url = new URL(window.location.href);
            url.searchParams.set('tab', tab);
            window.history.pushState({}, '', url);
          }}
          tabs={tabs
            .filter((tab) => tab.available)
            .map((tab) => ({
              key: tab.id,
              label: tab.label,
              icon: tab.icon,
            }))}
        />

        {/* Tab Content */}
        <TabPanel tabKey={activeTab}>
          <div className="mt-6">
            {activeTab === 'overview' && schoolId && (
              <TeacherClassOverview
                schoolId={schoolId}
                classId={classId}
                termId={activeSession?.term?.id}
                termName={activeSession?.term?.name}
                currentWeek={activeSession?.term?.currentWeek}
                studentsCount={classData.studentsCount || 0}
                isFormTeacher={!!isFormTeacher}
                assessments={assessments}
                nextTopic={nextCurriculumTopic}
                loadingTopic={isLoadingCurriculum}
                onTab={(tab) => {
                  setActiveTab(tab as typeof activeTab);
                  const url = new URL(window.location.href);
                  url.searchParams.set('tab', tab);
                  window.history.pushState({}, '', url);
                }}
              />
            )}

            {activeTab === 'register' && schoolId && classType !== 'TERTIARY' && (
              <RegisterSheet schoolId={schoolId} classArmId={classId} />
            )}

            {activeTab === 'timetable' && (
              <div className="space-y-6">
                {isLoadingActiveSession ? (
                  <div className="flex items-center justify-center py-20">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                  </div>
                ) : timetableTermId ? (
                  <ClassTimetableView
                    schoolId={schoolId!}
                    classId={classId}
                    termId={timetableTermId}
                    schoolType={effectiveSchoolType}
                    allTerms={timetableTerms}
                    selectedTermId={timetableTermId}
                    onTermChange={setSelectedTimetableTermId}
                    activeTermId={activeSession?.term?.id}
                    terminology={terminology}
                  />
                ) : (
                  <Card>
                    <CardContent className="pt-12 pb-12 text-center">
                      <Clock className="h-12 w-12 text-light-text-muted dark:text-dark-text-muted mx-auto mb-4" />
                      <p className="text-light-text-secondary dark:text-dark-text-secondary">
                        No active term found. Please select a term to view the timetable.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {/* Students Tab */}
            {activeTab === 'students' && (
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-light-text-primary dark:text-dark-text-primary">
                        Students ({filteredStudents.length})
                      </CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {isLoadingStudents ? (
                      <div className="flex items-center justify-center py-20">
                        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                      </div>
                    ) : filteredStudents.length === 0 ? (
                      <div className="text-center py-12">
                        <Users className="h-12 w-12 text-light-text-muted dark:text-dark-text-muted mx-auto mb-4" />
                        <p className="text-light-text-secondary dark:text-dark-text-secondary mb-4">
                          {searchQuery ? 'No students found matching your search.' : 'No students enrolled in this class yet.'}
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="mb-4">
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-light-text-muted dark:text-dark-text-muted" />
                            <Input
                              placeholder="Search students by name or student ID..."
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              className="pl-10"
                            />
                          </div>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full">
                            <thead>
                              <tr className="border-b border-light-border dark:border-dark-border">
                                <th className="text-left py-3 px-4 text-sm font-semibold text-light-text-secondary dark:text-dark-text-secondary">
                                  Name
                                </th>
                                <th className="text-left py-3 px-4 text-sm font-semibold text-light-text-secondary dark:text-dark-text-secondary">
                                  Student ID
                                </th>
                                <th className="text-left py-3 px-4 text-sm font-semibold text-light-text-secondary dark:text-dark-text-secondary">
                                  Date of Birth
                                </th>
                                <th className="text-left py-3 px-4 text-sm font-semibold text-light-text-secondary dark:text-dark-text-secondary">
                                  Status
                                </th>
                                <th className="text-left py-3 px-4 text-sm font-semibold text-light-text-secondary dark:text-dark-text-secondary">
                                  Actions
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredStudents.map((student: any, index: number) => (
                                <tr
                                  key={student.id}
                                  className="border-b border-light-border dark:border-dark-border hover:bg-gray-50 dark:hover:bg-[var(--dark-hover)] transition-colors"
                                >
                                  <td className="py-4 px-4">
                                    <div>
                                      <PersonHover kind="student" id={student.id}>
                                      <p className="font-medium text-light-text-primary dark:text-dark-text-primary">
                                        {student.firstName} {student.middleName ? `${student.middleName} ` : ''}{student.lastName}
                                      </p>
                                      </PersonHover>
                                      <LiveStatusBadge activity={student.currentActivity} size="sm" />
                                    </div>
                                  </td>

                                <td className="py-4 px-4 text-sm text-light-text-secondary dark:text-dark-text-secondary">
                                  {student.uid}
                                </td>
                                <td className="py-4 px-4 text-sm text-light-text-secondary dark:text-dark-text-secondary">
                                  {new Date(student.dateOfBirth).toLocaleDateString()}
                                </td>
                                <td className="py-4 px-4">
                                  <span
                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${!student.profileLocked
                                      ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                                      : 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400'
                                      }`}
                                  >
                                    {student.profileLocked ? 'Locked' : 'Active'}
                                  </span>
                                </td>
                                <td className="py-4 px-4">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => router.push(`/dashboard/teacher/students/${student.id}`)}
                                  >
                                    View
                                  </Button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Scores: the subjects this teacher scores in this class */}
          {(activeTab as TabType) === 'scores' && schoolId && (
            <ClassScoresTab schoolId={schoolId} termId={activeSession?.term?.id} armId={classId} />
          )}

          {/* Assessments Tab */}
          {(activeTab as TabType) === 'assessments' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-bold text-light-text-primary dark:text-dark-text-primary">
                  Assessments
                </h2>
                <div className="flex items-center gap-2">
                  {!isReadOnly && (
                    <Button onClick={() => router.push(`/dashboard/teacher/assessments/new?source=manual&classId=${classId}`)}>
                      <Plus className="h-4 w-4 mr-2" />
                      Create Assessment
                    </Button>
                  )}
                  <div className="relative" ref={termHistoryRef}>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Previous terms"
                      aria-haspopup="menu"
                      aria-expanded={showTermHistory}
                      className={cn(
                        'h-9 w-9 shrink-0',
                        (showTermHistory || viewingPastTerm) && 'border-blue-500 text-blue-600 dark:text-blue-400'
                      )}
                      onClick={() => setShowTermHistory((open) => !open)}
                    >
                      <History className="h-4 w-4" />
                    </Button>
                    {showTermHistory && (
                      <div
                        role="menu"
                        aria-label="Previous terms"
                        className="absolute right-0 top-full z-30 mt-2 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border border-light-border dark:border-dark-border bg-light-card dark:bg-dark-surface shadow-lg"
                      >
                        <div className="border-b border-light-border dark:border-dark-border px-3 py-2">
                          <p className="text-xs font-bold uppercase tracking-widest text-light-text-muted">Previous terms</p>
                        </div>
                        <div className="max-h-80 overflow-y-auto py-1">
                          {isLoadingTermHistory ? (
                            <div className="flex items-center justify-center gap-2 px-3 py-6 text-sm text-light-text-muted">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Loading terms
                            </div>
                          ) : previousAssessmentTerms.length === 0 ? (
                            <p className="px-3 py-6 text-sm text-light-text-muted">No previous terms yet.</p>
                          ) : (
                            previousAssessmentTerms.map((term) => {
                              const isSelected = term.id === viewingHistoryTermId;
                              return (
                                <button
                                  key={term.id}
                                  type="button"
                                  role="menuitem"
                                  className={cn(
                                    'flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-black/5 dark:hover:bg-white/5',
                                    isSelected && 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300'
                                  )}
                                  onClick={() => {
                                    setAssessmentTermFilter(term.id);
                                    setShowTermHistory(false);
                                  }}
                                >
                                  <span className="min-w-0">
                                    <span className="block truncate font-medium">{term.name}</span>
                                    <span className="block truncate text-xs text-light-text-muted">{term.sessionName}</span>
                                  </span>
                                  {isSelected && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                                </button>
                              );
                            })
                          )}
                        </div>
                        {viewingPastTerm && (
                          <div className="border-t border-light-border dark:border-dark-border p-2">
                            <button
                              type="button"
                              className="w-full rounded-md px-2 py-1.5 text-left text-sm font-medium text-light-text-secondary hover:bg-black/5 dark:text-dark-text-secondary dark:hover:bg-white/5"
                              onClick={() => {
                                setAssessmentTermFilter('');
                                setShowTermHistory(false);
                              }}
                            >
                              {currentTermId
                                ? `Back to ${activeSession?.term?.name || 'current term'}`
                                : 'Clear selection'}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {viewingPastTerm && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-light-border dark:border-dark-border bg-light-card dark:bg-dark-surface px-3 py-2">
                  <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                    Showing assessments from <span className="font-semibold text-light-text-primary dark:text-dark-text-primary">{selectedHistoryTerm?.name || 'a previous term'}</span>
                    {selectedHistoryTerm?.sessionName ? ` · ${selectedHistoryTerm.sessionName}` : ''}
                  </p>
                  <button
                    type="button"
                    className="text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
                    onClick={() => setAssessmentTermFilter('')}
                  >
                    {currentTermId ? 'Back to current term' : 'Clear selection'}
                  </button>
                </div>
              )}

              {(activeTermPending || isLoadingAssessments || (isFetchingAssessments && !tabAssessmentsResponse)) ? (
                <div className="flex justify-center py-20">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                </div>
              ) : !assessmentsTabTermId ? (
                <Card>
                  <CardContent className="py-20 text-center">
                    <FileText className="h-16 w-16 mx-auto mb-4 text-light-text-muted opacity-20" />
                    <p className="text-light-text-secondary dark:text-dark-text-secondary text-lg font-medium">No active term right now.</p>
                    <p className="text-sm text-light-text-muted mt-2">Open term history to view assessments from a previous term.</p>
                  </CardContent>
                </Card>
              ) : tabAssessments.length === 0 ? (
                <Card>
                  <CardContent className="py-20 text-center">
                    <FileText className="h-16 w-16 mx-auto mb-4 text-light-text-muted opacity-20" />
                    <p className="text-light-text-secondary dark:text-dark-text-secondary text-lg font-medium">
                      {viewingPastTerm
                        ? `No assessments were created for ${selectedHistoryTerm?.name || 'this term'}.`
                        : 'No assessments found for this term.'}
                    </p>
                    {!viewingPastTerm && (
                      <p className="text-sm text-light-text-muted mt-2 mb-6">Create your first assessment or use AI to generate one.</p>
                    )}
                    {!viewingPastTerm && !isReadOnly && (
                      <Button variant="outline" onClick={() => router.push(`/dashboard/teacher/assessments/new?source=manual&classId=${classId}`)}>
                        <Plus className="h-4 w-4 mr-2" /> Create First Assessment
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-8">
                  {Object.entries(
                    tabAssessments.reduce((groups: any, assessment) => {
                      const date = new Date(assessment.createdAt);
                      const month = date.toLocaleString('default', { month: 'long', year: 'numeric' });
                      if (!groups[month]) groups[month] = [];
                      groups[month].push(assessment);
                      return groups;
                    }, {})
                  ).map(([month, monthAssessments]: [string, any]) => (
                    <div key={month} className="space-y-4">
                      <div className="flex items-center gap-4">
                        <span className="text-xs font-bold uppercase tracking-widest text-light-text-muted">{month}</span>
                        <div className="h-[1px] flex-1 bg-light-border dark:bg-dark-border opacity-50" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {monthAssessments.map((assessment: Assessment) => (
                          <Card
                            key={assessment.id}
                            className="group relative hover:shadow-lg transition-all duration-300 overflow-hidden cursor-pointer border-light-border dark:border-dark-border"
                            onClick={() => router.push(`/dashboard/teacher/assessments/${assessment.id}`)}
                          >
                            <CardHeader className="pb-2 pt-5">
                              <div className="flex justify-between items-start">
                                <span className={`font-bold uppercase tracking-wider px-2 py-0.5 rounded ${assessment.type === 'EXAM' ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' :
                                    assessment.type === 'QUIZ' ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' :
                                      'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400'
                                  }`} style={{ fontSize: 'var(--text-tiny)' }}>
                                  {assessment.type}
                                </span>
                                <div className="flex items-center gap-2">
                                  <span className={`font-bold uppercase tracking-wider ${assessment.status === 'PUBLISHED' ? 'text-green-500' : 'text-amber-500'
                                    }`} style={{ fontSize: 'var(--text-tiny)' }}>
                                    {assessment.status}
                                  </span>
                                  {!isReadOnly && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setAssessmentToDelete(assessment);
                                        setShowDeleteAssessmentModal(true);
                                      }}
                                      className="p-1.5 rounded-full hover:bg-red-50 dark:hover:bg-red-900/20 text-light-text-muted hover:text-red-600 transition-colors opacity-0 group-hover:opacity-100"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                              <CardTitle className="mt-2 group-hover:text-blue-600 transition-colors truncate" style={{ fontSize: 'var(--text-card-title)' }}>{assessment.title}</CardTitle>
                              <p className="text-light-text-muted flex items-center gap-1 font-medium" style={{ fontSize: 'var(--text-tiny)' }}>
                                <Calendar className="h-3 w-3" />
                                {new Date(assessment.createdAt).toLocaleDateString()}
                              </p>
                            </CardHeader>
                            <CardContent>
                              <p className="text-light-text-secondary dark:text-dark-text-secondary line-clamp-2 mb-4 h-8" style={{ fontSize: 'var(--text-small)' }}>
                                {assessment.description || 'No description provided.'}
                              </p>
                              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-light-border dark:border-dark-border">
                                <div className="space-y-0.5">
                                  <p className="text-light-text-muted uppercase tracking-tighter" style={{ fontSize: 'var(--text-tiny)' }}>Submissions</p>
                                  <p className="font-bold" style={{ fontSize: 'var(--text-body)' }}>{assessment._count?.submissions || 0}</p>
                                </div>
                                <div className="space-y-0.5 text-right">
                                  <p className="text-light-text-muted uppercase tracking-tighter" style={{ fontSize: 'var(--text-tiny)' }}>Max Score</p>
                                  <p className="font-bold" style={{ fontSize: 'var(--text-body)' }}>{assessment.maxScore}</p>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Resources Tab */}

          {(activeTab as TabType) === 'resources' && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-light-text-primary dark:text-dark-text-primary">
                      Class Resources
                    </CardTitle>
                    {!isReadOnly && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setShowUploadResourceModal(true)}
                      >
                        <Upload className="h-4 w-4 mr-2" />
                        Upload Resource
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {isLoadingResources ? (
                    <div className="flex items-center justify-center py-12">
                      <Loader2 className="h-8 w-8 text-light-text-muted dark:text-dark-text-muted animate-spin" />
                    </div>
                  ) : resources.length > 0 ? (
                    <div className="space-y-4">
                      {resources.map((resource: any) => (
                        <FadeInUp key={resource.id} from={{ opacity: 0, y: 10 }} to={{ opacity: 1, y: 0 }} duration={0.4} className="p-4 border border-light-border dark:border-dark-border rounded-lg hover:border-blue-500 dark:hover:border-blue-500 transition-colors bg-light-card dark:bg-dark-surface">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4 flex-1 min-w-0">
                              <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                                <FileText className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <h4 className="font-semibold text-light-text-primary dark:text-dark-text-primary truncate">
                                  {resource.name}
                                </h4>
                                {resource.description && (
                                  <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary mt-1 line-clamp-2">
                                    {resource.description}
                                  </p>
                                )}
                                <div className="flex items-center gap-4 mt-2 text-xs text-light-text-muted dark:text-dark-text-muted">
                                  <span>{resource.fileType || 'Document'}</span>
                                  {resource.fileSize && (
                                    <span>
                                      {(resource.fileSize / 1024 / 1024).toFixed(2)} MB
                                    </span>
                                  )}
                                  {resource.createdAt && (
                                    <span>
                                      {new Date(resource.createdAt).toLocaleDateString()}
                                    </span>
                                  )}
                                  {resource.uploadedByName && (
                                    <span className="text-light-text-secondary dark:text-dark-text-secondary">
                                      By {resource.uploadedByName}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 ml-4">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  if (!schoolId || !classId) return;
                                  const downloadUrl = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api'}/schools/${schoolId}/classes/${classId}/resources/${resource.id}/download`;
                                  const token = typeof window !== 'undefined' ? (localStorage.getItem('token') || localStorage.getItem('accessToken')) : null;

                                  fetch(downloadUrl, {
                                    headers: token ? { Authorization: `Bearer ${token}` } : {},
                                  })
                                    .then((response) => response.blob())
                                    .then((blob) => {
                                      safeDownload(blob, resource.name);
                                    })
                                    .catch((error) => {
                                      toast.error('Failed to download resource');
                                      console.error('Download error:', error);
                                    });
                                }}
                              >
                                <Download className="h-4 w-4 mr-2" />
                                Download
                              </Button>
                              {!isReadOnly && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleDeleteResource(resource.id)}
                                  disabled={isDeletingResource}
                                  className="text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300"
                                >
                                  {isDeletingResource ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    'Delete'
                                  )}
                                </Button>
                              )}
                            </div>
                          </div>
                        </FadeInUp>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12">
                      <FileText className="h-12 w-12 text-light-text-muted dark:text-dark-text-muted mx-auto mb-4" />
                      <p className="text-light-text-secondary dark:text-dark-text-secondary mb-4">
                        No resources uploaded yet.
                      </p>
                      <p className="text-sm text-light-text-muted dark:text-dark-text-muted mb-4">
                        Upload documents, spreadsheets, and other files for your students.
                      </p>
                      {!isReadOnly && (
                        <Button
                          variant="primary"
                          onClick={() => setShowUploadResourceModal(true)}
                        >
                          <Upload className="h-4 w-4 mr-2" />
                          Upload Your First Resource
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}


          {/* Class results: the form teacher checks the class before release */}
          {(activeTab as TabType) === 'reports' && isFormTeacher && schoolId && (
            <ClassScoresTab schoolId={schoolId} termId={activeSession?.term?.id} armId={classId} mode="class" />
          )}

          {/* Scheme of Work Tab */}
          {(activeTab as TabType) === 'scheme-of-work' && schoolId && (
            <SchemeOfWorkView
              schoolId={schoolId}
              classId={classId}
              role="TEACHER"
              terminology={terminology}
              isReadOnly={isReadOnly}
              schoolType={
                classData?.type === 'PRIMARY' ||
                classData?.type === 'SECONDARY' ||
                classData?.type === 'TERTIARY'
                  ? classData.type
                  : null
              }
            />
          )}

          {/* Curriculum Tab — commented out; Scheme of Work covers weekly delivery */}
          {/* {(activeTab as TabType) === 'curriculum' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-light-text-primary dark:text-dark-text-primary">
                    Curriculum {terminology.courses}
                  </h2>
                  {curriculumResponse?.data?.subject && (
                    <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary mt-1">
                      {curriculumResponse.data.subject}
                      {curriculumResponse.data.termName ? ` · ${curriculumResponse.data.termName}` : ''}
                    </p>
                  )}
                </div>
                {!isReadOnly && (
                  <Button variant="outline" size="sm" onClick={() => refetchCurriculum()}>
                    <RefreshCw className="h-4 w-4 mr-2 text-blue-500" />
                    Sync Curriculum
                  </Button>
                )}
              </div>
              
              {isLoadingCurriculum ? (
                <div className="flex justify-center py-20">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                </div>
              ) : !curriculumResponse?.data?.items || curriculumResponse.data.items.length === 0 ? (
                <Card>
                  <CardContent className="py-20 text-center">
                    <BookOpen className="h-16 w-16 mx-auto mb-4 text-light-text-muted opacity-20" />
                    <h3 className="text-lg font-bold">No Curriculum Found</h3>
                    <p className="text-light-text-secondary dark:text-dark-text-secondary mt-2">
                      The curriculum for this subject hasn't been set up yet.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {curriculumResponse.data.items.map((item: any, idx: number) => (
                    <Card key={idx} className={cn(
                      "transition-all",
                      item.status === 'COMPLETED' ? "opacity-75 bg-gray-50 dark:bg-dark-surface/50" : ""
                    )}>
                      <CardContent className="p-5 flex items-start gap-4">
                        <div className={cn(
                          "w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm",
                          item.status === 'COMPLETED' ? "bg-green-100 text-green-600" : 
                          item.status === 'IN_PROGRESS' ? "bg-blue-100 text-blue-600" : "bg-gray-100 text-gray-600"
                        )}>
                          {item.weekNumber || (idx + 1)}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-bold text-light-text-primary dark:text-dark-text-primary">{item.topic}</h4>
                            {item.status === 'COMPLETED' && <CheckCircle2 className="h-4 w-4 text-green-500" />}
                          </div>
                          {item.subTopics && item.subTopics.length > 0 && (
                            <ul className="mt-2 space-y-1">
                              {item.subTopics.map((sub: string, sIdx: number) => (
                                <li key={sIdx} className="text-xs text-light-text-secondary dark:text-dark-text-secondary flex items-center gap-2">
                                  <div className="w-1 h-1 rounded-full bg-light-text-muted" />
                                  {sub}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <Badge variant={
                          item.status === 'COMPLETED' ? 'success' : 
                          item.status === 'IN_PROGRESS' ? 'info' : 'outline'
                        }>
                          {item.status}
                        </Badge>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )} */}

          </div>
        </TabPanel>

      {/* Modals */}
      <ConfirmModal
        isOpen={showDeleteAssessmentModal}
        onClose={() => {
          setShowDeleteAssessmentModal(false);
          setAssessmentToDelete(null);
        }}
        onConfirm={handleDeleteAssessment}
        title="Delete Assessment"
        message={`Are you sure you want to delete "${assessmentToDelete?.title}"? This action cannot be undone and will be blocked if students have already submitted answers.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        isLoading={isDeletingAssessment}
      />

      {/* Upload Resource Modal */}
      {showUploadResourceModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <FadeInUp from={{ opacity: 0, scale: 0.95 }} to={{ opacity: 1, scale: 1 }} duration={0.25} className="bg-light-card dark:bg-dark-surface rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="font-bold text-light-text-primary dark:text-dark-text-primary" style={{ fontSize: 'var(--text-stat-value)' }}>
                  Upload Resource
                </h2>
                <button
                  onClick={() => {
                    setShowUploadResourceModal(false);
                    setSelectedFile(null);
                    setResourceDescription('');
                  }}
                  className="text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary"
                >
                  <XCircle className="h-6 w-6" />
                </button>
              </div>

              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-sm font-medium text-light-text-primary dark:text-dark-text-primary mb-2">
                    Select File <span className="text-red-500">*</span>
                  </label>
                  <div className="border-2 border-dashed border-light-border dark:border-dark-border rounded-lg p-6 text-center hover:border-blue-500 dark:hover:border-blue-500 transition-colors">
                    <input
                      type="file"
                      id="file-upload"
                      className="hidden"
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setSelectedFile(file);
                        }
                      }}
                    />
                    <label
                      htmlFor="file-upload"
                      className="cursor-pointer flex flex-col items-center"
                    >
                      <Upload className="h-8 w-8 text-light-text-muted dark:text-dark-text-muted mb-2" />
                      <span className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                        {selectedFile ? selectedFile.name : 'Click to upload or drag and drop'}
                      </span>
                      <span className="text-xs text-light-text-muted dark:text-dark-text-muted mt-1">
                        PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT, CSV (Max 50MB)
                      </span>
                    </label>
                  </div>
                  {selectedFile && (
                    <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary mt-2">
                      Selected: {selectedFile.name} ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-light-text-primary dark:text-dark-text-primary mb-2">
                    Description (Optional)
                  </label>
                  <Input
                    placeholder="Add a description for this resource..."
                    value={resourceDescription}
                    onChange={(e) => setResourceDescription(e.target.value)}
                    className="w-full"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setShowUploadResourceModal(false);
                    setSelectedFile(null);
                    setResourceDescription('');
                  }}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={async () => {
                    await handleUpload();
                    setShowUploadResourceModal(false);
                  }}
                  disabled={isUploadingResource || !selectedFile}
                >
                  {isUploadingResource ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4 mr-2" />
                      Upload Resource
                    </>
                  )}
                </Button>
              </div>
            </div>
          </FadeInUp>
        </div>
      )}

      {schoolId && classData ? (
        <LoisFocus
          context={{
            type: 'class',
            schoolId,
            classArmId: classId,
            classId,
            label: classData.name,
          }}
        />
      ) : null}
      </div>
    </ProtectedRoute>
  );
}

// Class Timetable View Component
function ClassTimetableView({
  schoolId,
  classId,
  termId,
  schoolType,
  allTerms,
  selectedTermId,
  onTermChange,
  activeTermId,
  terminology,
}: {
  schoolId: string;
  classId: string;
  termId: string;
  schoolType: 'PRIMARY' | 'SECONDARY' | 'TERTIARY' | null;
  allTerms?: Array<{ id: string; name: string; sessionName: string }>;
  selectedTermId?: string;
  onTermChange?: (termId: string) => void;
  activeTermId?: string;
  terminology?: any;
}) {
  const { data: timetableResponse, isLoading } = useGetTimetableForClassQuery(
    {
      schoolId,
      classId,
      termId,
    },
    { skip: !schoolId || !classId || !termId }
  );

  const timetable = timetableResponse?.data || [];

  if (isLoading) {
    return (
      <Card>
        <CardContent className="pt-12 pb-12 text-center">
          <Loader2 className="h-8 w-8 text-light-text-muted dark:text-dark-text-muted mx-auto mb-4 animate-spin" />
          <p className="text-light-text-secondary dark:text-dark-text-secondary">Loading timetable...</p>
        </CardContent>
      </Card>
    );
  }

  if (timetable.length === 0) {
    return (
      <Card>
        <CardContent className="pt-12 pb-12 text-center">
          <Clock className="h-12 w-12 text-light-text-muted dark:text-dark-text-muted mx-auto mb-4" />
          <p className="text-light-text-secondary dark:text-dark-text-secondary">
            No timetable periods found for this class.
          </p>
          <p className="text-sm text-light-text-muted dark:text-dark-text-muted mt-2">
            The timetable will appear here once periods are assigned by the administrator.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <TeacherTimetableGrid
      timetable={timetable}
      schoolType={schoolType}
      isLoading={false}
      allTerms={allTerms}
      selectedTermId={selectedTermId}
      onTermChange={onTermChange}
      activeTermId={activeTermId}
      terminology={terminology}
    />
  );
}