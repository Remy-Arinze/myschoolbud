'use client';

import { useParams } from 'next/navigation';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PageTransition } from '@/components/ui/PageTransition';
import { FeeSetupFlow } from '@/components/bursary/FeeSetupFlow';
import { useGetPocketQuery } from '@/lib/store/api/bursaryApi';

export default function EditPocketPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading } = useGetPocketQuery(id);
  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PageTransition>
        {isLoading || !data ? (
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="h-12 w-2/3 animate-pulse rounded-xl bg-[var(--light-card)]" />
            <div className="h-64 animate-pulse rounded-2xl bg-[var(--light-card)]" />
          </div>
        ) : (
          // Keyed so the form re-seeds if the fee plan changes underneath.
          <FeeSetupFlow key={data.data.updatedAt} existing={data.data} />
        )}
      </PageTransition>
    </ProtectedRoute>
  );
}
