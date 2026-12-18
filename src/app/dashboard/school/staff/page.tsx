'use client';

import { PersonHover } from '@/components/people/PersonHover';
import { Segmented } from '@/components/ui/Segmented';
import { HelpVideoButton } from '@/components/ui/HelpVideoButton';
import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui';
import { Users, Plus, FileSpreadsheet, Search, BookOpen, Mail, Loader2, Trash2, GraduationCap, ShieldCheck, Crown, ChevronRight, LayoutGrid } from 'lucide-react';
import { useGetStaffListQuery, useGetMySchoolQuery, useResendPasswordResetForStaffMutation, useDeleteAdminMutation, useDeleteTeacherMutation } from '@/lib/store/api/schoolAdminApi';
import { LiveStatusBadge } from '@/components/ui/LiveStatusBadge';
import { useSelector } from 'react-redux';
import { RootState } from '@/lib/store/store';
import { Modal } from '@/components/ui/Modal';
import { hasPrincipalAccess, isSchoolOwnerRole, type AdminAccessTier } from '@/lib/constants/roles';
import { useSchoolType } from '@/hooks/useSchoolType';
import { getTerminology } from '@/lib/utils/terminology';
import { PermissionAssignmentModal } from '@/components/permissions/PermissionAssignmentModal';
import { AccessTierModal } from '@/components/permissions/AccessTierModal';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import { StaffImportModal } from '@/components/modals/StaffImportModal';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { ViewToggle, usePersistedView } from '@/components/ui/ViewToggle';
import { TeacherTeachingSheetStandalone } from '@/components/subjects/TeacherTeachingSheet';

const EASE = [0.22, 1, 0.36, 1] as const;

type FilterType = 'all' | 'active' | 'pending' | 'suspended';

