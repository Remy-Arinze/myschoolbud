'use client';

import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PageTransition } from '@/components/ui/PageTransition';
import { LeavingCodeCard } from '@/components/transfers/LeavingCodeCard';

export default function StudentLeavingCodePage() {
  return (
    <ProtectedRoute roles={['STUDENT']}>
      <PageTransition>
        <div className="max-w-3xl space-y-5 pb-10">
          <div>
            <h1 className="font-semibold tracking-tight" style={{ fontSize: 'var(--text-page-title)', fontFamily: 'var(--font-heading)' }}>
              Leaving code
            </h1>
            <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-page-subtitle)' }}>
              Take your records to your next school or university.
            </p>
          </div>
          <LeavingCodeCard showEmpty />
        </div>
      </PageTransition>
    </ProtectedRoute>
  );
}
