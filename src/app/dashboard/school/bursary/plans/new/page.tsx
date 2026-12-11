'use client';

import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PageTransition } from '@/components/ui/PageTransition';
import { FeeSetupFlow } from '@/components/bursary/FeeSetupFlow';

export default function NewPocketPage() {
  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PageTransition>
        <FeeSetupFlow />
      </PageTransition>
    </ProtectedRoute>
  );
}
