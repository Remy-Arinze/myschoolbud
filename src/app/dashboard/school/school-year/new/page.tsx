'use client';

import { Suspense } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PageTransition } from '@/components/ui/PageTransition';
import { NewYearFlow } from '@/components/school-year/NewYearFlow';

export default function NewSchoolYearPage() {
  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PageTransition>
        <Suspense>
          <NewYearFlow />
        </Suspense>
      </PageTransition>
    </ProtectedRoute>
  );
}
