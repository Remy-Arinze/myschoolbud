'use client';

import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { SearchInput } from '@/components/ui/SearchInput';
import { Button } from '@/components/ui/Button';
import { motion } from 'framer-motion';
import { Figure, FigureStrip, PageHeader, Panel, Tag } from '@/components/dashboard/PageKit';
import { BookOpen, ChevronRight, Search, Users, Loader2, AlertCircle } from 'lucide-react';
import { useGetMyClassesQuery, useGetMyTeacherSchoolQuery, useGetMyTeacherProfileQuery } from '@/lib/store/api/schoolAdminApi';
import { useSchoolType } from '@/hooks/useSchoolType';
import { getTerminology } from '@/lib/utils/terminology';
import { cn } from '@/lib/utils';

function isFormTeacherOfClass(classItem: any, teacherId?: string) {
  if (!teacherId) return false;
  const teachers = classItem.teachers || classItem.classTeachers || [];
  return teachers.some(
    (t: any) => t.teacherId === teacherId && (t.isPrimary || t.isFormTeacher),
  );
}

export default function TeacherClassesPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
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

  // Get teacher's school and profile
  const { data: schoolResponse, isLoading: isLoadingSchool } = useGetMyTeacherSchoolQuery();
  const { data: teacherResponse, isLoading: isLoadingTeacher } = useGetMyTeacherProfileQuery();
  const school = schoolResponse?.data;
  const teacher = teacherResponse?.data;

  // Load every class this teacher leads. The switcher must not hide a primary form class.
  const { data: classesResponse, isLoading: isLoadingClasses, error } = useGetMyClassesQuery(
    {
      schoolId: school?.id || '',
      teacherId: teacher?.id || '',
    },
    {
      skip: !school?.id || !teacher?.id,
      refetchOnMountOrArgChange: true,
    }
  );

  const isLoading = isLoadingSchool || isLoadingTeacher || isLoadingClasses;

  const classes = classesResponse?.data || [];

  const primaryFormClass = classes.find(
    (classItem) => classItem.type === 'PRIMARY' && isFormTeacherOfClass(classItem, teacher?.id),
  );

  useEffect(() => {
    if (isLoading || !primaryFormClass?.id) return;
    router.replace(`/dashboard/teacher/classes/${primaryFormClass.id}`);
  }, [isLoading, primaryFormClass?.id, router]);

  const filteredClasses = useMemo(() => {
    const scoped = currentType
      ? classes.filter((classItem) => classItem.type === currentType)
      : classes;
    if (!searchQuery) return scoped;

    const query = searchQuery.toLowerCase();
    return scoped.filter(
      (classItem) =>
        classItem.name?.toLowerCase().includes(query) ||
        classItem.code?.toLowerCase().includes(query) ||
        classItem.classLevel?.toLowerCase().includes(query) ||
        classItem.teachers?.some((t: any) =>
          t.subject?.toLowerCase().includes(query)
        )
    );
  }, [classes, currentType, searchQuery]);

  if (isLoading || primaryFormClass) {
    return (
      <ProtectedRoute roles={['TEACHER']}>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <Loader2 className="h-8 w-8 text-light-text-muted dark:text-dark-text-muted mx-auto mb-4 animate-spin" />
            <p className="text-light-text-secondary dark:text-dark-text-secondary">
              Loading {terminology.courses.toLowerCase()}...
            </p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  if (error) {
    return (
      <ProtectedRoute roles={['TEACHER']}>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <p className="text-light-text-secondary dark:text-dark-text-secondary mb-2">
              Failed to load {terminology.courses.toLowerCase()}. Please try again.
            </p>
            {process.env.NODE_ENV === 'development' && (
              <p className="text-xs text-light-text-muted dark:text-dark-text-muted mt-2">
                Error: {error?.toString() || 'Unknown error'}
                {school?.id && teacher?.id && (
                  <span className="block mt-1">
                    School ID: {school.id}, Teacher ID: {teacher.id}
                  </span>
                )}
              </p>
            )}
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  const totalStudents = classes.reduce((n, c) => n + (c.studentsCount || 0), 0);
  const subjectsOf = (c: any): string[] => {
    const me = c.teachers?.find((t: any) => t.teacherId === teacher?.id);
    return me?.subject ? String(me.subject).split(', ').filter(Boolean) : [];
  };
  const subjectCount = classes.reduce((n, c) => n + subjectsOf(c).length, 0);
  const formClass = classes.find((c) => isFormTeacherOfClass(c, teacher?.id));
  const levels = groupByLevel(filteredClasses);
  const open = (id: string, tab?: string) => router.push(`/dashboard/teacher/classes/${id}${tab ? `?tab=${tab}` : ''}`);

  return (
    <ProtectedRoute roles={['TEACHER']}>
      <div className="w-full">
        <PageHeader
          title={`My ${terminology.courses.toLowerCase()}`}
          meta={<span>Every class you teach or lead this session</span>}
          actions={
            formClass ? (
              <Button variant="outline" size="sm" onClick={() => open(formClass.id)}>
                <Users className="mr-1.5 h-4 w-4" />
                My form class
              </Button>
            ) : undefined
          }
        />

        {classes.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[var(--light-border)] bg-[var(--light-surface)] px-6 py-14 text-center dark:border-dark-border dark:bg-dark-card">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white text-[var(--agora-blue)] dark:bg-dark-bg">
              <BookOpen className="h-5 w-5" />
            </span>
            <h2 className="mt-4 text-xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
              No {terminology.courses.toLowerCase()} yet
            </h2>
            <p className="mx-auto mt-1 max-w-md text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
              Once the school gives you a subject or a form class for this session, it shows here.
            </p>
          </div>
        ) : (
          <>
            <FigureStrip cols={3} className="mb-6">
              <Figure label={terminology.courses} value={classes.length} note={`across ${groupByLevel(classes).length} level${groupByLevel(classes).length === 1 ? '' : 's'}`} />
              <Figure label="Students" value={totalStudents} note="in these classes" />
              <Figure
                label={currentType === 'PRIMARY' ? 'Your class' : 'Form class'}
                value={formClass?.name ?? 'None'}
                note={formClass ? `${formClass.studentsCount || 0} students you look after` : `${subjectCount} subject${subjectCount === 1 ? '' : 's'} taught`}
                onClick={formClass ? () => open(formClass.id) : undefined}
              />
            </FigureStrip>

            {classes.length > 8 && (
              <div className="mb-4 max-w-sm">
                <SearchInput value={searchQuery} onChange={setSearchQuery} placeholder="Find a class or subject" containerClassName="w-full" size="sm" />
              </div>
            )}

            {levels.length === 0 ? (
              <p className="rounded-3xl border border-[var(--light-border)] bg-white px-6 py-10 text-center text-[var(--light-text-muted)] dark:border-dark-border dark:bg-dark-card">
                Nothing matches &ldquo;{searchQuery}&rdquo;.
              </p>
            ) : (
              <Panel>
                {levels.map((level, li) => (
                  <motion.section
                    key={level.name}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(li * 0.03, 0.3) }}
                    className={cn('flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center', li > 0 && 'border-t border-[var(--light-border)] dark:border-dark-border')}
                  >
                    <div className="md:w-40 md:shrink-0">
                      <h2 className="font-semibold text-[var(--light-text-primary)] dark:text-white" style={{ fontSize: 'var(--text-card-title)' }}>
                        {level.name}
                      </h2>
                      <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                        {level.classes.length} {level.classes.length === 1 ? 'class' : 'classes'}
                      </p>
                    </div>
                    <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                      {level.classes.map((c) => {
                        const isForm = isFormTeacherOfClass(c, teacher?.id);
                        const mine = subjectsOf(c);
                        return (
                          <div
                            key={c.id}
                            role="link"
                            tabIndex={0}
                            onClick={() => open(c.id)}
                            onKeyDown={(e) => e.key === 'Enter' && open(c.id)}
                            className={cn(
                              'group flex cursor-pointer items-center gap-3 rounded-2xl border bg-[var(--light-surface)] px-3 py-2.5 transition-colors hover:border-[var(--agora-blue)] focus-visible:border-[var(--agora-blue)] focus-visible:outline-none dark:bg-dark-bg',
                              isForm ? 'border-blue-200 dark:border-blue-900' : 'border-[var(--light-border)] dark:border-dark-border',
                            )}
                          >
                            <span
                              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-lg font-semibold text-[var(--light-text-primary)] dark:bg-dark-card dark:text-white"
                              style={{ fontFamily: 'var(--font-heading)' }}
                            >
                              {armLabel(c)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[var(--light-text-primary)] dark:text-white" style={{ fontSize: 'var(--text-small)' }} title={mine.join(', ')}>
                                {mine.length ? mine.join(', ') : currentType === 'PRIMARY' ? 'Your class' : 'Form class only'}
                              </p>
                              <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                                {c.studentsCount || 0} student{(c.studentsCount || 0) === 1 ? '' : 's'}
                              </p>
                            </div>
                            {isForm && <Tag>{currentType === 'PRIMARY' ? 'Yours' : 'Form'}</Tag>}
                            <ChevronRight className="h-4 w-4 shrink-0 text-[var(--light-text-muted)] transition-transform group-hover:translate-x-0.5" />
                          </div>
                        );
                      })}
                    </div>
                  </motion.section>
                ))}
              </Panel>
            )}
          </>
        )}
      </div>
    </ProtectedRoute>
  );
}

/** "JSS 1 A" in level "JSS 1" -> "A". Classes without arms keep their full name. */
function armLabel(c: { name: string; classLevel?: string | null }): string {
  const level = c.classLevel?.trim();
  if (level && c.name.startsWith(level)) {
    const rest = c.name.slice(level.length).trim();
    if (rest) return rest;
  }
  return c.name.split(' ').pop() || c.name;
}

function groupByLevel<T extends { name: string; classLevel?: string | null }>(classes: T[]): { name: string; classes: T[] }[] {
  const map = new Map<string, T[]>();
  for (const c of classes) {
    const key = c.classLevel?.trim() || 'Other classes';
    (map.get(key) ?? map.set(key, []).get(key)!).push(c);
  }
  // The API already returns classes in level order; keep that order
  return [...map.entries()].map(([name, list]) => ({
    name,
    classes: list.sort((x, y) => armLabel(x).localeCompare(armLabel(y), undefined, { numeric: true })),
  }));
}
