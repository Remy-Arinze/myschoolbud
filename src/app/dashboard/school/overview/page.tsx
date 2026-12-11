'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { OverviewStatTile, Reveal, RevealStagger, SegmentedRing } from '@/components/dashboard/OverviewBlocks';
import { AnalyticsChart } from '@/components/dashboard/AnalyticsChart';
import { LoisInboxCard } from '@/components/ai/LoisInboxCard';
import { LoisFocus } from '@/components/ai/LoisFocus';
import { TeachingLoadCard } from '@/components/subjects/TeachingLoadCard';
import { useSchoolSetupProgress } from '@/hooks/useSchoolSetupProgress';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { FadeInUp } from '@/components/ui/FadeInUp';
import { GraduationCap, Users, BookOpen, UserPlus, Loader2, AlertCircle, Calendar, XCircle, Upload, Settings, ArrowRight } from 'lucide-react';
import { ImageCropModal } from '@/components/ui/ImageCropModal';
import { useRouter } from 'next/navigation';
import { useGetSchoolAdminDashboardQuery, useGetSchoolAdminDashboardChartsQuery, useGetActiveSessionQuery, useGetMySchoolQuery, useGetYearOverviewQuery, useUploadSchoolLogoMutation } from '@/lib/store/api/schoolAdminApi';
import type { SchoolAdmin } from '@/lib/store/api/schoolsApi';
import { EditTermDatesModal } from '@/components/modals';
import { EndTermSheet, StartTermSheet, UndoEnding } from '@/components/school-year/sheets';
import { sectionMoment, nextSessionName, suggestNextStart, type Section } from '@/components/school-year/kit';
import type { Term } from '@/lib/store/api/schoolAdminApi';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType, useCurrentAdminPermissions } from '@/hooks/usePermissions';
import toast from 'react-hot-toast';
import { useSchoolType } from '@/hooks/useSchoolType';
import { getTerminology } from '@/lib/utils/terminology';
import { useAuth } from '@/hooks/useAuth';
import { EmptyStateIcon } from '@/components/ui/EmptyStateIcon';
import { hasPrincipalAccess, isSchoolOwnerRole } from '@/lib/constants/roles';
import { safeGet, safeArrayFind, safeGetUserName, getErrorMessage } from '@/utils/common/safety-utils';
import { cn } from '@/lib/utils';

// Helper function to format numbers with commas
const formatNumber = (num: number): string => {
  return num.toLocaleString();
};

// Helper function to format change percentage
// Nothing to compare against (new school, quiet week) -> no badge rather than "+0%".
const formatChange = (change: number, isPercentage: boolean = true): string | undefined => {
  if (!change) return undefined;
  const sign = change >= 0 ? '+' : '';
  if (isPercentage) {
    return `${sign}${change}%`;
  }
  return `${sign}${change}`;
};

// Helper function to determine change type
const getChangeType = (change: number): 'positive' | 'negative' | 'neutral' => {
  if (change > 0) return 'positive';
  if (change < 0) return 'negative';
  return 'neutral';
};

