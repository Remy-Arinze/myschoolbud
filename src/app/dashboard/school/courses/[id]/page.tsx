'use client';

import { PersonHover } from '@/components/people/PersonHover';
import { TimetableWeekView } from '@/components/timetable/TimetableBuilder';
import { HelpVideoButton } from '@/components/ui/HelpVideoButton';
import { useState, useMemo, useEffect, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FadeInUp } from '@/components/ui/FadeInUp';
import {
  Users,
  Plus,
  Trash2,
  Calendar,
  GraduationCap,
  Loader2,
  AlertCircle,
  FileText,
  Clock,
  Upload,
  Download,
  File,
  ListOrdered,
  ArrowLeft,
  Edit,
  LayoutDashboard,
  ClipboardCheck,
  ClipboardList,
} from 'lucide-react';
import { 
  StudentReassignModal, 
  StudentAssignToClassModal,
  StudentAdmissionModal 
} from '@/components/modals';
import { EmptyStateIcon } from '@/components/ui/EmptyStateIcon';
import {
  schoolAdminApi,
  useGetMySchoolQuery,
  useGetClassByIdQuery,
  useRemoveTeacherFromClassMutation,
  useGetClassResourcesQuery,
  useUploadClassResourceMutation,
  useDeleteClassResourceMutation,
  useGetActiveSessionQuery,
  useGetTimetableForClassQuery,
  useGetClassStudentsQuery,
  useSaveTeachingChangesMutation,
  useUpdateClassMutation,
  ClassTeacher,
  ClassResource,
  TimetablePeriod,
  StudentWithEnrollment,
} from '@/lib/store/api/schoolAdminApi';
import { useSchoolType } from '@/hooks/useSchoolType';
import { getTerminology } from '@/lib/utils/terminology';
import { AssignTeacherToClassModal } from '@/components/modals/AssignTeacherToClassModal';
import { EditClassModal } from '@/components/modals/EditClassModal';
import { ClassTeachingPanel } from '@/components/classes/ClassTeachingPanel';
import { ClassHubOverview } from '@/components/classes/ClassHubOverview';
import { RegisterSheet } from '@/components/attendance/RegisterSheet';
import { ClassResults } from '@/components/results/ClassResults';
import { Notice } from '@/components/results/kit';
import { useGetClassTeachingQuery } from '@/lib/store/api/classesApi';
import { FileUploadModal } from '@/components/modals/FileUploadModal';
import { ShareRegistrationLinkModal } from '@/components/modals/ShareRegistrationLinkModal';
import { ConfirmModal } from '@/components/ui/Modal';
import { BackButton } from '@/components/ui/BackButton';
import { SubjectCurriculumList } from '@/components/curriculum';
import { LoisFocus } from '@/components/ai/LoisFocus';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';
import { ViewToggle } from '@/components/ui/ViewToggle';
import { SectionTabs, TabPanel } from '@/components/ui/SectionTabs';

type TabType = 'overview' | 'students' | 'teachers' | 'register' | 'timetable' | 'results' | 'resources' | 'curriculum';

const CLASS_DETAIL_TABS: TabType[] = ['overview', 'students', 'teachers', 'register', 'timetable', 'results', 'resources', 'curriculum'];

function parseClassDetailTab(value: string | null): TabType | null {
  if (value && CLASS_DETAIL_TABS.includes(value as TabType)) return value as TabType;
  return null;
}


function classLevelNumber(classLevel?: string | null, name?: string | null): string | null {
  const source = classLevel || name || '';
  const match = source.match(/\d+/);
  return match?.[0] ?? null;
}

