'use client';

import { Suspense, useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PageTransition } from '@/components/ui/PageTransition';
import { YearHero } from '@/components/school-year/YearHero';
import { SchoolCalendar } from '@/components/calendar/school/SchoolCalendar';
import { PermissionResource, PermissionType, useCurrentAdminPermissions } from '@/hooks/usePermissions';
import { useGetMySchoolQuery } from '@/lib/store/api/schoolAdminApi';

export default function CalendarPage() {
  const { data: schoolRes } = useGetMySchoolQuery();
  const schoolId = schoolRes?.data?.id;
  const { hasPermission } = useCurrentAdminPermissions();
  const canSeeYear = hasPermission(PermissionResource.SESSIONS, PermissionType.READ);
  // The year hero moves the calendar to a term when one is clicked.
  const [jump, setJump] = useState<{ day: string; n: number }>();

  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PageTransition>
        <div className="space-y-5 pb-10">
          <div>
            <h1 className="font-semibold tracking-tight text-[var(--light-text-primary)]" style={{ fontSize: 'var(--text-page-title)', fontFamily: 'var(--font-heading)' }}>
              Calendar
            </h1>
            <p className="mt-0.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-page-subtitle)' }}>
              The school year at a glance: terms, holidays, tests, exams and events.
            </p>
          </div>

          {!schoolId ? (
            <div className="space-y-5">
              <div className="h-[268px] animate-pulse rounded-3xl bg-[var(--light-card)]" />
              <div className="h-[640px] animate-pulse rounded-3xl bg-[var(--light-card)]" />
            </div>
          ) : (
            <>
              {canSeeYear && <YearHero schoolId={schoolId} onJumpToTerm={(t) => setJump({ day: t.startDate.slice(0, 10), n: Date.now() })} />}
              <Suspense>
                <SchoolCalendar schoolId={schoolId} jump={jump} />
              </Suspense>
            </>
          )}
        </div>
      </PageTransition>
    </ProtectedRoute>
  );
}