function RecentStudentRow({ student }: { student: { id: string; name: string; profileImage?: string | null; classLevel: string; admissionNumber: string; status: string } }) {
  const [imageError, setImageError] = useState(false);
  const initials = (student.name || '')
    .trim()
    .split(/\s+/)
    .map((part: string) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || '?';
  const showImage = student.profileImage && student.profileImage.trim() !== '' && !imageError;

  return (
    <Link href={`/dashboard/school/students/${student.id}`}>
      <FadeInUp
        from={{ opacity: 0, y: 10 }}
        to={{ opacity: 1, y: 0 }}
        className="p-4 bg-transparent rounded-lg hover:bg-gray-100 dark:hover:bg-[var(--dark-hover)] transition-colors cursor-pointer border border-transparent hover:border-gray-200 dark:hover:border-dark-border flex items-center gap-4"
      >
        <div className="w-10 h-10 rounded-full flex-shrink-0 border-2 border-[#1a1f2e] dark:border-[#1a1f2e] overflow-hidden bg-[var(--avatar-placeholder-bg)] flex items-center justify-center text-[var(--avatar-placeholder-text)] font-semibold" style={{ fontSize: 'var(--text-body)' }}>
          {showImage ? (
            <img
              src={student.profileImage!}
              alt={student.name}
              className="w-full h-full object-cover"
              onError={() => setImageError(true)}
            />
          ) : (
            initials
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-semibold text-light-text-primary dark:text-dark-text-primary">
            {student.name}
          </h4>
          <p className="text-slate-800 dark:text-slate-200 mt-1" style={{ fontSize: 'var(--text-body)' }}>
            {student.classLevel} • {student.admissionNumber}
          </p>
        </div>
        <span
          className={`px-3 py-1 rounded-full font-medium flex-shrink-0 ${student.status === 'active'
            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
            : 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400'
            }`}
          style={{ fontSize: 'var(--text-small)' }}
        >
          {student.status}
        </span>
      </FadeInUp>
    </Link>
  );
}

export default function AdminOverviewPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { canView, isPrincipal, permissionsReady } = useCurrentAdminPermissions();
  const canSeeSchoolOverview = isPrincipal || canView(PermissionResource.OVERVIEW);

  // Get school type and terminology
  const { currentType, availableTypes } = useSchoolType();

  // Get school and active session
  const { data: schoolResponse, refetch: refetchSchool, isLoading: isLoadingSchool } = useGetMySchoolQuery();
  const school = schoolResponse?.data;

  // Wait until school type is known so we do not fetch unfiltered then refetch.
  const typeReady = !!currentType || (!isLoadingSchool && availableTypes.length === 0);
  const skipSchoolDash = !permissionsReady || !canSeeSchoolOverview;

  const { data, isLoading, isFetching, error, refetch } = useGetSchoolAdminDashboardQuery(
    currentType || undefined,
    // Fresh when the overview opens if older than 30s (e.g. after adding students elsewhere).
    { skip: !typeReady || skipSchoolDash, refetchOnMountOrArgChange: 30 }
  );
  const {
    data: chartsResponse,
    isLoading: isLoadingCharts,
    isFetching: isFetchingCharts,
    isError: chartsError,
    refetch: refetchCharts,
  } = useGetSchoolAdminDashboardChartsQuery(
    currentType || undefined,
    // Fresh when the overview opens if older than 30s (e.g. after adding students elsewhere).
    { skip: !typeReady || skipSchoolDash, refetchOnMountOrArgChange: 30 }
  );
  const terminology = getTerminology(currentType);
  const isSummaryLoading = isLoadingSchool || !typeReady || (isLoading && !data);
  const isTypeRefreshing = !isSummaryLoading && (isFetching || isFetchingCharts);

  // Get user's name for welcome message
  // If school_owner, show school name; if other principal, use principal's name; otherwise user's first name
  const userName = useMemo(() => {
    const role = safeGet(school, 'currentAdmin.role', null);
    const schoolName = safeGet(school, 'name', null);
    
    if (isSchoolOwnerRole(role) && schoolName) {
      return schoolName;
    }
    
    if (hasPrincipalAccess(safeGet(school, 'currentAdmin', null))) {
      const currentAdminId = safeGet(school, 'currentAdmin.id', null);
      const admins = safeGet(school, 'admins', []);
      
      if (currentAdminId && admins.length > 0) {
        const principal = safeArrayFind(
          admins,
          (admin: SchoolAdmin) => admin && admin.id === currentAdminId,
          null
        );
        
        if (principal) {
          return safeGetUserName(principal, 'there');
        }
      }
    }
    
    return safeGetUserName(user, 'there');
  }, [school, user]);
  const schoolId = school?.id;
  const [uploadSchoolLogo, { isLoading: isUploadingLogo }] = useUploadSchoolLogoMutation();
  const [selectedLogoFile, setSelectedLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [showCropModal, setShowCropModal] = useState(false);
  const [imageToCrop, setImageToCrop] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { data: activeSessionResponse, isLoading: isLoadingSession } = useGetActiveSessionQuery(
    { schoolId: schoolId!, schoolType: currentType || undefined },
    { skip: !schoolId || !typeReady || skipSchoolDash }
  );
  const activeSession = activeSessionResponse?.data;

  // The header button reads the same year data as the Calendar's year card, and opens the same sheets here.
  const { data: yearResponse, isLoading: isLoadingYear } = useGetYearOverviewQuery({ schoolId: schoolId! }, { skip: !schoolId || skipSchoolDash });
  const yearSections = yearResponse?.data?.sections ?? [];
  const yearSection = yearSections.find((s) => s.schoolType === currentType) ?? yearSections[0];
  const yearMoment = yearSection ? sectionMoment(yearSection.current) : null;
  const [yearSheet, setYearSheet] = useState<{ kind: 'start' | 'end'; term: Term } | null>(null);
  const [editingTerm, setEditingTerm] = useState<Term | null>(null);
  const { steps: setupSteps, isLoading: isLoadingSetup, completedCount, totalCount, isComplete: setupComplete, nextStep: nextSetupStep, progress: setupProgress, error: setupError } = useSchoolSetupProgress();
  const setupIncomplete = !setupComplete && totalCount > 0;
  const activeTermWeek = activeSession?.term?.currentWeek ?? 0;
  const activeTermWeeks = activeSession?.term?.totalWeeks ?? 0;
  const ringPercent = setupIncomplete
    ? (completedCount / totalCount) * 100
    : activeTermWeeks > 0
      ? (activeTermWeek / activeTermWeeks) * 100
      : 100;
  // One segment per setup step while setting up; one per week of the term after that.
  const ringSegments = setupIncomplete
    ? setupSteps.map((st) => ({ done: st.done, current: st.id === nextSetupStep?.id, title: st.title }))
    : activeTermWeeks > 0
      ? Array.from({ length: activeTermWeeks }, (_, i) => ({ done: i < activeTermWeek, current: i === activeTermWeek, title: `Week ${i + 1}` }))
      : [{ done: true }];
  const ringLabel = setupIncomplete
    ? `${completedCount} of ${totalCount} done`
    : activeTermWeeks > 0
      ? `Week ${activeTermWeek} of ${activeTermWeeks}`
      : 'All set';

  // Create preview URL when file is selected
  useEffect(() => {
    if (selectedLogoFile && logoPreview) {
      // Cleanup function to revoke the object URL
      return () => {
        URL.revokeObjectURL(logoPreview);
      };
    }
  }, [selectedLogoFile, logoPreview]);

  // Handle file selection - open crop modal
  const handleFileSelect = (file: File) => {
    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed.');
      return;
    }

    // Validate file size (5MB max)
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      toast.error('File size exceeds maximum limit of 5MB');
      return;
    }

    // Create preview URL for cropping
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      setImageToCrop(result);
      setShowCropModal(true);
    };
    reader.readAsDataURL(file);
  };

  // Handle crop completion
  const handleCropComplete = async (croppedBlob: Blob) => {
    // Convert blob to File
    const croppedFile = new File([croppedBlob], 'school-logo.jpg', {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });

    // Create preview URL
    const previewUrl = URL.createObjectURL(croppedBlob);
    setLogoPreview(previewUrl);
    setSelectedLogoFile(croppedFile);

    // Close crop modal
    setImageToCrop(null);
    setShowCropModal(false);
  };

  // Determine button state
  const hasActiveSession = !!activeSession?.session;
  const hasActiveTerm = !!activeSession?.term;
  const pendingEnd = yearMoment?.kind === 'running' && yearMoment.term.endingAt ? yearMoment.term : null;

  const getButtonConfig = () => {
    const word = terminology.periodSingular;
    if (!yearMoment || yearMoment.kind === 'empty') {
      return {
        text: 'Set up the school year',
        icon: Calendar,
        onClick: () => router.push(`/dashboard/school/school-year/new${yearSection ? `?section=${yearSection.schoolType}` : ''}`),
        variant: 'primary' as const,
      };
    }
    if (yearMoment.kind === 'yearEnd') {
      const next = nextSessionName(yearSection?.current?.name, suggestNextStart(yearSection?.current ?? null).start);
      return {
        text: `Start ${next}`,
        icon: Calendar,
        onClick: () => router.push(`/dashboard/school/school-year/new?section=${yearSection!.schoolType}`),
        variant: 'primary' as const,
      };
    }
    if (yearMoment.kind === 'break') {
      const next = yearMoment.next;
      return {
        text: `Start ${next.name || word}`,
        icon: Calendar,
        onClick: () => setYearSheet({ kind: 'start', term: next }),
        variant: 'primary' as const,
      };
    }
    const running = yearMoment.term;
    return {
      text: `End ${running.name || word}`,
      icon: XCircle,
      onClick: () => setYearSheet({ kind: 'end', term: running }),
      variant: 'danger' as const,
    };
  };

  const buttonConfig = getButtonConfig();
  const isHeaderDestructive = buttonConfig.variant === 'danger';
  const HeaderActionIcon = buttonConfig.icon;

  const firstSetupStep = setupSteps[0];
  const shouldNudgeStartSession =
    !isLoadingSetup &&
    !isLoadingSession &&
    !isLoadingSchool &&
    firstSetupStep?.id === 'session' &&
    !firstSetupStep.done;

  // Extract dashboard data
  const dashboard = data?.data;
  const charts = chartsResponse?.data;
  const stats = dashboard?.stats;
  const growthTrends = charts?.growthTrends || [];
  const studentDistribution = charts?.studentDistribution || [];
  const weeklyActivity = charts?.weeklyActivity || [];
  const recentStudents = dashboard?.recentStudents || [];
  const chartsPending = typeReady && !chartsError && (isLoadingCharts || !charts);

  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <div className="w-full">
        {/* Header */}
        <FadeInUp from={{ opacity: 0, y: -20 }} to={{ opacity: 1, y: 0 }} className="mb-8">
          <div className="flex flex-wrap items-center justify-between gap-y-4 gap-x-4 w-full">
            <div className="order-1 flex-1 min-w-[200px]">
              <h1 className="font-semibold text-2xl lg:text-3xl tracking-tight text-light-text-primary dark:text-white leading-tight">
                Welcome, {userName}
              </h1>

              {hasActiveTerm && activeSession?.term ? (
                <div className="mt-2 space-y-1">
                  {/* Session / term identity */}
                  <p
                    className="text-sm text-slate-800 dark:text-slate-200 leading-snug"
                    style={{ fontFamily: 'var(--font-geist-sans), system-ui, sans-serif' }}
                  >
                    {currentType && (
                      <span className="capitalize text-slate-700 dark:text-slate-300">
                        {currentType.toLowerCase()}
                        <span className="mx-1.5">·</span>
                      </span>
                    )}
                    {activeSession.session?.name && (
                      <>
                        <span className="font-medium text-light-text-primary dark:text-dark-text-primary">
                          {activeSession.session.name}
                        </span>
                        <span className="mx-1.5 text-slate-700 dark:text-slate-300">·</span>
                      </>
                    )}
                    <span className="font-semibold text-blue-600 dark:text-blue-400">
                      {activeSession.term.name}
                    </span>
                    {typeof activeSession.term.currentWeek === 'number' &&
                      activeSession.term.currentWeek > 0 && (
                        <span className="ml-1.5 text-slate-700 dark:text-slate-300">
                          (Week {activeSession.term.currentWeek}
                          {activeSession.term.totalWeeks
                            ? ` of ${activeSession.term.totalWeeks}`
                            : ''}
                          )
                        </span>
                      )}
                  </p>

                  {/* Term schedule — directly under identity */}
                  {(() => {
                    const startDate = new Date(activeSession.term.startDate);
                    const endDate = new Date(activeSession.term.endDate);
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const isUpcoming = today < startDate;

                    if (isUpcoming) {
                      startDate.setHours(0, 0, 0, 0);
                      const daysUntilStart = Math.ceil(
                        (startDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
                      );
                      return (
                        <div
                          className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300"
                          style={{ fontFamily: 'var(--font-geist-sans), system-ui, sans-serif' }}
                        >
                          <Calendar className="h-3.5 w-3.5 text-orange-500 flex-shrink-0" />
                          <span>
                            Starts{' '}
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {startDate.toLocaleDateString('en-US', {
                                weekday: 'short',
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}
                            </span>
                            <span className="ml-1.5 font-medium text-orange-600 dark:text-orange-400">
                              · in {daysUntilStart} {daysUntilStart === 1 ? 'day' : 'days'}
                            </span>
                          </span>
                          <PermissionGate resource={PermissionResource.SESSIONS} type={PermissionType.WRITE}>
                            <button
                              onClick={() => setEditingTerm(activeSession.term!)}
                              className="p-0.5 rounded hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors flex-shrink-0"
                              title={`Adjust ${terminology.periodSingular} dates`}
                            >
                              <Settings className="h-3.5 w-3.5" />
                            </button>
                          </PermissionGate>
                        </div>
                      );
                    }

                    endDate.setHours(0, 0, 0, 0);
                    const daysRemaining = Math.ceil(
                      (endDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
                    );
                    const isPastDue = daysRemaining < 0;
                    const isDueSoon = daysRemaining <= 7 && daysRemaining >= 0;

                    return (
                      <div
                        className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300"
                        style={{ fontFamily: 'var(--font-geist-sans), system-ui, sans-serif' }}
                      >
                        <Calendar className="h-3.5 w-3.5 flex-shrink-0" />
                        <span>
                          Ends{' '}
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {endDate.toLocaleDateString('en-US', {
                              weekday: 'short',
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </span>
                          {isPastDue ? (
                            <span className="ml-1.5 font-medium text-red-600 dark:text-red-400">
                              · overdue by {Math.abs(daysRemaining)}{' '}
                              {Math.abs(daysRemaining) === 1 ? 'day' : 'days'}
                            </span>
                          ) : isDueSoon ? (
                            <span className="ml-1.5 font-medium text-orange-600 dark:text-orange-400">
                              · {daysRemaining} {daysRemaining === 1 ? 'day' : 'days'} left
                            </span>
                          ) : (
                            <span className="ml-1.5 font-medium text-blue-600/80 dark:text-blue-400/80">
                              · {daysRemaining} {daysRemaining === 1 ? 'day' : 'days'} left
                            </span>
                          )}
                        </span>
                        <PermissionGate resource={PermissionResource.SESSIONS} type={PermissionType.WRITE}>
                          <button
                            onClick={() => setEditingTerm(activeSession.term!)}
                            className="p-0.5 rounded hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors flex-shrink-0"
                            title={`Adjust ${terminology.periodSingular} dates`}
                          >
                            <Settings className="h-3.5 w-3.5" />
                          </button>
                        </PermissionGate>
                      </div>
                    );
                  })()}
                </div>
              ) : !hasActiveTerm && hasActiveSession && activeSession?.session ? (
                <p
                  className="mt-2 text-slate-800 dark:text-slate-200"
                  style={{ fontSize: 'var(--text-body)' }}
                >
                  Session{' '}
                  <span className="font-medium text-light-text-primary dark:text-dark-text-primary">
                    {activeSession.session.name}
                  </span>
                  <span className="mx-1.5">·</span>
                  No active {terminology.periodSingular.toLowerCase()}
                </p>
              ) : null}
            </div>

            <div className="order-3 lg:order-2 w-full lg:w-auto flex justify-start lg:justify-end">
              <PermissionGate resource={PermissionResource.SESSIONS} type={PermissionType.WRITE}>
                {pendingEnd && schoolId ? (
                  <UndoEnding schoolId={schoolId} term={pendingEnd} />
                ) : (
                <span className={cn(shouldNudgeStartSession && 'overview-cta-nudge')}>
                  <Button
                    variant={isHeaderDestructive ? 'ghost' : buttonConfig.variant}
                    isFlat={isHeaderDestructive}
                    size="sm"
                    onClick={buttonConfig.onClick}
                    disabled={isLoadingYear || isLoadingSchool}
                    className={cn(
                      'flex items-center gap-2 whitespace-nowrap flex-shrink-0 px-2 py-2 min-w-[120px] transition-all',
                      isHeaderDestructive &&
                        'border border-red-600/45 dark:border-red-500/50 text-red-600 dark:text-red-400 bg-[var(--light-bg)] dark:bg-[var(--dark-bg)] shadow-none hover:bg-red-500/10 dark:hover:bg-red-500/15'
                    )}
                  >
                    {isLoadingYear || isLoadingSchool || !schoolId ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin text-current" />
                        Checking...
                      </>
                    ) : (
                      <>
                        {isHeaderDestructive ? (
                          <HeaderActionIcon className="h-4 w-4 shrink-0" aria-hidden />
                        ) : null}
                        {buttonConfig.text}
                      </>
                    )}
                  </Button>
                </span>
                )}
              </PermissionGate>
            </div>

            {/* School Logo Upload - Passport Size */}
            <div className="order-2 lg:order-3 flex flex-col items-center gap-1 shrink-0">
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleFileSelect(file);
                    }
                  }}
                />
                {/* Show preview if file is selected, otherwise show current logo or upload placeholder */}
                {logoPreview ? (
                  <div className="relative group">
                    <img
                      src={logoPreview}
                      alt="Logo Preview"
                      className="object-cover border-2 border-blue-500 dark:border-blue-400 rounded shadow-sm"
                      style={{ width: '60px', height: '60px' }}
                    />
                    <div className="absolute -top-1 -right-1 bg-blue-500 text-white rounded-full w-4 h-4 flex items-center justify-center" style={{ fontSize: 'var(--text-small)' }}>
                      !
                    </div>
                  </div>
                ) : school?.logo ? (
                  <div className="relative group">
                    <img
                      src={school.logo}
                      alt="School Logo"
                      className="object-cover border-2 border-light-border dark:border-dark-border rounded shadow-sm"
                      style={{ width: '60px', height: '60px' }}
                    />
                    <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 rounded transition-opacity flex items-center justify-center opacity-0 group-hover:opacity-100">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          fileInputRef.current?.click();
                        }}
                        className="text-white"
                        style={{ fontSize: 'var(--text-small)' }}
                      >
                        Change
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div
                    className="border-2 border-dashed border-[var(--light-border)] dark:border-[var(--dark-border)] rounded cursor-pointer hover:border-blue-300 dark:hover:border-blue-700 transition-colors flex flex-col items-center justify-center bg-[var(--light-card)] dark:bg-[var(--dark-surface)] group relative"
                    style={{ width: '60px', height: '60px' }}
                    onClick={() => {
                      fileInputRef.current?.click();
                    }}
                    title="Click to upload school logo"
                  >
                    <Upload className="h-4 w-4 text-slate-700 dark:text-slate-300 group-hover:text-blue-500 dark:group-hover:text-blue-400 transition-colors" />
                    {/* Tooltip */}
                    <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 bg-gray-900 dark:bg-gray-800 text-white px-2 py-1 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10" style={{ fontSize: 'var(--text-small)' }}>
                      Click to upload logo
                      <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-gray-900 dark:bg-gray-800 rotate-45"></div>
                    </div>
                  </div>
                )}
              </div>
              {!school?.logo && !logoPreview && (
                <p className="text-slate-700 dark:text-slate-300 text-center whitespace-nowrap" style={{ fontSize: 'var(--text-small)' }}>
                  Upload logo
                </p>
              )}
              {selectedLogoFile && (
                <div className="flex items-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={async () => {
                      if (!selectedLogoFile) return;
                      try {
                        await uploadSchoolLogo({ file: selectedLogoFile }).unwrap();
                        toast.success('School logo uploaded successfully!');
                        setSelectedLogoFile(null);
                        setLogoPreview(null);
                        if (fileInputRef.current) {
                          fileInputRef.current.value = '';
                        }
                        refetchSchool();
                      } catch (error: any) {
                        const errorMessage = getErrorMessage(error);
                        toast.error(errorMessage || 'Failed to upload logo');
                      }
                    }}
                    disabled={isUploadingLogo}
                  >
                    {isUploadingLogo ? (
                      <>
                        <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload className="h-3 w-3 mr-1" />
                        Upload
                      </>
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedLogoFile(null);
                      setLogoPreview(null);
                      if (fileInputRef.current) {
                        fileInputRef.current.value = '';
                      }
                    }}
                    disabled={isUploadingLogo}
                  >
                    Cancel
                  </Button>
                </div>
              )}
            </div>
          </div>
        </FadeInUp>

        {/* Error State */}
        {
          error && (
            <Alert variant="error" className="mb-6">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5" />
                <div>
                  <p className="font-semibold">Failed to load dashboard data</p>
                  <p className="mt-1" style={{ fontSize: 'var(--text-body)' }}>
                    {getErrorMessage(error)}
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      refetch();
                      refetchCharts();
                    }}
                    className="mt-2"
                  >
                    Try Again
                  </Button>
                </div>
              </div>
            </Alert>
          )
        }

        {schoolId && (
          <LoisFocus
            context={{
              type: 'school',
              schoolId,
              label: school?.name || 'School overview',
              path: '/dashboard/school/overview',
            }}
          />
        )}

        {/* Loading State */}
        {
          isSummaryLoading && (
            <div className="flex items-center justify-center py-24">
              <div className="flex flex-col items-center gap-4">
                <Loader2 className="h-10 w-10 animate-spin text-blue-600 dark:text-blue-400" />
                <span className="text-light-text-secondary dark:text-dark-text-secondary font-medium animate-pulse">
                  Loading dashboard data...
                </span>
              </div>
            </div>
          )
        }

        {/* Dashboard Content */}
        {
          !isSummaryLoading && !error && stats && (
            <>
              {/* Hero row: stat tiles + readiness ring */}
              <div
                className={cn(
                  'grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6 mb-6 transition-opacity duration-300',
                  isTypeRefreshing && 'opacity-70',
                )}
              >
                <RevealStagger className="lg:col-span-7 grid grid-cols-2 gap-4 md:gap-6">
                  <OverviewStatTile
                    title="Total Students"
                    value={formatNumber(stats.totalStudents)}
                    change={formatChange(stats.studentsChange)}
                    changeType={getChangeType(stats.studentsChange)}
                    icon={<GraduationCap className="h-4 w-4" />}
                    tone="sky"
                  />
                  <OverviewStatTile
                    title={`Total ${terminology.staff}`}
                    value={formatNumber(stats.totalTeachers)}
                    change={formatChange(stats.teachersChange)}
                    changeType={getChangeType(stats.teachersChange)}
                    icon={<Users className="h-4 w-4" />}
                    tone="peach"
                  />
                  <OverviewStatTile
                    title={`Active ${terminology.courses}`}
                    value={formatNumber(stats.activeCourses)}
                    change={formatChange(stats.coursesChange)}
                    changeType={getChangeType(stats.coursesChange)}
                    icon={<BookOpen className="h-4 w-4" />}
                    tone="peach"
                  />
                  <OverviewStatTile
                    title="Pending Admissions"
                    value={formatNumber(stats.pendingAdmissions)}
                    change={formatChange(stats.pendingAdmissionsChange, false)}
                    changeType={getChangeType(stats.pendingAdmissionsChange)}
                    icon={<UserPlus className="h-4 w-4" />}
                    tone="sky"
                  />
                </RevealStagger>

                <Reveal className="lg:col-span-5" delay={0.1} from="right">
                  <div className="h-full relative overflow-hidden rounded-3xl p-6 bg-[var(--agora-blue)] text-white dark:bg-white/5 flex flex-col justify-between gap-5">
                    <div>
                      <p className="text-xs font-medium text-white/75">
                        {setupIncomplete ? 'School readiness' : 'Term progress'}
                      </p>
                      <h2 className="text-base font-semibold leading-tight mt-0.5">
                        {setupIncomplete ? 'Getting your school ready' : activeSession?.term?.name || 'No active term'}
                      </h2>
                    </div>
                    {!setupProgress && !setupError ? (
                      // Until the real progress arrives, a placeholder: the steps without data
                      // all read "not done", which flashed "0%, Set up the school year".
                      <div className="flex items-center gap-5" aria-busy="true">
                        <div className="h-[120px] w-[120px] shrink-0 animate-pulse rounded-full bg-white/15" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3 w-20 animate-pulse rounded-full bg-white/15" />
                          <div className="h-3 w-40 animate-pulse rounded-full bg-white/15" />
                          <div className="mt-3 h-7 w-32 animate-pulse rounded-full bg-white/15" />
                        </div>
                      </div>
                    ) : (
                    <div className="flex items-center gap-5">
                      <SegmentedRing segments={ringSegments} label={ringLabel} onDark />
                      <div className="min-w-0 text-xs">
                        {setupIncomplete && nextSetupStep ? (
                          <>
                            <p className="text-white/75">Up next</p>
                            <p className="max-w-xs leading-snug text-white/90">{nextSetupStep.description}</p>
                            <Link
                              href={nextSetupStep.href}
                              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-[var(--agora-blue)] hover:bg-white/90 dark:bg-[var(--agora-blue)] dark:text-white dark:hover:opacity-90 transition-opacity"
                            >
                              {nextSetupStep.title} <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </>
                        ) : (
                          <p className="opacity-80 leading-relaxed">
                            {setupIncomplete ? 'Setup details are loading.' : ringLabel}
                          </p>
                        )}
                      </div>
                    </div>
                    )}
                  </div>
                </Reveal>
              </div>

              {/* Lois insights + Getting ready */}
              {/* Setup progress and the next step live in the readiness card above;
                  the separate checklist card repeated them, so it is not shown here. */}
              <div className="mb-6">
                <Reveal from="left">
                  {schoolId && <LoisInboxCard schoolId={schoolId} variant="panel" />}
                </Reveal>
              </div>

              {schoolId && (
                <PermissionGate resource={PermissionResource.SUBJECTS} type={PermissionType.READ}>
                  <div className="mb-6">
                    <TeachingLoadCard schoolId={schoolId} schoolType={currentType} />
                  </div>
                </PermissionGate>
              )}

              {/* Distribution + weekly activity */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6 mb-6">
                <Reveal className="lg:col-span-5" from="left">
                  <AnalyticsChart
                    className="!rounded-3xl"
                    title="Student Distribution"
                    description="Distribution of students across different categories or levels."
                    data={studentDistribution}
                    type="donut"
                    dataKeys={['students']}
                    colors={['#007FFF', '#3d9aff', '#80bdff', '#bfdeff']}
                    isLoading={chartsPending}
                  />
                </Reveal>
                <Reveal className="lg:col-span-7" delay={0.1} from="right">
                  <AnalyticsChart
                    className="!rounded-3xl"
                    title="Weekly Activity Trends"
                    description="Tracking admissions and transfers to monitor school engagement and activity patterns."
                    data={weeklyActivity}
                    type="area"
                    dataKeys={['admissions', 'transfers']}
                    colors={['#007FFF', '#80bdff']}
                    isLoading={chartsPending}
                  />
                </Reveal>
              </div>

              {/* Growth trends — grouped bars, lower on the page */}
              <Reveal className="mb-6">
                <AnalyticsChart
                  className="!rounded-3xl"
                  title="Growth Trends"
                  description="Students, teachers, and courses over time."
                  data={growthTrends}
                  type="bar"
                  dataKeys={['students', 'teachers', 'courses']}
                  colors={['#007FFF', '#4da3ff', '#99c9ff']}
                  isLoading={chartsPending}
                />
              </Reveal>

              {/* Recent Students */}
              <Reveal>
              <Card key={currentType || 'all'} className="!rounded-3xl">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="font-bold text-light-text-primary dark:text-dark-text-primary">
                      Recently Added Students
                    </CardTitle>
                    <Link href="/dashboard/school/students">
                      <Button variant="ghost" size="sm" className="text-blue-600 dark:text-blue-400">
                        View All →
                      </Button>
                    </Link>
                  </div>
                </CardHeader>
                <CardContent>
                  {recentStudents.length === 0 ? (
                    <div className="text-center py-8 text-light-text-secondary dark:text-dark-text-secondary">
                      <EmptyStateIcon type="person_outline" />
                      <p>No recent students found</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {recentStudents.map((student: any) => (
                        <RecentStudentRow key={student.id} student={student} />
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
              </Reveal>
            </>
          )
        }

        {schoolId && yearSection && (
          <>
            <StartTermSheet
              open={yearSheet?.kind === 'start'}
              onClose={() => setYearSheet(null)}
              schoolId={schoolId}
              section={yearSection.schoolType as Section}
              term={yearSheet?.kind === 'start' ? yearSheet.term : null}
              sections={yearSections}
            />
            <EndTermSheet
              open={yearSheet?.kind === 'end'}
              onClose={() => setYearSheet(null)}
              schoolId={schoolId}
              section={yearSection.schoolType as Section}
              term={yearSheet?.kind === 'end' ? yearSheet.term : null}
              sections={yearSections}
            />
          </>
        )}

        {/* Edit Term Dates Modal */}
        {
          editingTerm && activeSession?.session && schoolId && (
            <EditTermDatesModal
              isOpen={!!editingTerm}
              onClose={() => setEditingTerm(null)}
              term={editingTerm}
              session={activeSession.session}
              schoolId={schoolId}
              termLabel={terminology.periodSingular}
            />
          )
        }

        {/* Image Crop Modal */}
        {
          imageToCrop && (
            <ImageCropModal
              isOpen={showCropModal}
              onClose={() => {
                setShowCropModal(false);
                setImageToCrop(null);
                if (fileInputRef.current) {
                  fileInputRef.current.value = '';
                }
              }}
              imageSrc={imageToCrop}
              onCropComplete={handleCropComplete}
              aspectRatio={1}
              cropShape="rect"
              title="Crop School Logo"
              minZoom={1}
              maxZoom={3}
            />
          )
        }
      </div >
    </ProtectedRoute >
  );
}

