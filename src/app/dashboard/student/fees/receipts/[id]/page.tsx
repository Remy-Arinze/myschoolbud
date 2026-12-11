'use client';

import { useParams } from 'next/navigation';
import { ReceiptText } from 'lucide-react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PageTransition, TransitionLink } from '@/components/ui/PageTransition';
import { useGetMyReceiptQuery } from '@/lib/store/api/bursaryApi';
import { EmptyState } from '@/components/bursary/kit';
import { ReceiptView } from '@/components/bursary/ReceiptView';

export default function StudentReceiptPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, isError } = useGetMyReceiptQuery(id);

  return (
    <ProtectedRoute roles={['STUDENT']}>
      <PageTransition>
        <div className="space-y-4 pb-10">
          <TransitionLink href="/dashboard/student/fees" direction="back" className="no-print inline-flex items-center gap-1 text-[var(--light-text-muted)] hover:text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-small)' }}>
            ← Fees
          </TransitionLink>
          {isLoading ? (
            <div className="mx-auto h-[640px] max-w-2xl animate-pulse rounded-2xl bg-[var(--light-surface)]" />
          ) : isError || !data?.data ? (
            <EmptyState icon={ReceiptText} title="Receipt not found" />
          ) : (
            <ReceiptView r={data.data} />
          )}
        </div>
      </PageTransition>
    </ProtectedRoute>
  );
}