export default function StaffPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [filter, setFilter] = useState<FilterType>('all');
  const [view, setView] = usePersistedView('staff', 'list');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  // Pages of 25; small schools see everyone at once, big ones page through.
  const [itemsPerPage, setItemsPerPage] = useState(25);
  const [selectedAdminForPermissions, setSelectedAdminForPermissions] = useState<{
    id: string;
    name: string;
    role: string;
    accessTier: AdminAccessTier | null;
  } | null>(null);
  const [adminForTierChange, setAdminForTierChange] = useState<{
    admin: { id: string; name: string; role: string; accessTier: AdminAccessTier | null };
    target: AdminAccessTier;
  } | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  // Teacher whose "what they teach" sheet is open. ?teach=<id> opens it (used right after adding a teacher).
  const [teachTeacherId, setTeachTeacherId] = useState<string | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('teach');
    if (!id) return;
    setTeachTeacherId(id);
    window.history.replaceState(null, '', window.location.pathname);
  }, []);
  const [staffToDelete, setStaffToDelete] = useState<{ id: string; type: 'admin' | 'teacher'; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const user = useSelector((state: RootState) => state.auth.user);

  // Use the adminRole from the school profile as the source of truth
  const { data: schoolResponse, isLoading: isLoadingSchool } = useGetMySchoolQuery();
  const schoolId = schoolResponse?.data?.id || user?.schoolId;
  const currentProfileId = schoolResponse?.data?.currentAdmin?.id;
  const currentProfileRole = schoolResponse?.data?.currentAdmin?.role;

  // Mirrors the backend delete hierarchy in AdminService.deleteAdmin. Owner is a
  // seat (title the system writes); "principal level" is authority, so it reads
  // the tier — a job title never decides who can delete whom.
  const currentAdmin = schoolResponse?.data?.currentAdmin;
  const currentIsOwner = isSchoolOwnerRole(currentProfileRole || user?.adminRole);
  const currentIsPrincipal =
    hasPrincipalAccess(currentAdmin) || user?.adminAccessTier === 'PRINCIPAL';

  const canDeleteStaff = (staffMember: any) => {
    // 1. School owner cannot be deleted
    if (isSchoolOwnerRole(staffMember.role)) return false;

    // 2. Cannot delete yourself
    if (staffMember.userId === user?.id || staffMember.id === currentProfileId || staffMember.id === user?.profileId) return false;

    // 3. School owner can delete anyone else (teachers, admins, principals)
    if (currentIsOwner) return true;

    // 4. Principal-tier admins can delete teachers and STAFF-tier admins.
    //    Teachers have no tier, so they read as STAFF here, which is correct.
    if (currentIsPrincipal && !hasPrincipalAccess(staffMember)) return true;

    return false;
  };

  // Editing someone's permission rows. Principal-tier admins may do it, which
  // matches PermissionService.assignPermissions — teachers have no rows to edit.
  const canManageAccess = (staffMember: any) =>
    staffMember.type === 'admin' &&
    currentIsPrincipal &&
    staffMember.id !== currentProfileId;

  // Moving someone between tiers is owner-only, both directions, matching
  // assertCanGrantPrincipalTier. A principal must not be able to unseat a peer,
  // and the owner seat itself cannot be moved.
  const canChangeTier = (staffMember: any) =>
    staffMember.type === 'admin' &&
    currentIsOwner &&
    !isSchoolOwnerRole(staffMember.role) &&
    staffMember.id !== currentProfileId;

  const openAccessFor = (staffMember: any) =>
    setSelectedAdminForPermissions({
      id: staffMember.id,
      name: `${staffMember.firstName} ${staffMember.lastName}`,
      role: staffMember.role || 'Administrator',
      accessTier: staffMember.accessTier ?? null,
    });

  const openTierChangeFor = (staffMember: any) =>
    setAdminForTierChange({
      admin: {
        id: staffMember.id,
        name: `${staffMember.firstName} ${staffMember.lastName}`,
        role: staffMember.role || 'Administrator',
        accessTier: staffMember.accessTier ?? null,
      },
      target: hasPrincipalAccess(staffMember) ? 'STAFF' : 'PRINCIPAL',
    });


  // Get school type and terminology
  const { currentType } = useSchoolType();
  const terminology = getTerminology(currentType);

  // Resend invitation mutation
  const [resendInvitation, { isLoading: isResending }] = useResendPasswordResetForStaffMutation();
  const [resendingStaffId, setResendingStaffId] = useState<string | null>(null);

  // Delete mutations
  const [deleteAdmin] = useDeleteAdminMutation();
  const [deleteTeacher] = useDeleteTeacherMutation();

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch staff list from API
  const {
    data: staffResponse,
    isLoading,
    error,
    refetch,
  } = useGetStaffListQuery({
    page: currentPage,
    limit: itemsPerPage,
    search: debouncedSearch || undefined,
    role: roleFilter !== 'All' ? roleFilter : undefined,
    schoolType: currentType || undefined,
    status: filter === 'all' ? undefined : filter,
  });

  const staffList = staffResponse?.data;
  const staff = staffList?.items || [];
  const meta = staffList?.meta;
  const availableRoles = useMemo(() => {
    const seen = new Set<string>();

    return (staffList?.availableRoles || []).filter((role) => {
      const normalizedRole = role.trim().toLowerCase();

      if (!normalizedRole || normalizedRole === 'all' || seen.has(normalizedRole)) {
        return false;
      }

      seen.add(normalizedRole);
      return true;
    });
  }, [staffList?.availableRoles]);

  // Calculate stats from full filtered set, not the current page
  const stats = useMemo(() => {
    const total = meta?.total || 0;
    if (meta?.statusCounts) {
      const c = meta.statusCounts;
      return {
        // With a status tab picked the server total is that tab's; "All" is the sum of the tabs.
        total: filter === 'all' ? total : c.active + c.pending + c.suspended,
        active: meta.statusCounts.active,
        pending: meta.statusCounts.pending,
        suspended: meta.statusCounts.suspended,
      };
    }
    const visible = staff.filter((s) => !isSchoolOwnerRole(s.role));
    return {
      total,
      active: visible.filter((s) => s.accountStatus === 'ACTIVE').length,
      pending: visible.filter((s) => s.accountStatus === 'SHADOW').length,
      suspended: visible.filter((s) => s.accountStatus === 'SUSPENDED').length,
    };
  }, [staff, meta, filter]);

  // Filter staff by status
  const filteredStaff = useMemo(() => {
    let result = staff;

    // Filter out School Owner role
    result = result.filter(s => {
      const role = (s.role || '').toLowerCase().trim().replace(/[\s_-]+/g, '');
      return role !== 'schoolowner';
    });

    return result; // status is filtered on the server
  }, [staff]);

  // Get initials from name
  const getInitials = (firstName?: string, lastName?: string) => {
    const first = firstName?.[0]?.toUpperCase() || '';
    const last = lastName?.[0]?.toUpperCase() || '';
    return first + last || '?';
  };

  // Avatar component for staff
  const StaffAvatar = ({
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
    const [imageError, setImageError] = useState(false);
    const box = size === 'lg' ? 'h-14 w-14' : 'h-10 w-10';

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

  // Row actions, shared by the list and the grid.
  const staffActions = (m: (typeof filteredStaff)[number], name: string, reveal: string) => (
        <PermissionGate resource={PermissionResource.STAFF} type={PermissionType.WRITE}>
          <div className={cn('flex items-center gap-0.5 transition-opacity', reveal)}>
            {m.accountStatus === 'SHADOW' && (
              <RowAction
                label="Resend invite"
                onClick={(e) => handleResendInvitation(m.id, name, e)}
                busy={resendingStaffId === m.id}
              >
                <Mail className="h-4 w-4" />
              </RowAction>
            )}
            {m.type === 'teacher' && (currentType === 'PRIMARY' || currentType === 'SECONDARY') && (
              <RowAction label="What they teach" onClick={(e) => { e.stopPropagation(); setTeachTeacherId(m.id); }}>
                <LayoutGrid className="h-4 w-4" />
              </RowAction>
            )}
            {canManageAccess(m) && (
              <RowAction label="Manage access" onClick={(e) => { e.stopPropagation(); openAccessFor(m); }}>
                <ShieldCheck className="h-4 w-4" />
              </RowAction>
            )}
            {canChangeTier(m) && (
              <RowAction
                label={hasPrincipalAccess(m) ? 'Remove principal-level access' : 'Give principal-level access'}
                onClick={(e) => { e.stopPropagation(); openTierChangeFor(m); }}
              >
                <Crown className="h-4 w-4" />
              </RowAction>
            )}
            {canDeleteStaff(m) && (
              <RowAction
                label="Remove"
                danger
                onClick={(e) => { e.stopPropagation(); setStaffToDelete({ id: m.id, type: m.type, name }); }}
              >
                <Trash2 className="h-4 w-4" />
              </RowAction>
            )}
          </div>
        </PermissionGate>
  );

  // Handle resend invitation
  const handleResendInvitation = async (staffId: string, staffName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!schoolId) return;

    setResendingStaffId(staffId);
    try {
      await resendInvitation({ schoolId, staffId }).unwrap();
      toast.success(`Invitation email resent to ${staffName}`);
    } catch (error: any) {
      toast.error(error?.data?.message || 'Failed to resend invitation');
    } finally {
      setResendingStaffId(null);
    }
  };

  // Handle delete staff
  const handleDeleteStaff = async () => {
    if (!staffToDelete || !schoolId) return;

    setIsDeleting(true);
    try {
      if (staffToDelete.type === 'admin') {
        await deleteAdmin({ schoolId, adminId: staffToDelete.id }).unwrap();
      } else {
        await deleteTeacher({ schoolId, teacherId: staffToDelete.id }).unwrap();
      }
      toast.success(`${staffToDelete.name} deleted successfully`);
      setStaffToDelete(null);
      refetch();
    } catch (error: any) {
      toast.error(error?.data?.message || 'Failed to delete staff member');
    } finally {
      setIsDeleting(false);
    }
  };
  const STATUS_TABS: { id: FilterType; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: stats.total },
    { id: 'active', label: 'Signed in', count: stats.active },
    { id: 'pending', label: 'Invited', count: stats.pending },
    ...(stats.suspended > 0 ? [{ id: 'suspended' as FilterType, label: 'Suspended', count: stats.suspended }] : []),
  ];

  const nothingYet = !isLoading && stats.total === 0 && !debouncedSearch && roleFilter === 'All';

  if (error) {
    const errorMessage = error && 'status' in error
      ? (error as any).data?.message || 'Failed to fetch staff'
      : 'Failed to load staff';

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
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE }}
          className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
        >
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>Staff</h1>
              <HelpVideoButton tutorial="staff" />
            </div>
            <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
              Teachers and administrators at your school
            </p>
          </div>
          {!nothingYet && (
            <PermissionGate resource={PermissionResource.STAFF} type={PermissionType.WRITE}>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => setShowImportModal(true)}>
                  <FileSpreadsheet className="mr-2 h-4 w-4" /> Import
                </Button>
                <Link href="/dashboard/school/staff/add">
                  <Button variant="primary" size="sm">
                    <Plus className="mr-2 h-4 w-4" /> Add staff
                  </Button>
                </Link>
              </div>
            </PermissionGate>
          )}
        </motion.header>

        {(isLoading || isLoadingSchool) && !staff.length ? (
          <div className="space-y-3" aria-busy="true">
            <div className="h-10 w-80 animate-pulse rounded-full bg-[var(--light-card)]" />
            {[0, 1, 2, 3].map((i) => (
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
              <Users className="h-6 w-6" />
            </motion.span>
            <h2 className="mt-4 text-xl font-semibold">Bring your team in</h2>
            <p className="mx-auto mt-1 max-w-sm text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
              Add teachers and administrators. Each one gets an email invite to sign in.
            </p>
            <PermissionGate resource={PermissionResource.STAFF} type={PermissionType.WRITE}>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                <Link href="/dashboard/school/staff/add">
                  <Button variant="primary"><Plus className="mr-2 h-4 w-4" /> Add staff</Button>
                </Link>
                <Button variant="ghost" onClick={() => setShowImportModal(true)}>
                  <FileSpreadsheet className="mr-2 h-4 w-4" /> Import a spreadsheet
                </Button>
              </div>
            </PermissionGate>
          </motion.div>
        ) : (
          <>
            {/* Toolbar: status tabs, search, role */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <Segmented<FilterType>
                aria-label="Status"
                value={filter}
                onChange={(v) => { setFilter(v); setCurrentPage(1); }}
                options={STATUS_TABS.map((t) => ({ value: t.id, label: t.label, count: t.count }))}
              />
              <div className="flex items-center gap-2">
                <div className="relative w-full lg:w-72">
                  <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--light-text-muted)]" />
                  <Input
                    type="text"
                    placeholder="Search name, email or subject"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-9 rounded-full pl-9"
                  />
                </div>
                {availableRoles.length > 1 && (
                  <Select
                    value={roleFilter}
                    onChange={(e) => { setRoleFilter(e.target.value); setCurrentPage(1); }}
                    wrapperClassName="w-36 shrink-0"
                    className="h-9 rounded-full px-3 py-1.5 text-[var(--text-small)]"
                  >
                    <option value="All">Every role</option>
                    {availableRoles.map((role) => <option key={role} value={role}>{role}</option>)}
                  </Select>
                )}
                <ViewToggle value={view} onChange={setView} className="shrink-0" />
              </div>
            </div>

            {/* People */}
            {filteredStaff.length === 0 ? (
              <div className="rounded-3xl border border-[var(--light-border)] bg-white px-6 py-12 text-center text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
                {debouncedSearch ? `No one matches “${debouncedSearch}”.` : 'No one here yet.'}
              </div>
            ) : view === 'grid' ? (
              <motion.ul
                key={`grid-${filter}-${roleFilter}-${debouncedSearch}-${currentPage}`}
                initial="hidden"
                animate="show"
                variants={{ show: { transition: { staggerChildren: 0.03 } } }}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
              >
                {filteredStaff.map((m) => {
                  const name = `${m.firstName} ${m.lastName}`;
                  const isPrimaryTeacher = m.type === 'teacher' && currentType === 'PRIMARY';
                  const detail = isPrimaryTeacher ? (m.assignedClass?.name ?? null) : m.subject;
                  const href = `/dashboard/school/staff/${m.id}`;
                  return (
                    <motion.li
                      key={m.id}
                      variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE } } }}
                    >
                      <motion.div
                        role="link"
                        tabIndex={0}
                        whileHover={{ y: -2 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        onClick={() => router.push(href)}
                        onKeyDown={(e) => { if (e.key === 'Enter') router.push(href); }}
                        className="group relative flex h-full cursor-pointer flex-col gap-4 rounded-3xl border border-[var(--light-border)] bg-white p-4 transition-colors hover:border-black/15 focus-visible:border-[var(--agora-blue)] focus-visible:outline-none"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <StaffAvatar size="lg" profileImage={m.profileImage} firstName={m.firstName} lastName={m.lastName} />
                          {staffActions(m, name, 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100')}
                        </div>
                        <div className="min-w-0">
                          <PersonHover kind={m.type === 'teacher' ? 'teacher' : 'admin'} id={m.id}>
                            <p className="truncate font-medium text-[var(--light-text-primary)]" style={{ fontSize: 'var(--text-body)' }}>{name}</p>
                          </PersonHover>
                          <p className="truncate text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>{m.email || 'No email'}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5',
                                hasPrincipalAccess(m) ? 'bg-purple-50 text-purple-700' : 'bg-[var(--light-card)] text-[var(--light-text-secondary)]',
                              )}
                              style={{ fontSize: 'var(--text-small)' }}
                            >
                              {hasPrincipalAccess(m) && <Crown className="h-3 w-3 shrink-0" />}
                              {m.role ? m.role.charAt(0).toUpperCase() + m.role.slice(1) : 'Staff'}
                            </span>
                          </div>
                          {m.type === 'teacher' && (
                            <p className={cn('mt-2 flex items-center gap-1 truncate', detail ? 'text-[var(--light-text-secondary)]' : 'text-[var(--light-text-muted)]')} style={{ fontSize: 'var(--text-tiny)' }}>
                              {isPrimaryTeacher ? <GraduationCap className="h-3 w-3 shrink-0" /> : <BookOpen className="h-3 w-3 shrink-0" />}
                              {detail ?? (isPrimaryTeacher ? 'No class yet' : 'No subjects yet')}
                            </p>
                          )}
                        </div>
                        <div className="mt-auto border-t border-[var(--light-border)] pt-3">
                          <StaffStatus status={m.accountStatus} activity={m.currentActivity} />
                        </div>
                      </motion.div>
                    </motion.li>
                  );
                })}
              </motion.ul>
            ) : (
              <motion.ul
                key={`${filter}-${roleFilter}-${debouncedSearch}-${currentPage}`}
                initial="hidden"
                animate="show"
                variants={{ show: { transition: { staggerChildren: 0.035 } } }}
                className="overflow-hidden rounded-3xl border border-[var(--light-border)] bg-white"
              >
                {filteredStaff.map((m, i) => {
                  const name = `${m.firstName} ${m.lastName}`;
                  const isPrimaryTeacher = m.type === 'teacher' && currentType === 'PRIMARY';
                  const detail = isPrimaryTeacher ? (m.assignedClass?.name ?? null) : m.subject;
                  return (
                    <motion.li
                      key={m.id}
                      variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE } } }}
                      className={cn(i > 0 && 'border-t border-[var(--light-border)]')}
                    >
                      <div
                        role="link"
                        tabIndex={0}
                        onClick={() => router.push(`/dashboard/school/staff/${m.id}`)}
                        onKeyDown={(e) => { if (e.key === 'Enter') router.push(`/dashboard/school/staff/${m.id}`); }}
                        className="group grid cursor-pointer grid-cols-[auto_1fr_auto] items-center gap-4 px-5 py-3.5 transition-colors hover:bg-[var(--light-surface)] focus-visible:bg-[var(--light-surface)] focus-visible:outline-none md:grid-cols-[auto_minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_10rem]"
                      >
                        <StaffAvatar profileImage={m.profileImage} firstName={m.firstName} lastName={m.lastName} />
                        <div className="min-w-0">
                          <PersonHover kind={m.type === 'teacher' ? 'teacher' : 'admin'} id={m.id}>
                            <p className="truncate font-medium text-[var(--light-text-primary)]" style={{ fontSize: 'var(--text-body)' }}>{name}</p>
                          </PersonHover>
                          <p className="truncate text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>{m.email || 'No email'}</p>
                        </div>
                        <div className="hidden min-w-0 md:block">
                          <span
                            className={cn(
                              'inline-flex max-w-full items-center gap-1 truncate rounded-full px-2.5 py-0.5',
                              hasPrincipalAccess(m) ? 'bg-purple-50 text-purple-700' : 'bg-[var(--light-card)] text-[var(--light-text-secondary)]',
                            )}
                            style={{ fontSize: 'var(--text-small)' }}
                          >
                            {hasPrincipalAccess(m) && <Crown className="h-3 w-3 shrink-0" />}
                            {m.role ? m.role.charAt(0).toUpperCase() + m.role.slice(1) : 'Staff'}
                          </span>
                          <p className={cn('mt-1 flex items-center gap-1 truncate', detail ? 'text-[var(--light-text-secondary)]' : 'text-[var(--light-text-muted)]')} style={{ fontSize: 'var(--text-tiny)' }}>
                            {isPrimaryTeacher ? <GraduationCap className="h-3 w-3 shrink-0" /> : m.type === 'teacher' ? <BookOpen className="h-3 w-3 shrink-0" /> : null}
                            {detail ?? (m.type === 'teacher' ? (isPrimaryTeacher ? 'No class yet' : 'No subjects yet') : '')}
                          </p>
                        </div>
                        <div className="hidden min-w-0 md:block">
                          <StaffStatus status={m.accountStatus} activity={m.currentActivity} />
                        </div>
                        <div className="flex items-center justify-end gap-0.5">
                          {staffActions(m, name, 'opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100')}
                          <ChevronRight className="ml-1 h-4 w-4 text-[var(--light-text-muted)] transition-transform group-hover:translate-x-0.5" />
                        </div>
                      </div>
                    </motion.li>
                  );
                })}
              </motion.ul>
            )}
          </>
        )}

        {/* Pagination */}
        {meta && meta.totalPages > 1 && (
          <Pagination
            currentPage={meta.page}
            totalPages={meta.totalPages}
            onPageChange={setCurrentPage}
            itemsPerPage={itemsPerPage}
            onItemsPerPageChange={(n) => { setItemsPerPage(n); setCurrentPage(1); }}
            totalItems={meta.total}
          />
        )}

        {schoolId && (currentType === 'PRIMARY' || currentType === 'SECONDARY') && (
          <TeacherTeachingSheetStandalone
            schoolId={schoolId}
            schoolType={currentType}
            teacherId={teachTeacherId}
            onClose={() => setTeachTeacherId(null)}
          />
        )}

        {/* Import Modal */}
        {schoolId && (
          <StaffImportModal
            isOpen={showImportModal}
            onClose={() => setShowImportModal(false)}
            schoolId={schoolId}
          />
        )}

        {/* Permission Assignment Modal */}
        {selectedAdminForPermissions && (
          <PermissionAssignmentModal
            isOpen={!!selectedAdminForPermissions}
            onClose={() => setSelectedAdminForPermissions(null)}
            adminId={selectedAdminForPermissions.id}
            adminName={selectedAdminForPermissions.name}
            adminRole={selectedAdminForPermissions.role}
            accessTier={selectedAdminForPermissions.accessTier}
          />
        )}

        {/* Principal-level access, given or taken away */}
        {adminForTierChange && schoolId && (
          <AccessTierModal
            isOpen={!!adminForTierChange}
            onClose={() => setAdminForTierChange(null)}
            schoolId={schoolId}
            admin={adminForTierChange.admin}
            target={adminForTierChange.target}
            onChanged={refetch}
          />
        )}
        {/* Delete Confirmation Modal */}
        <Modal
          isOpen={!!staffToDelete}
          onClose={() => setStaffToDelete(null)}
          title="Delete Staff Member"
        >
          <div className="space-y-4">
            <p className="text-light-text-primary dark:text-white">
              Are you sure you want to delete <span className="font-bold">{staffToDelete?.name}</span>? This action cannot be undone and will remove all their access to the school data.
            </p>
            <div className="flex justify-end gap-3 mt-6">
              <Button
                variant="secondary"
                onClick={() => setStaffToDelete(null)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={handleDeleteStaff}
                isLoading={isDeleting}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                {isDeleting ? 'Deleting...' : 'Delete Staff'}
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    </ProtectedRoute>
  );
}