export default function ClassDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const classId = params.id as string;
  const tabFromUrl = parseClassDetailTab(searchParams.get('tab'));
  const [activeTab, setActiveTab] = useState<TabType>(tabFromUrl ?? 'overview');
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [removeModal, setRemoveModal] = useState<{
    isOpen: boolean;
    teacher: ClassTeacher | null;
  }>({
    isOpen: false,
    teacher: null,
  });
  const [deleteResourceModal, setDeleteResourceModal] = useState<{
    isOpen: boolean;
    resource: ClassResource | null;
  }>({
    isOpen: false,
    resource: null,
  });
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [reassignModalStudent, setReassignModalStudent] = useState<{
    id: string;
    firstName: string;
    lastName: string;
    currentLevel: string;
    enrollmentId: string;
    academicYear: string;
  } | null>(null);
  const [studentsView, setStudentsView] = useState<'list' | 'grid'>('grid');
  const [studentsPage, setStudentsPage] = useState(1);

  // Get school ID and type
  const { data: schoolResponse, isLoading: isLoadingSchool } = useGetMySchoolQuery();
  const schoolId = schoolResponse?.data?.id;
  const schoolName = schoolResponse?.data?.name;
  const { currentType: schoolType } = useSchoolType();
  const registrationLink =
    schoolId && typeof window !== 'undefined'
      ? `${window.location.origin}/apply`
      : '';

  // Get class data first (to know the school type for session query)
  const {
    data: classResponse,
    isLoading,
    error,
    refetch: refetchClass,
  } = useGetClassByIdQuery(
    { schoolId: schoolId!, classId },
    { skip: !schoolId || !classId }
  );

  const classData = classResponse?.data;
  const sessionSchoolType = classData?.type || schoolType || undefined;
  const terminology = getTerminology(classData?.type || schoolType || 'SECONDARY');

  const prefetchStudents = schoolAdminApi.usePrefetch('getClassStudents');
  const prefetchTimetable = schoolAdminApi.usePrefetch('getTimetableForClass');
  const prefetchResources = schoolAdminApi.usePrefetch('getClassResources');
  const prefetchSchemes = schoolAdminApi.usePrefetch('getSchemesSummary');

  // Leave this class if the sidebar school type no longer matches it
  useEffect(() => {
    if (!classData?.type || !schoolType) return;
    if (classData.type !== schoolType) {
      router.replace('/dashboard/school/courses');
    }
  }, [classData?.type, schoolType, router]);

  useEffect(() => {
    setActiveTab(tabFromUrl ?? 'overview');
  }, [tabFromUrl]);

  const handleTabChange = useCallback(
    (tab: TabType) => {
      setActiveTab(tab);
      const next = new URLSearchParams(searchParams.toString());
      next.set('tab', tab);
      router.replace(`/dashboard/school/courses/${classId}?${next.toString()}`, { scroll: false });
    },
    [searchParams, router, classId],
  );

  const [showStudentAssignModal, setShowStudentAssignModal] = useState(false);
  const [showStudentAdmissionModal, setShowStudentAdmissionModal] = useState(false);
  const [showRegistrationLinkModal, setShowRegistrationLinkModal] = useState(false);

  // Get active session for timetable — use the sidebar type immediately so
  // teachers / timetable / curriculum do not wait on getClassById.
  const { data: sessionResponse } = useGetActiveSessionQuery(
    { schoolId: schoolId!, schoolType: sessionSchoolType },
    { skip: !schoolId || !sessionSchoolType }
  );
  const activeSession = sessionResponse?.data;
  const activeTerm = activeSession?.term;

  useEffect(() => {
    if (!schoolId || !classId) return;
    prefetchStudents({ schoolId, classId });
    if (activeTerm?.id) {
      prefetchTimetable({ schoolId, classId, termId: activeTerm.id });
    }
    if (classData?.classLevelId && activeTerm?.id) {
      prefetchSchemes({
        schoolId,
        classLevelId: classData.classLevelId,
        termId: activeTerm.id,
      });
    }
  }, [
    schoolId,
    classId,
    activeTerm?.id,
    classData?.classLevelId,
    prefetchStudents,
    prefetchTimetable,
    prefetchSchemes,
  ]);

  const handleTabHover = useCallback(
    (tab: TabType) => {
      if (!schoolId || !classId) return;
      if (tab === 'students') {
        prefetchStudents({ schoolId, classId });
      }
      if (tab === 'timetable' && activeTerm?.id) {
        prefetchTimetable({ schoolId, classId, termId: activeTerm.id });
      }
      if (tab === 'resources') {
        prefetchResources({ schoolId, classId });
      }
      if (tab === 'curriculum' && classData?.classLevelId && activeTerm?.id) {
        prefetchSchemes({
          schoolId,
          classLevelId: classData.classLevelId,
          termId: activeTerm.id,
        });
      }
    },
    [
      schoolId,
      classId,
      activeTerm?.id,
      classData?.classLevelId,
      prefetchStudents,
      prefetchTimetable,
      prefetchResources,
      prefetchSchemes,
    ],
  );

  // Build tabs array - include Teachers tab only for SECONDARY schools
  // Must be defined before early returns to follow React hooks rules
  const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = useMemo(() => {
    const school = classData?.type === 'SECONDARY' || classData?.type === 'PRIMARY';
    const baseTabs: { id: TabType; label: string; icon: React.ReactNode }[] = [];
    // A Primary/Secondary class opens on how it is doing; its register and results sit beside it
    if (school) baseTabs.push({ id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> });
    baseTabs.push({ id: 'students', label: 'Students', icon: <Users className="h-4 w-4" /> });
    if (school) {
      baseTabs.push(
        { id: 'teachers', label: 'Teachers', icon: <GraduationCap className="h-4 w-4" /> },
        { id: 'register', label: 'Register', icon: <ClipboardCheck className="h-4 w-4" /> },
      );
    }
    baseTabs.push({ id: 'timetable', label: 'Timetable', icon: <Calendar className="h-4 w-4" /> });
    if (school) baseTabs.push({ id: 'results', label: 'Results', icon: <ClipboardList className="h-4 w-4" /> });
    baseTabs.push(
      { id: 'resources', label: 'Resources', icon: <FileText className="h-4 w-4" /> },
      { id: 'curriculum', label: 'Curriculum', icon: <ListOrdered className="h-4 w-4" /> }
    );

    return baseTabs;
  }, [classData?.type]);

  // Tertiary courses have no Overview, Register or Results: open on Students there
  useEffect(() => {
    if (classData && !tabs.some((t) => t.id === activeTab)) setActiveTab('students');
  }, [classData, tabs, activeTab]);

  // Get class resources
  const { data: resourcesResponse, isLoading: isLoadingResources } = useGetClassResourcesQuery(
    { schoolId: schoolId!, classId },
    { skip: !schoolId || !classId || activeTab !== 'resources' }
  );
  const resources = resourcesResponse?.data || [];

  // Get timetable (also needed for SECONDARY Teachers tab)
  const shouldFetchTimetable = activeTab === 'timetable';
  const { data: timetableResponse, isLoading: isLoadingTimetable } = useGetTimetableForClassQuery(
    { schoolId: schoolId!, classId, termId: activeTerm?.id || '' },
    { skip: !schoolId || !classId || !activeTerm?.id || !shouldFetchTimetable }
  );
  const timetable = timetableResponse?.data || [];

  // Who teaches the class: the same record as the who-teaches board (Primary/Secondary arms)
  const isArm = classData?.type === 'PRIMARY' || classData?.type === 'SECONDARY';
  const { data: teachingResponse } = useGetClassTeachingQuery(
    { schoolId: schoolId!, classId },
    { skip: !schoolId || !classId || !isArm }
  );
  const formTeacher = teachingResponse?.data?.formTeacher ?? null;
  const [saveTeaching, { isLoading: isSavingTeaching }] = useSaveTeachingChangesMutation();
  const [confirmRemoveForm, setConfirmRemoveForm] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [updateClass, { isLoading: isRenaming }] = useUpdateClassMutation();

  // Get students in class
  const { data: studentsResponse, isLoading: isLoadingStudents } = useGetClassStudentsQuery(
    { schoolId: schoolId!, classId },
    { skip: !schoolId || !classId || activeTab !== 'students' }
  );
  // Dedupe by student id — API may historically return one row per term enrollment
  const students = useMemo(() => {
    const items = studentsResponse?.data || [];
    const seen = new Set<string>();
    return items.filter((s) => {
      if (!s?.id || seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    });
  }, [studentsResponse?.data]);

  // Mutations
  const [removeTeacher, { isLoading: isRemoving }] = useRemoveTeacherFromClassMutation();
  const [uploadResource, { isLoading: isUploading }] = useUploadClassResourceMutation();
  const [deleteResource, { isLoading: isDeletingResource }] = useDeleteClassResourceMutation();

  const handleRemoveTeacher = async () => {
    if (!removeModal.teacher || !schoolId) return;

    try {
      await removeTeacher({
        schoolId,
        classId,
        teacherId: removeModal.teacher.teacherId,
        subject: removeModal.teacher.subject || undefined,
      }).unwrap();

      toast.success(
        `${removeModal.teacher.firstName} ${removeModal.teacher.lastName} removed from ${classData?.name}`
      );
      setRemoveModal({ isOpen: false, teacher: null });
      refetchClass();
    } catch (error: any) {
      toast.error(error?.data?.message || 'Failed to remove teacher');
    }
  };

  const handleRemoveFormTeacher = async () => {
    if (!schoolId || !classData || !isArm) return;
    try {
      await saveTeaching({
        schoolId,
        schoolType: classData.type as 'PRIMARY' | 'SECONDARY',
        changes: [],
        classTeachers: [{ classArmId: classId, teacherId: null }],
      }).unwrap();
      toast.success(`${formTeacher?.name ?? 'Teacher'} is no longer ${classData.type === 'PRIMARY' ? 'class' : 'form'} teacher of ${classData.name}`);
      setConfirmRemoveForm(false);
    } catch (error: any) {
      toast.error(error?.data?.message || 'Couldn’t remove the teacher');
    }
  };

  const handleRename = async (newName: string) => {
    if (!schoolId) return;
    await updateClass({ schoolId, classId, classData: { name: newName } }).unwrap();
    toast.success('Class renamed');
    setRenaming(false);
    refetchClass();
  };

  const handleFileUpload = async (file: File, description?: string) => {
    if (!schoolId) throw new Error('School not found');

    await uploadResource({
      schoolId,
      classId,
      file,
      description: description || file.name,
    }).unwrap();
    toast.success('Resource uploaded successfully');
  };

  const handleDeleteResource = async () => {
    if (!deleteResourceModal.resource || !schoolId) return;

    try {
      await deleteResource({
        schoolId,
        classId,
        resourceId: deleteResourceModal.resource.id,
      }).unwrap();
      toast.success('Resource deleted successfully');
      setDeleteResourceModal({ isOpen: false, resource: null });
    } catch (error: any) {
      toast.error(error?.data?.message || 'Failed to delete resource');
    }
  };


  // Loading state
  if ((isLoading || isLoadingSchool) && !classData) {
    return (
      <ProtectedRoute roles={['SCHOOL_ADMIN']}>
        <div className="flex flex-col items-center justify-center min-h-[60vh]">
          <Loader2 className="h-10 w-10 animate-spin text-blue-600 mb-4" />
          <p className="text-light-text-secondary dark:text-dark-text-secondary font-medium animate-pulse">
            Loading class details...
          </p>
        </div>
      </ProtectedRoute>
    );
  }

  // Error state
  if (error || !classData) {
    return (
      <ProtectedRoute roles={['SCHOOL_ADMIN']}>
        <div className="p-6">
          <div className="flex items-center gap-2 text-red-600 dark:text-red-400 mb-4">
            <AlertCircle className="h-5 w-5" />
            <span>Class not found</span>
          </div>
          <BackButton fallbackUrl="/dashboard/school/courses" />
        </div>
      </ProtectedRoute>
    );
  }

  const pageSizeList = 12;
  const pageSizeGrid = 9; // 3 columns * 3 rows
  const pageSize = studentsView === 'grid' ? pageSizeGrid : pageSizeList;
  const totalPages = Math.max(1, Math.ceil((students?.length || 0) / pageSize));
  const paginatedStudents = students.slice((studentsPage - 1) * pageSize, studentsPage * pageSize);
  const classNumber = classLevelNumber(classData.classLevel, classData.name);

  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <div className="space-y-6">
        {schoolId && classData && (
          <LoisFocus
            context={{
              type: activeTab === 'curriculum' ? 'scheme' : activeTab === 'timetable' ? 'timetable' : 'class',
              schoolId,
              classId,
              label: classData.name,
              path: `/dashboard/school/courses/${classId}`,
            }}
          />
        )}
        {/* Header */}
        <div className="space-y-6">
          {/* Back Button */}
          <Link
            href="/dashboard/school/courses"
            className="inline-flex items-center gap-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary transition-colors"
            style={{ fontSize: 'var(--text-body)' }}
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Classes
          </Link>

          {/* Class Header */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-3xl font-semibold tracking-tight text-[var(--light-text-primary)] dark:text-white" style={{ fontFamily: 'var(--font-heading)' }}>
                  {classData.name}
                </h1>
                {!classData.isActive && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">Inactive</span>
                )}
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
                <span>{activeSession?.session?.name ?? classData.academicYear}</span>
                <span aria-hidden>·</span>
                <span>
                  {classData.studentsCount || 0} student{(classData.studentsCount || 0) === 1 ? '' : 's'}
                </span>
                <span aria-hidden>·</span>
                {isArm ? (
                  formTeacher ? (
                    <span>
                      {classData.type === 'PRIMARY' ? 'Class teacher' : 'Form teacher'}{' '}
                      <Link href={`/dashboard/school/staff/${formTeacher.id}`} className="font-medium text-[var(--light-text-primary)] hover:text-[var(--agora-blue)] dark:text-white">
                        {formTeacher.name}
                      </Link>
                    </span>
                  ) : (
                    <button type="button" onClick={() => handleTabChange('teachers')} className="text-rose-600 hover:underline dark:text-rose-300">
                      No {classData.type === 'PRIMARY' ? 'class' : 'form'} teacher yet
                    </button>
                  )
                ) : (
                  <span>
                    {classData.teachers.length} lecturer{classData.teachers.length === 1 ? '' : 's'}
                  </span>
                )}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <HelpVideoButton tutorial="class-detail" />
              <PermissionGate resource={PermissionResource.CLASSES} type={PermissionType.WRITE}>
                <Button variant="outline" size="sm" onClick={() => setRenaming(true)}>
                  <Edit className="mr-1.5 h-3.5 w-3.5" /> Rename
                </Button>
              </PermissionGate>
            </div>
          </div>
        </div>

        <SectionTabs
          ariaLabel="Class sections"
          activeTab={activeTab}
          onTabChange={handleTabChange}
          onTabHover={handleTabHover}
          tabs={tabs.map((tab) => ({
            key: tab.id,
            label: tab.label,
            icon: tab.icon,
          }))}
          trailing={
            activeTab === 'students' ? (
              <ViewToggle
                value={studentsView}
                onChange={(mode) => {
                  setStudentsView(mode);
                  setStudentsPage(1);
                }}
              />
            ) : undefined
          }
        />

        {/* Tab Content */}
        <TabPanel tabKey={activeTab} className="min-h-[400px]">
          {/* Students Tab */}
          {activeTab === 'students' && (
            <div className="space-y-4">
              {/* Section Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-light-text-muted dark:text-dark-text-muted uppercase tracking-wider" style={{ fontSize: 'var(--text-small)' }}>
                    Students in Class
                  </p>
                </div>
                <PermissionGate resource={PermissionResource.STUDENTS} type={PermissionType.WRITE}>
                  <div className="flex gap-2">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 text-xs border border-light-border dark:border-dark-border"
                      onClick={() => setShowStudentAssignModal(true)}
                    >
                      Assign Existing
                    </Button>
                    <Button 
                      variant="primary" 
                      size="sm" 
                      className="h-8 text-xs"
                      onClick={() => setShowStudentAdmissionModal(true)}
                    >
                      <Plus className="h-3 w-3 mr-1" />
                      Admit New
                    </Button>
                  </div>
                </PermissionGate>
              </div>

              {/* Content */}
              {isLoadingStudents ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-600 dark:text-blue-400" />
                </div>
              ) : students.length === 0 ? (
                <Card>
                  <CardContent className="py-16 text-center">
                    <EmptyStateIcon type="person_outline" />
                    <p className="font-medium text-light-text-primary dark:text-dark-text-primary mb-2" style={{ fontSize: 'var(--text-card-title)' }}>
                      No students enrolled yet
                    </p>
                    <p className="text-light-text-secondary dark:text-dark-text-secondary mb-6 max-w-md mx-auto" style={{ fontSize: 'var(--text-body)' }}>
                      This class is currently empty. Start by adding new students directly to this class.
                    </p>
                  </CardContent>
                </Card>
              ) : studentsView === 'list' ? (
                <Card>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-light-border dark:border-dark-border">
                            <th className="text-left py-3 px-4 font-semibold text-light-text-muted dark:text-dark-text-muted uppercase tracking-wider" style={{ fontSize: 'var(--text-small)' }}>
                              Student
                            </th>
                            <th className="text-left py-3 px-4 font-semibold text-light-text-muted dark:text-dark-text-muted uppercase tracking-wider" style={{ fontSize: 'var(--text-small)' }}>
                              Student ID
                            </th>
                            <th className="text-left py-3 px-4 font-semibold text-light-text-muted dark:text-dark-text-muted uppercase tracking-wider" style={{ fontSize: 'var(--text-small)' }}>
                              Class Level
                            </th>
                            <th className="text-left py-3 px-4 font-semibold text-light-text-muted dark:text-dark-text-muted uppercase tracking-wider" style={{ fontSize: 'var(--text-small)' }}>
                              Status
                            </th>
                            <th className="text-right py-3 px-4 font-semibold text-light-text-muted dark:text-dark-text-muted uppercase tracking-wider" style={{ fontSize: 'var(--text-small)' }}>
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedStudents.map((student) => (
                            <tr
                              key={student.id}
                              className="border-b border-light-border dark:border-dark-border hover:bg-light-surface dark:hover:bg-dark-bg transition-colors"
                            >
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-3">
                                  <div className="w-9 h-9 rounded-full bg-[var(--avatar-placeholder-bg)] flex items-center justify-center flex-shrink-0 text-[var(--avatar-placeholder-text)] font-medium" style={{ fontSize: 'var(--text-small)' }}>
                                    {student.profileImage ? (
                                      <img
                                        src={student.profileImage}
                                        alt=""
                                        className="w-9 h-9 rounded-full object-cover"
                                      />
                                    ) : (
                                      <span>
                                        {student.firstName?.[0]}{student.lastName?.[0]}
                                      </span>
                                    )}
                                  </div>
                                  <div>
                                    <PersonHover kind="student" id={student.id}>
                                    <Link
                                      href={`/dashboard/school/students/${student.id}`}
                                      className="font-medium text-light-text-primary dark:text-dark-text-primary hover:text-blue-600 dark:hover:text-blue-400"
                                    >
                                      {student.firstName} {student.lastName}
                                    </Link>
                                    </PersonHover>
                                    {student.user?.email && (
                                      <p className="text-light-text-muted dark:text-dark-text-secondary" style={{ fontSize: 'var(--text-small)' }}>
                                        {student.user.email}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <span className="text-light-text-primary dark:text-dark-text-primary" style={{ fontSize: 'var(--text-body)' }}>
                                  {student.uid || '-'}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <span className="text-light-text-primary dark:text-dark-text-primary" style={{ fontSize: 'var(--text-body)' }}>
                                  {student.enrollment?.classLevel || '-'}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full font-medium ${student.user?.accountStatus === 'ACTIVE' || !student.user?.accountStatus
                                    ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                                    : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                                    }`}
                                  style={{ fontSize: 'var(--text-small)' }}
                                >
                                  {student.user?.accountStatus || 'Active'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <Link href={`/dashboard/school/students/${student.id}`}>
                                  <Button variant="ghost" size="sm" className="text-xs h-8">
                                    View
                                  </Button>
                                </Link>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="pt-4 flex items-center justify-between">
                      <span className="text-light-text-muted dark:text-dark-text-muted" style={{ fontSize: 'var(--text-small)' }}>
                        Total: {students.length} student{students.length !== 1 ? 's' : ''}
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={studentsPage <= 1}
                          onClick={() => setStudentsPage((p) => Math.max(1, p - 1))}
                          className="h-8 text-xs"
                        >
                          Prev
                        </Button>
                        <span className="text-light-text-muted dark:text-dark-text-muted" style={{ fontSize: 'var(--text-small)' }}>
                          Page {studentsPage} / {totalPages}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={studentsPage >= totalPages}
                          onClick={() => setStudentsPage((p) => Math.min(totalPages, p + 1))}
                          className="h-8 text-xs"
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {paginatedStudents.map((student) => (
                      <Card
                        key={student.id}
                        className="cursor-pointer hover:bg-light-surface dark:hover:bg-dark-bg hover:shadow-lg transition-all"
                        onClick={() => router.push(`/dashboard/school/students/${student.id}`)}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-12 h-12 rounded-full bg-[var(--avatar-placeholder-bg)] flex items-center justify-center flex-shrink-0 text-[var(--avatar-placeholder-text)] font-medium border-2 border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
                                {student.profileImage ? (
                                  <img src={student.profileImage} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  <span className="text-sm">{student.firstName?.[0]}{student.lastName?.[0]}</span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <PersonHover kind="student" id={student.id}>
                                <p className="font-bold text-light-text-primary dark:text-white truncate text-base">
                                  {student.firstName} {student.lastName}
                                </p>
                                </PersonHover>
                                <div className="flex flex-col gap-1 mt-1">
                                  <div className="flex items-center gap-2">
                                    <span
                                      className={`inline-flex items-center px-2 py-0.5 rounded-full font-medium text-[10px] ${student.user?.accountStatus === 'ACTIVE' || !student.user?.accountStatus
                                        ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                                        : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                                        }`}
                                    >
                                      {student.user?.accountStatus || 'Active'}
                                    </span>
                                    <span className="text-light-text-secondary dark:text-dark-text-secondary text-[10px] font-mono">
                                      {student.uid || 'No ID'}
                                    </span>
                                  </div>
                                  <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary truncate">
                                    {student.enrollment?.classLevel || '-'}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  {/* Grid Pagination */}
                  <div className="flex items-center justify-between pt-6 mt-2">
                    <span className="text-light-text-muted dark:text-dark-text-muted" style={{ fontSize: 'var(--text-small)' }}>
                      Total: {students.length} student{students.length !== 1 ? 's' : ''}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={studentsPage <= 1}
                        onClick={() => setStudentsPage((p) => Math.max(1, p - 1))}
                        className="h-8 text-xs"
                      >
                        Prev
                      </Button>
                      <span className="text-light-text-muted dark:text-dark-text-muted text-xs">
                        Page {studentsPage} / {totalPages}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={studentsPage >= totalPages}
                        onClick={() => setStudentsPage((p) => Math.min(totalPages, p + 1))}
                        className="h-8 text-xs"
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Teachers: form teacher and who teaches each subject (Primary and Secondary) */}
          {activeTab === 'overview' && isArm && schoolId && (
            <ClassHubOverview schoolId={schoolId} classId={classId} teaching={teachingResponse?.data} onTab={(t) => handleTabChange(t)} />
          )}

          {activeTab === 'register' && isArm && schoolId && <RegisterSheet schoolId={schoolId} classArmId={classId} />}

          {activeTab === 'results' && isArm && schoolId && (
            activeTerm?.id ? (
              <ClassResults
                schoolId={schoolId}
                termId={activeTerm.id}
                armId={classId}
                onOpenSheet={(subjectId) => router.push(`/dashboard/school/results?term=${activeTerm.id}&arm=${classId}&subject=${subjectId}`)}
              />
            ) : (
              <Notice>There is no running term, so there are no results to collect yet.</Notice>
            )
          )}

          {activeTab === 'teachers' && isArm && schoolId && (
            <PermissionGate
              resource={PermissionResource.CLASSES}
              type={PermissionType.WRITE}
              fallback={<ClassTeachingPanel schoolId={schoolId} classId={classId} />}
            >
              <ClassTeachingPanel
                schoolId={schoolId}
                classId={classId}
                editable
                onSetFormTeacher={() => setShowAssignModal(true)}
                onRemoveFormTeacher={() => setConfirmRemoveForm(true)}
              />
            </PermissionGate>
          )}

          {/* Timetable Tab */}
          {activeTab === 'timetable' && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Calendar className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                    <CardTitle>Class Timetable</CardTitle>
                  </div>
                  <PermissionGate resource={PermissionResource.TIMETABLES} type={PermissionType.WRITE}>
                    <Link href={`/dashboard/school/timetables?class=${classId}`}>
                      <Button variant="secondary" size="sm" className="h-8 text-xs">
                        Edit timetable
                      </Button>
                    </Link>
                  </PermissionGate>
                </div>
              </CardHeader>
              <CardContent>
                {isLoadingTimetable ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                  </div>
                ) : !activeTerm ? (
                  <div className="text-center py-12">
                    <EmptyStateIcon type="statistics" />
                    <p className="text-light-text-secondary dark:text-dark-text-secondary">
                      No active term. Please set up an academic session first.
                    </p>
                  </div>
                ) : timetable.length === 0 ? (
                  <div className="text-center py-12">
                    <EmptyStateIcon type="statistics" />
                    <p className="text-light-text-secondary dark:text-dark-text-secondary mb-4">
                      No timetable set up for this class yet.
                    </p>
                    <PermissionGate resource={PermissionResource.TIMETABLES} type={PermissionType.WRITE}>
                      <Link href={`/dashboard/school/timetables?class=${classId}`}>
                        <Button variant="primary" size="sm" className="text-xs">
                          <Plus className="h-3 w-3 mr-2" />
                          Start timetable
                        </Button>
                      </Link>
                    </PermissionGate>
                  </div>
                ) : (
                  <TimetableWeekView timetable={timetable} schoolType={schoolType ?? null} />
                )}
              </CardContent>
            </Card>
          )}

          {/* Resources Tab */}
          {activeTab === 'resources' && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <FileText className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                    <CardTitle>Class Resources</CardTitle>
                  </div>
                  <PermissionGate resource={PermissionResource.RESOURCES} type={PermissionType.WRITE}>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setShowUploadModal(true)}
                      className="h-8 text-xs"
                    >
                      <Upload className="h-3 w-3 mr-2" />
                      Upload Resource
                    </Button>
                  </PermissionGate>
                </div>
              </CardHeader>
              <CardContent>
                {isLoadingResources ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                  </div>
                ) : resources.length === 0 ? (
                  <div className="text-center py-12">
                    <EmptyStateIcon type="document_not_found" />
                    <p className="text-light-text-secondary dark:text-dark-text-secondary mb-4">
                      No resources uploaded yet.
                    </p>
                    <PermissionGate resource={PermissionResource.RESOURCES} type={PermissionType.WRITE}>
                      <Button variant="primary" onClick={() => setShowUploadModal(true)} size="sm" className="text-xs">
                        <Upload className="h-3 w-3 mr-2" />
                        Upload First Resource
                      </Button>
                    </PermissionGate>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {resources.map((resource) => (
                      <div
                        key={resource.id}
                        className="flex items-center justify-between p-4 border border-light-border dark:border-dark-border rounded-lg hover:bg-light-surface dark:hover:bg-dark-bg transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded">
                            <File className="h-5 w-5 text-light-text-muted dark:text-dark-text-muted" />
                          </div>
                          <div>
                            <p className="font-medium text-light-text-primary dark:text-dark-text-primary">
                              {resource.name}
                            </p>
                            <p className="text-xs text-light-text-muted dark:text-dark-text-muted">
                              {resource.fileSize} • {new Date(resource.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {resource.downloadUrl && (
                            <a href={resource.downloadUrl} target="_blank" rel="noopener noreferrer">
                              <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                <Download className="h-3 w-3" />
                              </Button>
                            </a>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteResourceModal({ isOpen: true, resource })}
                            className="text-red-600 hover:text-red-700 dark:text-red-400 h-8 w-8 p-0"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Curriculum Tab */}
          {activeTab === 'curriculum' && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <ListOrdered className="h-6 w-6 text-orange-600 dark:text-orange-400" />
                  <CardTitle>Curriculum / Scheme of Work</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                {schoolId && classData?.classLevelId && activeTerm?.id ? (
                  <SubjectCurriculumList
                    schoolId={schoolId}
                    classLevelId={classData.classLevelId}
                    classLevelName={classData.classLevel || undefined}
                    classId={classId}
                    termId={activeTerm.id}
                    schoolType={classData.type || schoolType || 'SECONDARY'}
                    canEdit={true}
                    initialSchemeId={searchParams.get('scheme')}
                    initialWeekNumber={Number(searchParams.get('week')) || undefined}
                  />
                ) : (
                  <div className="text-center py-12">
                    <EmptyStateIcon type="document" />
                    <p className="text-light-text-secondary dark:text-dark-text-secondary">
                      {!activeTerm?.id
                        ? 'No active term. Please set up an academic session first.'
                        : 'Unable to load curriculum data.'}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabPanel>

        {/* Modals */}
        <ConfirmModal
          isOpen={confirmRemoveForm}
          onClose={() => setConfirmRemoveForm(false)}
          onConfirm={handleRemoveFormTeacher}
          title={`Remove ${classData.type === 'PRIMARY' ? 'class' : 'form'} teacher`}
          message={`${formTeacher?.name ?? 'This teacher'} will no longer be ${classData.type === 'PRIMARY' ? 'class' : 'form'} teacher of ${classData.name}. Their subject lessons stay as they are.`}
          confirmText="Remove"
          variant="danger"
          isLoading={isSavingTeaching}
        />
        <EditClassModal
          isOpen={renaming}
          onClose={() => setRenaming(false)}
          onConfirm={handleRename}
          currentName={classData.name}
          isLoading={isRenaming}
        />
        {showAssignModal && schoolId && classData?.type && (
          <AssignTeacherToClassModal
            isOpen={showAssignModal}
            onClose={() => setShowAssignModal(false)}
            schoolId={schoolId}
            classId={classId}
            className={classData.name}
            schoolType={classData.type as 'PRIMARY' | 'SECONDARY' | 'TERTIARY'}
            existingTeachers={classData.teachers.map((t) => ({
              teacherId: t.teacherId,
              subject: t.subject,
              isPrimary: t.isPrimary,
            }))}
            onSuccess={() => refetchClass()}
          />
        )}

        <ConfirmModal
          isOpen={removeModal.isOpen}
          onClose={() => setRemoveModal({ isOpen: false, teacher: null })}
          onConfirm={handleRemoveTeacher}
          title="Remove Teacher"
          message={
            removeModal.teacher
              ? `Are you sure you want to remove ${removeModal.teacher.firstName} ${removeModal.teacher.lastName}${removeModal.teacher.subject ? ` from teaching ${removeModal.teacher.subject}` : ''
              } from this class?`
              : ''
          }
          confirmText="Remove"
          variant="danger"
          isLoading={isRemoving}
        />

        <ConfirmModal
          isOpen={deleteResourceModal.isOpen}
          onClose={() => setDeleteResourceModal({ isOpen: false, resource: null })}
          onConfirm={handleDeleteResource}
          title="Delete Resource"
          message={
            deleteResourceModal.resource
              ? `Are you sure you want to delete "${deleteResourceModal.resource.name}"? This action cannot be undone.`
              : ''
          }
          confirmText="Delete"
          variant="danger"
          isLoading={isDeletingResource}
        />

        <FileUploadModal
          isOpen={showUploadModal}
          onClose={() => setShowUploadModal(false)}
          onUpload={handleFileUpload}
          title="Upload Class Resource"
          isUploading={isUploading}
        />

        <StudentReassignModal
          isOpen={!!reassignModalStudent}
          onClose={() => setReassignModalStudent(null)}
          student={reassignModalStudent}
          schoolId={params.id as string}
          schoolType={classData.type || 'SECONDARY'}
        />

        <StudentAssignToClassModal
          isOpen={showStudentAssignModal}
          onClose={() => setShowStudentAssignModal(false)}
          schoolId={schoolId as string}
          targetClassId={classData.id}
          targetClassArmId={classData.classArmId ?? ''}
          targetClassName={classData.name}
          targetLevelName={classData.classLevel || ''}
          academicYear={classData.academicYear}
        />

        <StudentAdmissionModal
          isOpen={showStudentAdmissionModal}
          onClose={() => setShowStudentAdmissionModal(false)}
          onRequestShareRegistrationLink={() => setShowRegistrationLinkModal(true)}
          preSelectedClassLevel={classData.classLevelId}
          preSelectedClassArmId={classData.classArmId}
        />

        <ShareRegistrationLinkModal
          isOpen={showRegistrationLinkModal}
          onClose={() => setShowRegistrationLinkModal(false)}
          url={registrationLink}
          title="Share Registration Link"
          description="Send this registration link to parents and guardians so they can submit student applications online."
          shareMessage={
            schoolName
              ? `Hello, you can complete your child${"'"}s registration for ${schoolName} using the link below.`
              : 'Hello, you can complete your child\'s registration using the link below.'
          }
          shareMessageLabel="Message to share"
          emailSubject="Student registration link"
          copySuccessMessage="Registration link copied to clipboard"
        />
      </div>
    </ProtectedRoute>
  );
}
