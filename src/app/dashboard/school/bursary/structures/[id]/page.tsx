'use client';

import { useParams } from 'next/navigation';
import { FileQuestion } from 'lucide-react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PageTransition, TransitionLink } from '@/components/ui/PageTransition';
import { Button } from '@/components/ui/Button';
import { StructureBuilder } from '@/components/bursary/StructureBuilder';
import { EmptyState } from '@/components/bursary/kit';
import { useGetFeeStructureQuery } from '@/lib/store/api/bursaryApi';

export default function FeeStructurePage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, isError } = useGetFeeStructureQuery(id);

  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PageTransition>
        {isLoading ? (
          <div className="space-y-4">
            <div className="h-8 w-64 animate-pulse rounded-lg bg-[var(--light-card)]" />
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="h-[520px] animate-pulse rounded-2xl bg-[var(--light-surface)]" />
              <div className="h-80 animate-pulse rounded-2xl bg-[var(--light-surface)]" />
            </div>
          </div>
        ) : isError || !data?.data ? (
          <EmptyState
            icon={FileQuestion}
            title="Fee structure not found"
            body="It may have been deleted."
            action={
              <TransitionLink href="/dashboard/school/bursary/structures" direction="back">
                <Button variant="outline">Back to fee structures</Button>
              </TransitionLink>
            }
          />
        ) : (
          // key: remount when a draft becomes published so the view swaps cleanly
          <StructureBuilder key={`${data.data.id}-${data.data.status}`} existing={data.data} />
        )}
      </PageTransition>
    </ProtectedRoute>
  );
}