/** Where someone stands: signed in (with what they're doing now), invited, or suspended. */
function StaffStatus({ status, activity }: { status: string; activity?: any }) {
  if (status === 'ACTIVE') return <LiveStatusBadge activity={activity} size="sm" />;
  const look =
    status === 'SHADOW'
      ? { dot: 'bg-amber-400', text: 'Invite not accepted yet' }
      : status === 'SUSPENDED'
        ? { dot: 'bg-red-500', text: 'Suspended' }
        : { dot: 'bg-gray-400', text: 'Archived' };
  return (
    <span className="inline-flex items-center gap-1.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
      <span className={cn('h-1.5 w-1.5 rounded-full', look.dot)} />
      {look.text}
    </span>
  );
}

function RowAction({
  label, onClick, children, danger, busy,
}: { label: string; onClick: (e: React.MouseEvent) => void; children: React.ReactNode; danger?: boolean; busy?: boolean }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={busy}
      onClick={(e) => { e.stopPropagation(); onClick(e); }}
      className={cn(
        'grid h-8 w-8 place-items-center rounded-full text-[var(--light-text-muted)] transition-colors hover:bg-white',
        danger ? 'hover:text-red-600' : 'hover:text-[var(--agora-blue)]',
      )}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : children}
    </button>
  );
}
