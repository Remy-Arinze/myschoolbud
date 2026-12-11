'use client';

import { useParams } from 'next/navigation';
import { ReceiptText } from 'lucide-react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PageTransition } from '@/components/ui/PageTransition';
import { useGetAdminReceiptQuery } from '@/lib/store/api/bursaryApi';
import { BursaryShell, EmptyState } from '@/components/bursary/kit';
import { ReceiptView } from '@/components/bursary/ReceiptView';

export default function AdminReceiptPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, isError } = useGetAdminReceiptQuery(id);
  const r = data?.data;

  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PageTransition>
        <BursaryShell
          back={{ href: r ? `/dashboard/school/bursary/students/${r.student.id}` : '/dashboard/school/bursary/payments', label: r ? r.student.name : 'Payments' }}
          title={r ? `Receipt ${r.number}` : 'Receipt'}
        >
          {isLoading ? (
            <div className="mx-auto h-[640px] max-w-2xl animate-pulse rounded-2xl bg-[var(--light-surface)]" />
          ) : isError || !r ? (
            <EmptyState icon={ReceiptText} title="Receipt not found" />
          ) : (
            <ReceiptView r={r} />
          )}
        </BursaryShell>
      </PageTransition>
    </ProtectedRoute>
  );
}
