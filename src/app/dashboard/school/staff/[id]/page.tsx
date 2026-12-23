'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Button } from '@/components/ui/Button';
import { ChevronRight, Crown, Edit, Loader2, Mail, Phone, Send, Shield } from 'lucide-react';
import {
  useGetStaffMemberQuery,
  useGetAdminPermissionsQuery,
  useGetMySchoolQuery,
  useResendPasswordResetForStaffMutation,
  useGetClassesQuery,
  useGetTeacherTimetableClassesQuery,
  PermissionResource,
  PermissionType,
} from '@/lib/store/api/schoolAdminApi';
import { PermissionAssignmentModal } from '@/components/permissions/PermissionAssignmentModal';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource as PermissionResourceHook, PermissionType as PermissionTypeHook } from '@/hooks/usePermissions';
import { EditTeacherProfileModal } from '@/components/modals/EditTeacherProfileModal';
import { useSchoolType } from '@/hooks/useSchoolType';
import { useTeacherSubjects } from '@/hooks/useTeacherSubjects';
import { BackButton } from '@/components/ui/BackButton';
import toast from 'react-hot-toast';
import { hasPrincipalAccess } from '@/lib/constants/roles';
import { PERMISSION_TYPE_INFO, resourceLabel } from '@/lib/constants/permission-metadata';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { LoisFocus } from '@/components/ai/LoisFocus';
import { useGetTeacherHubQuery } from '@/lib/store/api/studentHubApi';
import { TeachingThisTerm, TeacherWeek, formClassRegisters } from '@/components/staff/TeacherTerm';

const EASE = [0.22, 1, 0.36, 1] as const;

