'use client';

import { useState, useMemo, useEffect, useRef, useCallback, type ReactNode } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Button } from '@/components/ui/Button';
import { SearchInput } from '@/components/ui/SearchInput';
import { Alert } from '@/components/ui/Alert';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Layers, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import { useSchoolType } from '@/hooks/useSchoolType';
import { getTerminology } from '@/lib/utils/terminology';
import { cn } from '@/lib/utils';
import {
  useGetMySchoolQuery,
  useGetClassesQuery,
  useCreateClassMutation,
  useUpdateClassMutation,
  useDeleteClassMutation,
  useGetActiveSessionQuery,
  useGenerateDefaultClassesMutation,
  type Class,
} from '@/lib/store/api/schoolAdminApi';
import { CreateClassModal } from '@/components/modals/CreateClassModal';
import { DeleteClassModal } from '@/components/modals/DeleteClassModal';
import { EditClassModal } from '@/components/modals/EditClassModal';
import { GenerateClassesModal } from '@/components/modals/GenerateClassesModal';
import { RemoveClassArmModal } from '@/components/modals/RemoveClassArmModal';
import { TertiaryDepartments } from '@/components/tertiary/TertiaryDepartments';
import toast from 'react-hot-toast';
import { useGetSchoolSettingsQuery } from '@/lib/store/api/schoolSettingsApi';

