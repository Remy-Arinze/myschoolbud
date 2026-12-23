'use client';

import { PersonHover } from '@/components/people/PersonHover';
import { Segmented } from '@/components/ui/Segmented';
import { HelpVideoButton } from '@/components/ui/HelpVideoButton';
import { useState, useEffect, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { GraduationCap, Plus, FileSpreadsheet, Search, Mail, Loader2, Link2, ChevronRight } from 'lucide-react';
import { useGetStudentsQuery, useGetMySchoolQuery, useResendPasswordResetForStudentMutation } from '@/lib/store/api/schoolAdminApi';
import { useSchoolType } from '@/hooks/useSchoolType';
import { StudentImportModal } from '@/components/modals/StudentImportModal';
import { StudentAdmissionModal } from '@/components/modals/StudentAdmissionModal';
import { ShareRegistrationLinkModal } from '@/components/modals/ShareRegistrationLinkModal';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { LoisFocus } from '@/components/ai/LoisFocus';
import { ViewToggle, usePersistedView } from '@/components/ui/ViewToggle';

const EASE = [0.22, 1, 0.36, 1] as const;
type FilterType = 'all' | 'active' | 'pending' | 'suspended' | 'left';

// Avatar component for students
const StudentAvatar = ({
  profileImage,
  firstName,
  lastName,
  size = 'md',
}: {
  profileImage?: string | null;
  firstName?: string;
  lastName?: string;
  size?: 'md' | 'lg';
}) => {
  const box = size === 'lg' ? 'h-14 w-14' : 'h-10 w-10';
  const [imageError, setImageError] = useState(false);

  const getInitials = (firstName?: string, lastName?: string) => {
    const first = firstName?.[0]?.toUpperCase() || '';
    const last = lastName?.[0]?.toUpperCase() || '';
    return first + last || '?';
  };

  if (profileImage && !imageError) {
    return (
      <div className={cn('relative flex-shrink-0', box)}>
        <img
          src={profileImage}
          alt={`${firstName} ${lastName}`}
          className={cn('rounded-full object-cover', box)}
          onError={() => setImageError(true)}
        />
      </div>
    );
  }

  return (
    <div className={cn('grid flex-shrink-0 place-items-center rounded-full bg-[var(--avatar-placeholder-bg)] font-semibold text-[var(--avatar-placeholder-text)]', box)} style={{ fontSize: size === 'lg' ? 'var(--text-body)' : 'var(--text-small)' }}>
      {getInitials(firstName, lastName)}
    </div>
  );
};

function StudentsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [view, setView] = usePersistedView('students', 'list');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [filter, setFilter] = useState<FilterType>('all');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [showImportModal, setShowImportModal] = useState(false);
  const [showAdmissionModal, setShowAdmissionModal] = useState(false);
  const [showRegistrationLinkModal, setShowRegistrationLinkModal] = useState(false);
  const [transferId, setTransferId] = useState<string | null>(null);
  const [resendingStudentId, setResendingStudentId] = useState<string | null>(null);

  // Check for new student param or transfer param
  useEffect(() => {
    const newParam = searchParams.get('new');
    const fromTransfer = searchParams.get('fromTransfer');

    if (newParam === 'true') {
      setShowAdmissionModal(true);
      if (fromTransfer) {
        setTransferId(fromTransfer);
      }
    }
  }, [searchParams]);

  // Handle modal close and URL cleanup
  const handleAdmissionModalClose = () => {
    setShowAdmissionModal(false);
    setTransferId(null);

    // Remove query params without refreshing
    const newSearchParams = new URLSearchParams(searchParams.toString());
    newSearchParams.delete('new');
    newSearchParams.delete('fromTransfer');

    const newPath = `${window.location.pathname}${newSearchParams.toString() ? `?${newSearchParams.toString()}` : ''}`;
    router.replace(newPath);
  };

  // Get school ID and school type
  const { data: schoolResponse, isLoading: isLoadingSchool } = useGetMySchoolQuery();
  const schoolId = schoolResponse?.data?.id;
  const schoolName = schoolResponse?.data?.name;
  const { currentType } = useSchoolType();
  const registrationLink =
    schoolId && typeof window !== 'undefined'
      ? `${window.location.origin}/apply`
      : '';

  // Resend invitation mutation
  const [resendInvitation] = useResendPasswordResetForStudentMutation();

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const { data: studentsResponse, isLoading, isFetching, error } = useGetStudentsQuery(
    { schoolId: schoolId!, page, limit, schoolType: currentType || undefined, search: debouncedSearch.trim() || undefined, status: filter === 'all' ? undefined : filter },
    { skip: !schoolId }
  );
  const students = studentsResponse?.data?.items || [];
  const pagination = studentsResponse?.data;


  // Calculate stats
  const stats = useMemo(() => {
    const total = pagination?.total || 0;
    // Server-side counts cover every page; fall back to the current page only for older backends
    const counts = pagination?.statusCounts;
    const onPage = (status: string) => students.filter(s => s.user?.accountStatus === status).length;
    const active = counts?.active ?? onPage('ACTIVE');
    const pending = counts?.pending ?? onPage('SHADOW');
    const suspended = counts?.suspended ?? onPage('SUSPENDED');

    // With a status tab picked the server total is that tab's; "All" is the sum of the tabs.
    return { total: filter === 'all' ? total : active + pending + suspended, active, pending, suspended, left: counts?.left ?? 0 };
  }, [students, pagination, filter]);

  // Filter students by status and search
  const filteredStudents = useMemo(() => {
    let filtered = students;

    // Status and search both run on the server, across every page.

    return filtered;
  }, [students]);

  // Handle resend invitation
  const handleResendInvitation = async (studentId: string, studentName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!schoolId) return;

    setResendingStudentId(studentId);
    try {
      await resendInvitation({ schoolId, studentId }).unwrap();
      toast.success(`Invitation email resent to ${studentName}`);
    } catch (error: any) {
      toast.error(error?.data?.message || 'Failed to resend invitation');
    } finally {
      setResendingStudentId(null);
    }
  };

  const STATUS_TABS: { id: FilterType; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: stats.total },
    { id: 'active', label: 'Active', count: stats.active },
    { id: 'pending', label: 'Not set up', count: stats.pending },
    ...(stats.suspended > 0 ? [{ id: 'suspended' as FilterType, label: 'Suspended', count: stats.suspended }] : []),
    ...(stats.left > 0 || filter === 'left' ? [{ id: 'left' as FilterType, label: 'Left', count: stats.left }] : []),
  ];

  const nothingYet = !isLoading && !!pagination && stats.total === 0 && !debouncedSearch;
  const fullName = (s: { firstName: string; middleName?: string | null; lastName: string }) =>
    `${s.firstName} ${s.middleName ? `${s.middleName} ` : ''}${s.lastName}`;

  if (error) {
    const errorMessage = error && 'status' in error
      ? (error as any).data?.message || 'Failed to fetch students'
      : 'Failed to load students';

    return (
      <ProtectedRoute roles={['SCHOOL_ADMIN']}>
        <div className="w-full py-12 text-center">
          <p className="text-red-600 dark:text-red-400">{errorMessage}</p>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <div className="w-full space-y-6">
        {schoolId && (
          <LoisFocus
            context={{
              type: 'generic',
              schoolId,
              label: 'Students',
              path: '/dashboard/school/students',
            }}
          />
        )}

        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE }}
          className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
        >
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>Students</h1>
              <HelpVideoButton tutorial="students" />
            </div>
            <p className="mt-1 flex items-center gap-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
              {!pagination ? 'Everyone enrolled this term' : debouncedSearch ? `${stats.total.toLocaleString()} ${stats.total === 1 ? 'match' : 'matches'}` : `${stats.total.toLocaleString()} ${stats.total === 1 ? 'student' : 'students'} this term`}
              {isFetching && !isLoading && !debouncedSearch && (
                <span className="inline-flex items-center gap-1 text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-small)' }} aria-live="polite">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Updating
                </span>
              )}
            </p>
          </div>
          {!nothingYet && (
            <PermissionGate resource={PermissionResource.STUDENTS} type={PermissionType.WRITE}>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowRegistrationLinkModal(true)}
                  disabled={!schoolId}
                  title="Share the online application link"
                >
                  <Link2 className="mr-2 h-4 w-4" /> Application link
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setShowImportModal(true)}>
                  <FileSpreadsheet className="mr-2 h-4 w-4" /> Import
                </Button>
                <Button variant="primary" size="sm" onClick={() => setShowAdmissionModal(true)}>
                  <Plus className="mr-2 h-4 w-4" /> Add student
                </Button>
              </div>
            </PermissionGate>
          )}
        </motion.header>

        {(isLoading || isLoadingSchool) && !students.length ? (
          <div className="space-y-3" aria-busy="true">
            <div className="h-10 w-80 animate-pulse rounded-full bg-[var(--light-card)]" />
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-2xl bg-[var(--light-card)]" style={{ animationDelay: `${i * 80}ms` }} />
            ))}
          </div>
        ) : nothingYet ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE }}
            className="rounded-3xl border border-dashed border-[var(--light-border)] px-6 py-16 text-center"
          >
            <motion.span
              initial={{ scale: 0.6, rotate: -8, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.1 }}
              className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--light-card)] text-[var(--agora-blue)]"
            >
              <GraduationCap className="h-6 w-6" />
            </motion.span>
            <h2 className="mt-4 text-xl font-semibold">Admit your first students</h2>
            <p className="mx-auto mt-1 max-w-md text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
              Add them one at a time, import a spreadsheet, or send parents a link to apply online.
            </p>
            <PermissionGate resource={PermissionResource.STUDENTS} type={PermissionType.WRITE}>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                <Button variant="primary" onClick={() => setShowAdmissionModal(true)}>
                  <Plus className="mr-2 h-4 w-4" /> Add student
                </Button>
                <Button variant="ghost" onClick={() => setShowImportModal(true)}>
                  <FileSpreadsheet className="mr-2 h-4 w-4" /> Import a spreadsheet
                </Button>
                <Button variant="ghost" onClick={() => setShowRegistrationLinkModal(true)} disabled={!schoolId}>
                  <Link2 className="mr-2 h-4 w-4" /> Share application link
                </Button>
              </div>
            </PermissionGate>
          </motion.div>
        ) : (
          <>
            {/* Toolbar */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <Segmented<FilterType>
                aria-label="Status"
                value={filter}
                onChange={(v) => { setFilter(v); setPage(1); }}
                options={STATUS_TABS.map((t) => ({ value: t.id, label: t.label, count: t.count }))}
              />
              <div className="flex w-full items-center gap-2 lg:w-auto">
              <div className="relative w-full lg:w-80">
                <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--light-text-muted)]" />
                {isFetching && debouncedSearch && (
                  <Loader2 className="pointer-events-none absolute right-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 animate-spin text-[var(--light-text-muted)]" />
                )}
                <Input
                  type="text"
                  placeholder="Search name or student ID"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 rounded-full pl-9"
                />
              </div>
              <ViewToggle value={view} onChange={setView} className="shrink-0" />
              </div>
            </div>

            {/* Students */}
            {filteredStudents.length === 0 ? (
              <div className="rounded-3xl border border-[var(--light-border)] bg-white px-6 py-12 text-center text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
                {debouncedSearch ? `No student matches “${debouncedSearch}”.` : 'No students on this page.'}
              </div>
            ) : view === 'grid' ? (
              <motion.ul
                key={`grid-${filter}-${debouncedSearch}-${page}-${limit}`}
                initial="hidden"
                animate="show"
                variants={{ show: { transition: { staggerChildren: 0.025 } } }}
                className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
              >
                {filteredStudents.map((student) => {
                  const name = fullName(student);
                  const cls = student.enrollment
                    ? `${student.enrollment.classLevel}${student.enrollment.classArmName ? ` ${student.enrollment.classArmName}` : ''}`
                    : null;
                  const href = `/dashboard/school/students/${student.id}`;
                  return (
                    <motion.li
                      key={student.id}
                      variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE } } }}
                    >
                      <motion.div
                        role="link"
                        tabIndex={0}
                        whileHover={{ y: -2 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        onClick={() => router.push(href)}
                        onKeyDown={(e) => { if (e.key === 'Enter') router.push(href); }}
                        className="flex h-full cursor-pointer flex-col items-center gap-3 rounded-3xl border border-[var(--light-border)] bg-white px-4 pb-4 pt-5 text-center transition-colors hover:border-black/15 focus-visible:border-[var(--agora-blue)] focus-visible:outline-none"
                      >
                        <StudentAvatar size="lg" profileImage={student.profileImage} firstName={student.firstName} lastName={student.lastName} />
                        <div className="w-full min-w-0">
                          <PersonHover kind="student" id={student.id} className="justify-center"><p className="truncate font-medium text-[var(--light-text-primary)]" style={{ fontSize: 'var(--text-body)' }}>{name}</p></PersonHover>
                          <p className="truncate tabular-nums text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{student.uid}</p>
                        </div>
                        <div className="mt-auto flex w-full items-center justify-between gap-2 border-t border-[var(--light-border)] pt-3">
                          <span className="truncate text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>{cls ?? 'No class'}</span>
                          <AccountStatus status={student.user?.accountStatus} />
                        </div>
                      </motion.div>
                    </motion.li>
                  );
                })}
              </motion.ul>
            ) : (
              <div className="overflow-hidden rounded-3xl border border-[var(--light-border)] bg-white">
                <div
                  className="hidden grid-cols-[2.5rem_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_1rem] gap-4 border-b border-[var(--light-border)] px-5 py-2.5 text-[var(--light-text-muted)] md:grid"
                  style={{ fontSize: 'var(--text-tiny)' }}
                >
                  <span />
                  <span>Student</span>
                  <span>Class</span>
                  <span>Account</span>
                  <span />
                </div>
                <motion.ul
                  key={`${filter}-${debouncedSearch}-${page}-${limit}`}
                  initial="hidden"
                  animate="show"
                  variants={{ show: { transition: { staggerChildren: 0.03 } } }}
                >
                  {filteredStudents.map((student, i) => {
                    const name = fullName(student);
                    const cls = student.enrollment
                      ? `${student.enrollment.classLevel}${student.enrollment.classArmName ? ` ${student.enrollment.classArmName}` : ''}`
                      : null;
                    const status = student.user?.accountStatus;
                    return (
                      <motion.li
                        key={student.id}
                        variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE } } }}
                        className={cn(i > 0 && 'border-t border-[var(--light-border)]')}
                      >
                        <div
                          role="link"
                          tabIndex={0}
                          onClick={() => router.push(`/dashboard/school/students/${student.id}`)}
                          onKeyDown={(e) => { if (e.key === 'Enter') router.push(`/dashboard/school/students/${student.id}`); }}
                          className="group grid cursor-pointer grid-cols-[2.5rem_minmax(0,1fr)_1rem] items-center gap-4 px-5 py-3 transition-colors hover:bg-[var(--light-surface)] focus-visible:bg-[var(--light-surface)] focus-visible:outline-none md:grid-cols-[2.5rem_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_1rem]"
                        >
                          <StudentAvatar profileImage={student.profileImage} firstName={student.firstName} lastName={student.lastName} />
                          <div className="min-w-0">
                            <PersonHover kind="student" id={student.id} className="justify-center"><p className="truncate font-medium text-[var(--light-text-primary)]" style={{ fontSize: 'var(--text-body)' }}>{name}</p></PersonHover>
                            <p className="truncate tabular-nums text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                              {student.uid}
                              <span className="md:hidden">{cls ? ` · ${cls}` : ''}</span>
                            </p>
                          </div>
                          <div className="hidden min-w-0 md:block">
                            {cls ? (
                              <span className="inline-flex max-w-full truncate rounded-full bg-[var(--light-card)] px-2.5 py-0.5 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
                                {cls}
                              </span>
                            ) : (
                              <span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>No class</span>
                            )}
                          </div>
                          <div className="hidden min-w-0 items-center gap-2 md:flex">
                            <AccountStatus status={status} />
                            {status === 'SHADOW' && (
                              <PermissionGate resource={PermissionResource.STUDENTS} type={PermissionType.WRITE}>
                                <button
                                  type="button"
                                  onClick={(e) => handleResendInvitation(student.id, name, e)}
                                  disabled={resendingStudentId === student.id}
                                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[var(--agora-blue)] opacity-0 transition-opacity hover:bg-white group-hover:opacity-100 group-focus-within:opacity-100"
                                  style={{ fontSize: 'var(--text-tiny)' }}
                                >
                                  {resendingStudentId === student.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Mail className="h-3 w-3" />}
                                  Resend
                                </button>
                              </PermissionGate>
                            )}
                          </div>
                          <ChevronRight className="h-4 w-4 text-[var(--light-text-muted)] transition-transform group-hover:translate-x-0.5" />
                        </div>
                      </motion.li>
                    );
                  })}
                </motion.ul>
              </div>
            )}
          </>
        )}

        {/* Pagination */}
        {pagination && pagination.totalPages > 1 && (
          <Pagination
            currentPage={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={setPage}
            itemsPerPage={limit}
            onItemsPerPageChange={(newLimit) => {
              setLimit(newLimit);
              setPage(1);
            }}
            totalItems={pagination.total}
          />
        )}

        {/* Import Modal */}
        {schoolId && (
          <StudentImportModal
            isOpen={showImportModal}
            onClose={() => setShowImportModal(false)}
            schoolId={schoolId}
          />
        )}

        {/* Admission Modal */}
        <StudentAdmissionModal
          isOpen={showAdmissionModal}
          onClose={handleAdmissionModalClose}
          onRequestShareRegistrationLink={() => setShowRegistrationLinkModal(true)}
          fromTransferId={transferId}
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

export default function StudentsPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--light-text-muted)]" />
      </div>
    }>
      <StudentsPageContent />
    </Suspense>
  );
}

function AccountStatus({ status }: { status?: string }) {
  const look =
    status === 'SHADOW'
      ? { dot: 'bg-amber-400', text: 'Not set up' }
      : status === 'SUSPENDED'
        ? { dot: 'bg-red-500', text: 'Suspended' }
        : status === 'ARCHIVED'
          ? { dot: 'bg-gray-400', text: 'Archived' }
          : { dot: 'bg-emerald-500', text: 'Active' };
  return (
    <span className="inline-flex items-center gap-1.5 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
      <span className={cn('h-1.5 w-1.5 rounded-full', look.dot)} />
      {look.text}
    </span>
  );
}