export default function StaffDetailPage() {
  const params = useParams();
  const staffId = params.id as string;
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);

  // Get school ID and type
  const { data: schoolResponse } = useGetMySchoolQuery();
  const schoolId = schoolResponse?.data?.id;
  const { currentType: schoolType } = useSchoolType();

  // Get staff member data
  const { data: staffResponse, isLoading, error, refetch: refetchStaff } = useGetStaffMemberQuery(
    { schoolId: schoolId!, staffId },
    { skip: !schoolId || !staffId }
  );

  const staff = staffResponse?.data;
  const isTeacher = staff?.type === 'teacher';
  const isAdmin = staff?.type === 'admin';

  // Get admin permissions if this is an admin
  const {
    data: permissionsResponse,
    isLoading: isLoadingPermissions,
    isError: isPermissionsError,
    refetch: refetchPermissions,
  } = useGetAdminPermissionsQuery(
    { schoolId: schoolId!, adminId: staffId },
    { skip: !schoolId || !staffId || !isAdmin }
  );

  // Get classes assigned to teacher (only if teacher, not admin)
  // Always fetch ClassTeacher-based assignments (for PRIMARY/TERTIARY form teacher/assistant roles)
  const { data: classesResponse, isLoading: isLoadingClasses } = useGetClassesQuery(
    { schoolId: schoolId!, teacherId: isTeacher ? staffId : undefined },
    { skip: !schoolId || !staffId || !isTeacher }
  );

  // Always fetch timetable-based assignments (for SECONDARY schools)
  // The backend has fallback logic to get the active term if termId is not provided
  const { data: timetableClassesResponse, isLoading: isLoadingTimetableClasses } = useGetTeacherTimetableClassesQuery(
    { schoolId: schoolId!, teacherId: staffId },
    { skip: !schoolId || !staffId || !isTeacher }
  );

  // Filter ClassTeacher-based classes to PRIMARY/TERTIARY only (SECONDARY uses timetable)
  const allTeacherClasses = classesResponse?.data || [];
  const teacherClasses = allTeacherClasses.filter(
    (c: any) => c.type === 'PRIMARY' || c.type === 'TERTIARY'
  );
  const timetableClasses = timetableClassesResponse?.data;
  // Score sheets, scheme progress, the week and form-class registers, in one read
  const { currentData: hubResponse } = useGetTeacherHubQuery(
    { schoolId: schoolId!, teacherId: staffId },
    { skip: !schoolId || !staffId || !isTeacher }
  );
  const hub = hubResponse?.data;
  const permissions = permissionsResponse?.data?.permissions || [];
  // Matches the backend rule in PermissionService: principal-tier admins have
  // permanent full access and no editable permission rows. Read the tier, since
  // a title like "Headteacher" carries no authority of its own.
  const isPrincipal = isAdmin && hasPrincipalAccess(staff);

  // Get teacher subjects (for teachers with subject competencies - mainly SECONDARY, but can include PRIMARY/TERTIARY)
  const {
    subjects: teacherSubjects,
    isLoading: isLoadingSubjects,
  } = useTeacherSubjects({
    schoolId,
    teacherId: staffId,
    skip: !isTeacher || !schoolId,
  });

  // Resend password reset mutation
  const [resendPasswordReset, { isLoading: isResendingPasswordReset }] = useResendPasswordResetForStaffMutation();

  // Check if user hasn't set their password yet
  const hasNotSetPassword = staff?.user?.accountStatus === 'SHADOW';

  const handleResendPasswordReset = async () => {
    if (!schoolId || !staffId) return;

    try {
      await resendPasswordReset({ schoolId, staffId }).unwrap();
      toast.success('Password reset email sent successfully');
    } catch (error: any) {
      toast.error(error?.data?.message || 'Failed to send password reset email');
    }
  };

  const fullName = `${staff?.firstName ?? ''} ${staff?.lastName ?? ''}`.trim();
  const roleLabel = staff?.role ? staff.role.charAt(0).toUpperCase() + staff.role.slice(1) : isAdmin ? 'Administrator' : 'Teacher';
  const accountStatus = staff?.user?.accountStatus ?? (staff?.status === 'active' ? 'ACTIVE' : 'SHADOW');
  // Every section's timetable (the older count covers Secondary only)
  const teachingCount = hub ? new Set(hub.classes.map((c) => c.armId)).size : timetableClasses?.totalClasses ?? 0;
  const periodsCount = hub ? hub.timetable.lessonsPerWeek : timetableClasses?.totalPeriods ?? 0;
  const loadingTeaching = isLoadingClasses || isLoadingTimetableClasses;

  if (isLoading) {
    return (
      <ProtectedRoute roles={['SCHOOL_ADMIN']}>
        <div className="space-y-5" aria-busy="true">
          <div className="h-9 w-24 animate-pulse rounded-full bg-[var(--light-card)]" />
          <div className="flex items-center gap-5">
            <div className="h-24 w-24 animate-pulse rounded-3xl bg-[var(--light-card)]" />
            <div className="space-y-2">
              <div className="h-7 w-56 animate-pulse rounded-full bg-[var(--light-card)]" />
              <div className="h-4 w-40 animate-pulse rounded-full bg-[var(--light-card)]" />
            </div>
          </div>
          <div className="h-28 animate-pulse rounded-3xl bg-[var(--light-card)]" />
          <div className="h-56 animate-pulse rounded-3xl bg-[var(--light-card)]" />
        </div>
      </ProtectedRoute>
    );
  }

  if (error || !staff) {
    return (
      <ProtectedRoute roles={['SCHOOL_ADMIN']}>
        <div className="w-full">
          <BackButton fallbackUrl="/dashboard/school/staff" className="mb-4" />
          <div className="rounded-3xl border border-dashed border-[var(--light-border)] py-16 text-center text-[var(--light-text-muted)]">
            We couldn’t find this person. They may have been removed.
          </div>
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
              type: 'staff',
              schoolId,
              teacherId: isTeacher ? staffId : undefined,
              label: fullName,
              path: `/dashboard/school/staff/${staffId}`,
            }}
          />
        )}

        <BackButton fallbackUrl="/dashboard/school/staff" />

        {/* Who they are */}
        <motion.header
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE }}
          className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between"
        >
          <div className="flex items-center gap-5">
            <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 20 }}>
              <Portrait profileImage={staff.profileImage || null} firstName={staff.firstName} lastName={staff.lastName} />
            </motion.div>
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>{fullName}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5',
                    isPrincipal ? 'bg-purple-50 text-purple-700' : 'bg-[var(--light-card)] text-[var(--light-text-secondary)]',
                  )}
                  style={{ fontSize: 'var(--text-small)' }}
                >
                  {isPrincipal && <Crown className="h-3 w-3" />}
                  {roleLabel}
                </span>
                <StatusDot status={accountStatus} />
                {staff.isTemporary && (
                  <span className="rounded-full border border-[var(--light-border)] px-2.5 py-0.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>Temporary</span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
                {staff.email && (
                  <a href={`mailto:${staff.email}`} className="inline-flex items-center gap-1.5 hover:text-[var(--agora-blue)]">
                    <Mail className="h-3.5 w-3.5" /> {staff.email}
                  </a>
                )}
                {staff.phone && (
                  <a href={`tel:${staff.phone}`} className="inline-flex items-center gap-1.5 hover:text-[var(--agora-blue)]">
                    <Phone className="h-3.5 w-3.5" /> {staff.phone}
                  </a>
                )}
              </div>
            </div>
          </div>
          <PermissionGate resource={PermissionResourceHook.STAFF} type={PermissionTypeHook.WRITE}>
            <div className="flex shrink-0 items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowEditProfileModal(true)}>
                <Edit className="mr-1.5 h-4 w-4" /> Edit
              </Button>
            </div>
          </PermissionGate>
        </motion.header>

        {/* Invite still open */}
        {hasNotSetPassword && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.4, ease: EASE }}
            className="flex flex-col gap-3 rounded-2xl bg-amber-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3 text-amber-900">
              <Send className="mt-0.5 h-4 w-4 shrink-0" />
              <p style={{ fontSize: 'var(--text-small)' }}>
                <span className="font-semibold">{staff.firstName} hasn’t signed in yet.</span> The invite went to {staff.email || 'their email'}. Send it again if it got lost.
              </p>
            </div>
            <PermissionGate resource={PermissionResourceHook.STAFF} type={PermissionTypeHook.WRITE}>
              <Button variant="outline" size="sm" onClick={handleResendPasswordReset} disabled={isResendingPasswordReset} className="shrink-0 bg-white">
                {isResendingPasswordReset ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Send className="mr-1.5 h-4 w-4" />}
                Resend invite
              </Button>
            </PermissionGate>
          </motion.div>
        )}

        {isTeacher && (
          <>
            {/* At a glance */}
            <Panel delay={0.12}>
              <div className="grid grid-cols-2 divide-[var(--light-border)] md:grid-cols-4 md:divide-x">
                <Figure label="Teaching" value={loadingTeaching ? '–' : teachingCount} sub={teachingCount === 1 ? 'class' : 'classes'} />
                <Figure label="Periods" value={loadingTeaching ? '–' : periodsCount} sub="a week" />
                <Figure label="Form class" value={loadingTeaching ? '–' : teacherClasses.length} sub={teacherClasses.length === 1 ? 'class' : 'classes'} />
                <Figure label="Can teach" value={isLoadingSubjects ? '–' : teacherSubjects?.length ?? 0} sub={(teacherSubjects?.length ?? 0) === 1 ? 'subject' : 'subjects'} />
              </div>
            </Panel>

            {/* What they teach */}
            <Panel delay={0.18} title="Teaching this term" hint={timetableClasses?.classes?.length ? 'From the timetable' : undefined}>
              {hub && hub.classes.length > 0 ? (
                <TeachingThisTerm hub={hub} />
              ) : loadingTeaching ? (
                <RowsSkeleton />
              ) : (timetableClasses?.classes?.length ?? 0) === 0 ? (
                <Empty>
                  Not on any timetable yet. Classes appear here once {staff.firstName} is given periods.{' '}
                  <Link href="/dashboard/school/timetables" className="text-[var(--agora-blue)] hover:underline">Open timetables</Link>
                </Empty>
              ) : (
                <ul>
                  {timetableClasses!.classes.map((c: any, i: number) => (
                    <li key={c.classId} className={cn(i > 0 && 'border-t border-[var(--light-border)]')}>
                      <Link href={`/dashboard/school/courses/${c.classId}`} className="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-[var(--light-surface)]">
                        <span className="w-24 shrink-0 font-medium">{c.className}</span>
                        <span className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                          {c.subjects.map((s: any) => (
                            <span key={s.subjectId} className="rounded-full bg-[var(--light-card)] px-2.5 py-0.5 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-tiny)' }}>
                              {s.subjectName} <span className="tabular-nums text-[var(--light-text-muted)]">· {s.periodCount}</span>
                            </span>
                          ))}
                        </span>
                        <span className="shrink-0 tabular-nums text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>{c.totalPeriods} {c.totalPeriods === 1 ? 'period' : 'periods'}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--light-text-muted)] transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            {hub && hub.timetable.days.length > 0 && (
              <Panel delay={0.2} title="Their week" hint={`${hub.timetable.lessonsPerWeek} lessons`}>
                <TeacherWeek hub={hub} />
              </Panel>
            )}

            {teacherClasses.length > 0 && (
              <Panel delay={0.22} title="Form class">
                <ul>
                  {teacherClasses.map((c: any, i: number) => {
                    const a = c.teachers?.find((t: any) => t.teacherId === staffId);
                    return (
                      <li key={c.id} className={cn(i > 0 && 'border-t border-[var(--light-border)]')}>
                        <Link href={`/dashboard/school/courses/${c.id}`} className="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-[var(--light-surface)]">
                          <span className="flex-1 font-medium">{c.name}</span>
                          <span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                            {a?.isPrimary ? 'Form teacher' : 'Assistant'} · {c.studentsCount || 0} students
                            {(() => {
                              const reg = formClassRegisters(hub?.formClasses.find((f) => f.armId === c.id));
                              return reg ? <> · {reg}</> : null;
                            })()}
                          </span>
                          <ChevronRight className="h-4 w-4 text-[var(--light-text-muted)] transition-transform group-hover:translate-x-0.5" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </Panel>
            )}

            <Panel delay={0.26} title="Subjects they can teach">
              {isLoadingSubjects ? (
                <RowsSkeleton rows={1} />
              ) : !teacherSubjects?.length ? (
                <Empty>
                  None yet. Add {staff.firstName} to subjects so they can be put on the timetable.{' '}
                  <Link href="/dashboard/school/subjects" className="text-[var(--agora-blue)] hover:underline">Open subjects</Link>
                </Empty>
              ) : (
                <div className="flex flex-wrap gap-2 px-5 py-4">
                  {teacherSubjects.map((s) => (
                    <span key={s.id} className="inline-flex items-center gap-2 rounded-full border border-[var(--light-border)] px-3 py-1" style={{ fontSize: 'var(--text-small)' }}>
                      {s.name}
                      {s.classLevelName && <span className="text-[var(--light-text-muted)]">{s.classLevelName}</span>}
                      <span className={cn('h-1.5 w-1.5 rounded-full', s.assignedClassCount > 0 ? 'bg-emerald-500' : 'bg-amber-400')} title={s.assignedClassCount > 0 ? `Teaching ${s.assignedClassCount}` : 'Not on a class yet'} />
                    </span>
                  ))}
                </div>
              )}
            </Panel>
          </>
        )}

        {isAdmin && (
          <Panel
            delay={0.12}
            title="Access"
            action={
              !isPrincipal ? (
                <PermissionGate resource={PermissionResourceHook.STAFF} type={PermissionTypeHook.ADMIN}>
                  <Button variant="outline" size="sm" onClick={() => setShowPermissionModal(true)}>
                    <Shield className="mr-1.5 h-4 w-4" /> Change access
                  </Button>
                </PermissionGate>
              ) : undefined
            }
          >
            {isPrincipal ? (
              <div className="flex items-start gap-3 px-5 py-5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-purple-50 text-purple-700"><Crown className="h-4 w-4" /></span>
                <div>
                  <p className="font-medium">Full access</p>
                  <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>Principal level: everything in the school, with nothing to switch on or off.</p>
                </div>
              </div>
            ) : isLoadingPermissions ? (
              <RowsSkeleton />
            ) : isPermissionsError ? (
              <Empty>
                The list didn’t load. That isn’t the same as no access.{' '}
                <button type="button" onClick={() => refetchPermissions()} className="text-[var(--agora-blue)] hover:underline">Try again</button>
              </Empty>
            ) : permissions.length === 0 ? (
              <Empty>No access yet. {staff.firstName} can sign in but won’t see any school data.</Empty>
            ) : (
              <ul>
                {Object.entries(
                  permissions.reduce((acc, perm) => {
                    (acc[perm.resource] ||= []).push(perm);
                    return acc;
                  }, {} as Record<PermissionResource, typeof permissions>),
                ).map(([resource, perms], i) => (
                  <li key={resource} className={cn('flex items-center gap-4 px-5 py-3', i > 0 && 'border-t border-[var(--light-border)]')}>
                    <span className="flex-1 font-medium" style={{ fontSize: 'var(--text-body)' }}>{resourceLabel(resource)}</span>
                    <span className="flex flex-wrap justify-end gap-1.5">
                      {perms.map((p) => (
                        <span key={p.id} className="rounded-full bg-[var(--light-card)] px-2.5 py-0.5 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-tiny)' }}>
                          {PERMISSION_TYPE_INFO[p.type]?.label ?? p.type}
                        </span>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}

        {/* The small print */}
        <Panel delay={0.3} title="Details">
          <dl className="grid grid-cols-1 gap-x-8 gap-y-4 px-5 py-4 sm:grid-cols-3">
            <Detail label="Staff ID" value={staff.employeeId || '—'} />
            <Detail label="Added" value={new Date(staff.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} />
            <Detail label="Employment" value={staff.isTemporary ? 'Temporary' : 'Permanent'} />
          </dl>
        </Panel>

        {/* Permission Assignment Modal */}
        {showPermissionModal && isAdmin && (
          <PermissionAssignmentModal
            isOpen={showPermissionModal}
            onClose={() => setShowPermissionModal(false)}
            adminId={staffId}
            adminName={`${staff.firstName} ${staff.lastName}`}
            adminRole={staff.role || 'Administrator'}
            accessTier={staff.accessTier}
          />
        )}

        {/* Edit Profile Modal */}
        {showEditProfileModal && staff && (
          <EditTeacherProfileModal
            isOpen={showEditProfileModal}
            onClose={() => setShowEditProfileModal(false)}
            teacher={{
              id: staff.id,
              firstName: staff.firstName,
              lastName: staff.lastName,
              phone: staff.phone,
              subject: staff.subject,
              isTemporary: staff.isTemporary,
              role: staff.role,
              profileImage: staff.profileImage || null,
            }}
            schoolId={schoolId!}
            staffType={staff.type}
            schoolType={schoolType ?? undefined}
            onSuccess={() => {
              // Refetch staff data
              refetchStaff();
            }}
          />
        )}
      </div>
    </ProtectedRoute>
  );
}

function Portrait({ profileImage, firstName, lastName }: { profileImage: string | null; firstName?: string; lastName?: string }) {
  const [failed, setFailed] = useState(false);
  const initials = `${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`.toUpperCase() || '?';
  return profileImage && !failed ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={profileImage} alt="" onError={() => setFailed(true)} className="h-24 w-24 shrink-0 rounded-3xl object-cover" />
  ) : (
    <div className="grid h-24 w-24 shrink-0 place-items-center rounded-3xl bg-[var(--avatar-placeholder-bg)] text-2xl font-semibold text-[var(--avatar-placeholder-text)]">{initials}</div>
  );
}

function StatusDot({ status }: { status: string }) {
  const look =
    status === 'ACTIVE' ? { dot: 'bg-emerald-500', text: 'Signed in' }
    : status === 'SUSPENDED' ? { dot: 'bg-red-500', text: 'Suspended' }
    : status === 'ARCHIVED' ? { dot: 'bg-gray-400', text: 'Archived' }
    : { dot: 'bg-amber-400', text: 'Invite not accepted' };
  return (
    <span className="inline-flex items-center gap-1.5 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
      <span className={cn('h-1.5 w-1.5 rounded-full', look.dot)} /> {look.text}
    </span>
  );
}

function Panel({ title, hint, action, delay = 0, children }: { title?: string; hint?: string; action?: React.ReactNode; delay?: number; children: React.ReactNode }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4, ease: EASE }}
      className="overflow-hidden rounded-3xl border border-[var(--light-border)] bg-white"
    >
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-[var(--light-border)] px-5 py-3.5">
          <h2 className="font-semibold" style={{ fontSize: 'var(--text-body)' }}>{title}</h2>
          {action ?? (hint && <span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{hint}</span>)}
        </div>
      )}
      {children}
    </motion.section>
  );
}

function Figure({ label, value, sub }: { label: string; value: number | string; sub: string }) {
  return (
    <div className="px-5 py-4">
      <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{label}</p>
      <p className="mt-0.5 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{sub}</p>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{label}</dt>
      <dd className="mt-0.5" style={{ fontSize: 'var(--text-body)' }}>{value}</dd>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-5 py-5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>{children}</p>;
}

function RowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2 px-5 py-4" aria-busy="true">
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="h-8 animate-pulse rounded-xl bg-[var(--light-card)]" />)}
    </div>
  );
}