export default function ClassesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddClass, setShowAddClass] = useState(false);
  const [addArmFor, setAddArmFor] = useState<{ levelId?: string; arm?: string } | null>(null);
  // Arms just removed, hidden at once; students they had show on the arm they moved to until the refetch lands.
  const [removed, setRemoved] = useState<{ base: unknown; ids: Set<string>; extra: Record<string, number> }>({ base: null, ids: new Set(), extra: {} });
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    classId: string;
    className: string;
    classLevel?: string;
    studentsCount?: number;
    isClassArm?: boolean;
  }>({
    isOpen: false,
    classId: '',
    className: '',
  });
  const [editModal, setEditModal] = useState<{
    isOpen: boolean;
    classId: string;
    currentName: string;
  }>({
    isOpen: false,
    classId: '',
    currentName: '',
  });
  const { currentType } = useSchoolType();
  const terminology = getTerminology(currentType);
  const isPrimaryOrSecondary = currentType === 'PRIMARY' || currentType === 'SECONDARY';

  // Deep-link from setup checklist: /courses?action=add
  useEffect(() => {
    if (searchParams.get('action') !== 'add') return;
    setShowAddClass(true);
    const next = new URLSearchParams(searchParams.toString());
    next.delete('action');
    const qs = next.toString();
    router.replace(`/dashboard/school/courses${qs ? `?${qs}` : ''}`, { scroll: false });
  }, [searchParams, router]);

  // Get school data
  const {
    data: schoolResponse,
    isLoading: isLoadingSchool,
    isError: isSchoolError,
    refetch: refetchSchool,
  } = useGetMySchoolQuery();
  const schoolId = schoolResponse?.data?.id;

  // Get active session for the selected school type
  const { data: activeSessionResponse } = useGetActiveSessionQuery(
    { schoolId: schoolId!, schoolType: currentType || undefined },
    { skip: !schoolId || !currentType }
  );
  const activeSession = activeSessionResponse?.data;

  // Get classes filtered by current school type. currentData is used so a
  // type switch never keeps rendering the previous type's list. Tertiary
  // uses TertiaryDepartments and does not need this list.
  const {
    currentData: classesResponse,
    isLoading: isLoadingClasses,
    isFetching: isFetchingClasses,
    error: classesError,
  } = useGetClassesQuery(
    { schoolId: schoolId!, type: currentType! },
    { skip: !schoolId || !isPrimaryOrSecondary }
  );

  // Until the refetch lands (it can take a few seconds), apply removals locally.
  // The adjustments belong to the response they were made on, so a fresh one drops them.
  const classes = useMemo(() => {
    const list = classesResponse?.data || [];
    if (removed.base !== classesResponse) return list;
    return list
      .filter((c: Class) => !removed.ids.has(c.id))
      .map((c: Class) => (removed.extra[c.id] ? { ...c, studentsCount: (c.studentsCount ?? 0) + removed.extra[c.id] } : c));
  }, [classesResponse, removed]);
  const isTypeLoading = isFetchingClasses && !classesResponse;

  useEffect(() => {
    setSearchQuery('');
  }, [currentType]);

  const { data: settingsResponse } = useGetSchoolSettingsQuery(undefined, { skip: !schoolId });
  const preferredArmNames = settingsResponse?.data?.structureConfig?.defaultClassArmNames;

  // Mutations
  const [deleteClass, { isLoading: isDeletingClass }] = useDeleteClassMutation();
  const [updateClass] = useUpdateClassMutation();
  const [generateDefaultClasses, { isLoading: isGenerating }] = useGenerateDefaultClassesMutation();

  const confirmGenerateClasses = async (armNames: string[]) => {
    if (!schoolId || !currentType) return;

    try {
      const result = await generateDefaultClasses({
        schoolId,
        schoolType: currentType,
        armNames,
      }).unwrap();
      toast.success(result.message || `Successfully generated ${result.data?.created || 0} classes`);
      setShowGenerateModal(false);
    } catch (error: any) {
      const message = error?.data?.message || 'Failed to generate classes';
      toast.error(message);
    }
  };

  const filteredClasses = useMemo(() => {
    if (!searchQuery) return classes;
    const query = searchQuery.toLowerCase();
    return classes.filter(
      (classItem: Class) =>
        classItem.name.toLowerCase().includes(query) ||
        classItem.classLevel?.toLowerCase().includes(query) ||
        classItem.teachers?.some((t) =>
          `${t.firstName} ${t.lastName}`.toLowerCase().includes(query)
        )
    );
  }, [classes, searchQuery]);

  const handleClassClick = (classId: string) => {
    router.push(`/dashboard/school/courses/${classId}`);
  };

  const handleDeleteClass = async (classId: string, className: string, classLevel?: string, studentsCount?: number, isClassArm?: boolean) => {
    if (!schoolId) return;

    setDeleteModal({
      isOpen: true,
      classId,
      className,
      classLevel,
      studentsCount,
      isClassArm,
    });
  };

  const confirmDelete = async (forceDelete?: boolean) => {
    if (!schoolId || !deleteModal.classId) return;

    try {
      await deleteClass({ schoolId, classId: deleteModal.classId, forceDelete }).unwrap();
      toast.success(`${deleteModal.className} deleted`);
      setDeleteModal({ isOpen: false, classId: '', className: '' });
    } catch (error: any) {
      throw error; // Let the modal handle the error display
    }
  };

  const confirmEdit = async (newName: string) => {
    if (!schoolId || !editModal.classId) return;

    await updateClass({
      schoolId,
      classId: editModal.classId,
      classData: { name: newName },
    }).unwrap();
    toast.success('Class renamed');
    setEditModal({ isOpen: false, classId: '', currentName: '' });
  };

  // The school payload decides which type's classes to show. If it failed, we
  // cannot guess — say so instead of spinning on a type that will never arrive.
  if (!isLoadingSchool && !currentType && (isSchoolError || !schoolId)) {
    return (
      <ProtectedRoute roles={['SCHOOL_ADMIN']}>
        <div className="w-full">
          <Alert variant="error" className="mb-4">
            We couldn&apos;t load your school details, so this page has nothing to show yet.
          </Alert>
          <Button variant="secondary" onClick={() => refetchSchool()}>
            Try again
          </Button>
        </div>
      </ProtectedRoute>
    );
  }

  if (isLoadingSchool || !currentType || (isPrimaryOrSecondary && isLoadingClasses && !classesResponse)) {
    return (
      <ProtectedRoute roles={['SCHOOL_ADMIN']}>
        <div className="flex flex-col items-center justify-center min-h-screen">
          <Loader2 className="h-10 w-10 animate-spin text-blue-600 mb-4" />
          <p className="text-light-text-secondary dark:text-dark-text-secondary font-medium animate-pulse">
            Loading {terminology.courses.toLowerCase()}...
          </p>
        </div>
      </ProtectedRoute>
    );
  }

  if (isPrimaryOrSecondary && classesError) {
    return (
      <ProtectedRoute roles={['SCHOOL_ADMIN']}>
        <div className="w-full">
          <Alert variant="error" className="mb-4">
            Failed to load classes. Please try again.
          </Alert>
        </div>
      </ProtectedRoute>
    );
  }

  // For TERTIARY schools, show the departments view
  if (currentType === 'TERTIARY' && schoolId) {
    return (
      <ProtectedRoute roles={['SCHOOL_ADMIN']}>
        <TertiaryDepartments schoolId={schoolId} />
      </ProtectedRoute>
    );
  }

  const sectionLabel = SECTION_LABEL[currentType] ?? 'your school';
  const roleWord = currentType === 'SECONDARY' ? 'form teacher' : 'class teacher';
  const levels = groupByLevel(filteredClasses);
  const totalStudents = classes.reduce((n: number, c: Class) => n + (c.studentsCount || 0), 0);
  const withTeacher = classes.filter((c: Class) => c.teachers?.some((t) => t.isPrimary)).length;
  const levelCount = groupByLevel(classes).length;

  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <div className="w-full">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-[var(--light-text-primary)]" style={{ fontFamily: 'var(--font-heading)' }}>
              {terminology.courses}
            </h1>
            <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
              {sectionLabel}
              {activeSession?.session && ` · ${activeSession.session.name}`}
              {activeSession?.term && ` · ${activeSession.term.name}`}
            </p>
          </div>
          {classes.length > 0 && (
            <PermissionGate resource={PermissionResource.CLASSES} type={PermissionType.WRITE}>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setShowGenerateModal(true)} disabled={isGenerating}>
                  <Layers className="mr-1.5 h-4 w-4" /> Generate classes
                </Button>
                <Button variant="primary" size="sm" onClick={() => setShowAddClass(true)}>
                  <Plus className="mr-1.5 h-4 w-4" /> Add {terminology.courseSingular.toLowerCase()}
                </Button>
              </div>
            </PermissionGate>
          )}
        </div>

        {isTypeLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-3xl bg-[var(--light-card)]" />
            ))}
          </div>
        ) : classes.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-dashed border-[var(--light-border)] bg-[var(--light-surface)] px-6 py-14 text-center"
          >
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white text-[var(--agora-blue)]">
              <Layers className="h-5 w-5" />
            </span>
            <h2 className="mt-4 text-xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
              Create your {sectionLabel.toLowerCase()} classes
            </h2>
            <p className="mx-auto mt-1 max-w-md text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
              Make every level at once ({currentType === 'SECONDARY' ? 'JSS 1 to SS 3' : 'Primary 1 to 6'}) with the arms you run, then give each a {roleWord} and add students.
            </p>
            <PermissionGate resource={PermissionResource.CLASSES} type={PermissionType.WRITE}>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                <Button variant="primary" onClick={() => setShowGenerateModal(true)} disabled={isGenerating}>
                  <Layers className="mr-1.5 h-4 w-4" /> Generate classes
                </Button>
                <Button variant="ghost" onClick={() => setShowAddClass(true)}>
                  Add one class
                </Button>
              </div>
            </PermissionGate>
          </motion.div>
        ) : (
          <>
            {/* Summary */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 grid gap-px overflow-hidden rounded-3xl border border-[var(--light-border)] bg-[var(--light-border)] sm:grid-cols-3"
            >
              <Figure label="Classes" value={classes.length} note={`across ${levelCount} level${levelCount === 1 ? '' : 's'}`} />
              <Figure label="Students" value={totalStudents} note={totalStudents === 0 ? 'none placed yet' : 'in these classes'} />
              <Figure
                label={roleWord === 'form teacher' ? 'Form teachers' : 'Class teachers'}
                value={`${withTeacher}/${classes.length}`}
                note={withTeacher === classes.length ? 'every class has one' : `${classes.length - withTeacher} still to assign`}
                progress={classes.length ? withTeacher / classes.length : 0}
              />
            </motion.div>

            {classes.length > 8 && (
              <div className="mb-4 max-w-sm">
                <SearchInput
                  value={searchQuery}
                  onChange={setSearchQuery}
                  placeholder={`Find a class or ${roleWord}`}
                  containerClassName="w-full"
                  size="sm"
                />
              </div>
            )}

            {levels.length === 0 ? (
              <p className="rounded-3xl border border-[var(--light-border)] bg-white px-6 py-10 text-center text-[var(--light-text-muted)]">
                Nothing matches &ldquo;{searchQuery}&rdquo;.
              </p>
            ) : (
              <div className="overflow-hidden rounded-3xl border border-[var(--light-border)] bg-white">
                {levels.map((level, li) => {
                  const levelStudents = level.classes.reduce((n, c) => n + (c.studentsCount || 0), 0);
                  return (
                    <motion.section
                      key={level.name}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(li * 0.03, 0.3) }}
                      className={cn('flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center', li > 0 && 'border-t border-[var(--light-border)]')}
                    >
                      <div className="md:w-44 md:shrink-0">
                        <h2 className="font-semibold text-[var(--light-text-primary)]" style={{ fontSize: 'var(--text-card-title)' }}>{level.name}</h2>
                        <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                          {level.classes.length} arm{level.classes.length === 1 ? '' : 's'} · {levelStudents} student{levelStudents === 1 ? '' : 's'}
                        </p>
                      </div>
                      <ArmScroller>
                        {level.classes.map((c) => {
                          const lead = c.teachers?.find((t) => t.isPrimary);
                          return (
                            <div
                              key={c.id}
                              role="link"
                              tabIndex={0}
                              onClick={() => handleClassClick(c.id)}
                              onKeyDown={(e) => { if (e.key === 'Enter') handleClassClick(c.id); }}
                              className={cn(
                                'group relative flex shrink-0 snap-start cursor-pointer items-center gap-3 rounded-2xl border border-[var(--light-border)] bg-[var(--light-surface)] px-3 py-2.5 transition-colors hover:border-[var(--agora-blue)] focus-visible:border-[var(--agora-blue)] focus-visible:outline-none',
                                level.classes.length === 1 ? 'w-72' : 'w-60',
                              )}
                            >
                              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-lg font-semibold text-[var(--light-text-primary)]" style={{ fontFamily: 'var(--font-heading)' }}>
                                {armLabel(c)}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className={cn('truncate', lead ? 'text-[var(--light-text-primary)]' : 'text-[var(--light-text-muted)]')} style={{ fontSize: 'var(--text-small)' }}>
                                  {lead ? `${lead.firstName} ${lead.lastName}` : `No ${roleWord} yet`}
                                </p>
                                <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                                  {c.studentsCount || 0} student{(c.studentsCount || 0) === 1 ? '' : 's'}
                                </p>
                              </div>
                              <PermissionGate resource={PermissionResource.CLASSES} type={PermissionType.WRITE}>
                                <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center rounded-xl bg-[var(--light-surface)] opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                                  <button
                                    type="button"
                                    aria-label={`Rename ${c.name}`}
                                    onClick={(e) => { e.stopPropagation(); setEditModal({ isOpen: true, classId: c.id, currentName: c.name }); }}
                                    className="grid h-7 w-7 place-items-center rounded-lg text-[var(--light-text-muted)] hover:bg-white hover:text-[var(--light-text-primary)]"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Delete ${c.name}`}
                                    disabled={isDeletingClass}
                                    onClick={(e) => { e.stopPropagation(); handleDeleteClass(c.id, c.name, c.classLevel ?? undefined, c.studentsCount, !!c.classArmId); }}
                                    className="grid h-7 w-7 place-items-center rounded-lg text-[var(--light-text-muted)] hover:bg-white hover:text-rose-600"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </PermissionGate>
                            </div>
                          );
                        })}
                        <PermissionGate resource={PermissionResource.CLASSES} type={PermissionType.WRITE}>
                          <button
                            type="button"
                            onClick={() => {
                              setAddArmFor({ levelId: level.classes[0]?.classLevelId, arm: nextArmName(level.classes) });
                              setShowAddClass(true);
                            }}
                            className="flex shrink-0 snap-start items-center gap-2 rounded-2xl border border-dashed border-[var(--light-border)] px-4 text-[var(--light-text-muted)] transition-colors hover:border-[var(--agora-blue)] hover:text-[var(--agora-blue)]"
                            style={{ fontSize: 'var(--text-small)' }}
                            aria-label={`Add an arm to ${level.name}`}
                          >
                            <Plus className="h-4 w-4" /> Add arm
                          </button>
                        </PermissionGate>
                      </ArmScroller>
                    </motion.section>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* Create Class Modal */}
        {schoolId && (
          <CreateClassModal
            isOpen={showAddClass}
            onClose={() => { setShowAddClass(false); setAddArmFor(null); }}
            schoolId={schoolId}
            defaultLevelId={addArmFor?.levelId}
            suggestedArmName={addArmFor?.arm}
          />
        )}

        <GenerateClassesModal
          isOpen={showGenerateModal}
          onClose={() => setShowGenerateModal(false)}
          onConfirm={confirmGenerateClasses}
          isGenerating={isGenerating}
          schoolType={currentType}
          preferredArmNames={preferredArmNames}
        />

        {/* Class arms: students move to a sibling arm first; history keeps the arm. */}
        {schoolId && (
          <RemoveClassArmModal
            isOpen={deleteModal.isOpen && !!deleteModal.isClassArm}
            onClose={() => setDeleteModal({ isOpen: false, classId: '', className: '' })}
            schoolId={schoolId}
            classId={deleteModal.isClassArm ? deleteModal.classId : null}
            onRemoved={(id, movedTo) =>
              setRemoved((r) => ({
                base: classesResponse,
                ids: new Set(r.base === classesResponse ? r.ids : []).add(id),
                extra: (movedTo ?? []).reduce((e, m) => ({ ...e, [m.id]: (e[m.id] ?? 0) + m.students }), r.base === classesResponse ? r.extra : {} as Record<string, number>),
              }))
            }
            onAddArm={() => {
              const level = classes.find((c: Class) => c.id === deleteModal.classId);
              const siblings = classes.filter((c: Class) => c.classLevelId && c.classLevelId === level?.classLevelId);
              setAddArmFor({ levelId: level?.classLevelId ?? undefined, arm: nextArmName(siblings) });
              setShowAddClass(true);
            }}
          />
        )}

        {/* Other classes (tertiary courses) */}
        <DeleteClassModal
          isOpen={deleteModal.isOpen && !deleteModal.isClassArm}
          onClose={() => setDeleteModal({ isOpen: false, classId: '', className: '' })}
          onConfirm={confirmDelete}
          className={deleteModal.className}
          classLevel={deleteModal.classLevel}
          studentsCount={deleteModal.studentsCount}
          isClassArm={deleteModal.isClassArm}
          isLoading={isDeletingClass}
        />

        {/* Edit Class Modal */}
        <EditClassModal
          isOpen={editModal.isOpen}
          onClose={() => setEditModal({ isOpen: false, classId: '', currentName: '' })}
          onConfirm={confirmEdit}
          currentName={editModal.currentName}
          isLoading={false}
        />
      </div>
    </ProtectedRoute>
  );
}

const SECTION_LABEL: Record<string, string> = { PRIMARY: 'Primary', SECONDARY: 'Secondary', TERTIARY: 'Tertiary' };

/** "Primary 1 A" in level "Primary 1" -> "A". Classes without arms keep their full name. */
function armLabel(c: Class): string {
  const level = c.classLevel?.trim();
  if (level && c.name.startsWith(level)) {
    const rest = c.name.slice(level.length).trim();
    if (rest) return rest;
  }
  return c.classArmId ? c.name.split(' ').pop() || c.name : c.name;
}

function levelRank(name: string): number {
  const n = name.toLowerCase();
  if (/(nursery|kg|kindergarten|creche|pre)/.test(n)) return 0;
  if (/(primary|basic|grade)/.test(n)) return 1;
  if (/(jss|junior)/.test(n)) return 2;
  if (/(sss|ss|senior)/.test(n)) return 3;
  return 4;
}

function groupByLevel(classes: Class[]): { name: string; classes: Class[] }[] {
  const map = new Map<string, Class[]>();
  for (const c of classes) {
    const key = c.classLevel?.trim() || 'Other classes';
    (map.get(key) ?? map.set(key, []).get(key)!).push(c);
  }
  return [...map.entries()]
    .sort(([a], [b]) => levelRank(a) - levelRank(b) || a.localeCompare(b, undefined, { numeric: true }))
    .map(([name, list]) => ({ name, classes: list.sort((x, y) => armLabel(x).localeCompare(armLabel(y), undefined, { numeric: true })) }));
}

function Figure({ label, value, note, progress }: { label: string; value: number | string; note: string; progress?: number }) {
  return (
    <div className="bg-white px-5 py-4">
      <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{label}</p>
      <p className="mt-0.5 text-2xl font-semibold tabular-nums tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>{value}</p>
      {progress !== undefined && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--light-card)]">
          <motion.div className="h-full rounded-full bg-[var(--agora-blue)]" initial={{ width: 0 }} animate={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      )}
      <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{note}</p>
    </div>
  );
}

/** Next arm after the ones a level has: A, B -> C. Named arms (Gold, Blue) get no guess. */
function nextArmName(classes: Class[]): string | undefined {
  const letters = classes.map(armLabel).filter((a) => /^[A-Z]$/.test(a));
  if (letters.length !== classes.length) return undefined;
  const max = letters.reduce((m, a) => (a > m ? a : m), '@');
  return max < 'Z' ? String.fromCharCode(max.charCodeAt(0) + 1) : undefined;
}

/**
 * One row of arms. Scrolls sideways (with snap) when a level has more arms than fit,
 * fading the clipped edge and offering arrow buttons, instead of wrapping into a wall.
 */
function ArmScroller({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    measure();
    const el = ref.current;
    if (!el) return;
    // Re-measure when the row resizes or an arm is added or removed.
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const mo = new MutationObserver(measure);
    mo.observe(el, { childList: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [measure]);

  const nudge = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * 260, behavior: 'smooth' });
  const mask = edges.left && edges.right
    ? 'linear-gradient(90deg, transparent, #000 40px, #000 calc(100% - 40px), transparent)'
    : edges.right
      ? 'linear-gradient(90deg, #000 calc(100% - 40px), transparent)'
      : edges.left
        ? 'linear-gradient(90deg, transparent, #000 40px)'
        : undefined;

  return (
    <div className="relative min-w-0 flex-1">
      <div
        ref={ref}
        onScroll={measure}
        className="flex snap-x snap-mandatory gap-2 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined}
      >
        {children}
      </div>
      {edges.left && (
        <button type="button" aria-label="Scroll left" onClick={() => nudge(-1)} className="absolute left-0 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full border border-[var(--light-border)] bg-white text-[var(--light-text-secondary)] hover:text-[var(--agora-blue)]">
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}
      {edges.right && (
        <button type="button" aria-label="Scroll right" onClick={() => nudge(1)} className="absolute right-0 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full border border-[var(--light-border)] bg-white text-[var(--light-text-secondary)] hover:text-[var(--agora-blue)]">
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
