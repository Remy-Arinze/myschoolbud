'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Link2 } from 'lucide-react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PageTransition } from '@/components/ui/PageTransition';
import { Button } from '@/components/ui/Button';
import { HelpVideoButton } from '@/components/ui/HelpVideoButton';
import { ShareRegistrationLinkModal } from '@/components/modals/ShareRegistrationLinkModal';
import { ReviewLockPanel, useSchoolUnderReview } from '@/components/review/UnderReview';
import { FilterChips } from '@/components/bursary/kit';
import { useGetAdmissionApplicationsQuery, useGetIncomingTransfersQuery } from '@/lib/store/api/schoolAdminApi';
import { useSchoolId } from '@/components/admissions/shared';
import { ApplicationsTab } from '@/components/admissions/ApplicationsTab';
import { TransfersInTab } from '@/components/admissions/TransfersInTab';
import { TransfersOutTab } from '@/components/admissions/TransfersOutTab';

type Tab = 'applications' | 'in' | 'out';
const TABS: Tab[] = ['applications', 'in', 'out'];

function AdmissionsContent() {
  const params = useSearchParams();
  const router = useRouter();
  // Old links used ?tab=incoming / outgoing
  const raw = params.get('tab');
  const tab: Tab = raw === 'outgoing' ? 'out' : raw === 'incoming' ? 'applications' : TABS.includes(raw as Tab) ? (raw as Tab) : 'applications';
  const setTab = (t: Tab) => {
    const next = new URLSearchParams(params.toString());
    if (t === 'applications') next.delete('tab');
    else next.set('tab', t);
    router.replace(`?${next.toString()}`, { scroll: false });
  };

  const { schoolId, schoolName } = useSchoolId();
  const [sharing, setSharing] = useState(false);
  // Same arguments as the tabs use, so these counts share their cached requests
  const { data: allApps } = useGetAdmissionApplicationsQuery({ schoolId: schoolId! }, { skip: !schoolId });
  const { data: waitingIn } = useGetIncomingTransfersQuery({ schoolId: schoolId!, status: 'APPROVED', page: 1, limit: 50 }, { skip: !schoolId });
  // Applications waiting on the school: new ones, and offers the family accepted (ready to enrol)
  const appCount = (allApps?.data ?? []).filter((a: any) => a.status === 'PENDING' || a.status === 'OFFER_ACCEPTED').length;
  const inCount = waitingIn?.data?.transfers?.length ?? 0;
  const link = schoolId && typeof window !== 'undefined' ? `${window.location.origin}/admission/${schoolId}` : '';

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-semibold tracking-tight text-[var(--light-text-primary)]" style={{ fontSize: 'var(--text-page-title)', fontFamily: 'var(--font-heading)' }}>
              Admissions
            </h1>
            <HelpVideoButton tutorial="applications" />
          </div>
          <p className="mt-0.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-page-subtitle)' }}>
            New applications, students joining from other schools, and students leaving.
          </p>
        </div>
        <Button variant="outline" size="sm" disabled={!schoolId} onClick={() => setSharing(true)}>
          <Link2 className="mr-1.5 h-4 w-4" /> Share admission link
        </Button>
      </div>

      <FilterChips<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'applications', label: 'Applications', count: appCount },
          { value: 'in', label: 'Transfers in', count: inCount },
          { value: 'out', label: 'Transfers out' },
        ]}
      />

      {!schoolId ? (
        <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
      ) : tab === 'applications' ? (
        <ApplicationsTab schoolId={schoolId} />
      ) : tab === 'in' ? (
        <TransfersInTab schoolId={schoolId} />
      ) : (
        <TransfersOutTab schoolId={schoolId} schoolName={schoolName} />
      )}

      <ShareRegistrationLinkModal
        isOpen={sharing}
        onClose={() => setSharing(false)}
        url={link}
        title="Share your admission link"
        urlLabel="Admission link"
        description="Families apply here. Each application lands under Applications, and the family gets a link to follow it."
        shareMessage={schoolName ? `Applications are open at ${schoolName}. Apply here:` : 'Applications are open. Apply here:'}
        shareMessageLabel="Message to share"
        emailSubject="School admission link"
        copySuccessMessage="Admission link copied"
      />
    </div>
  );
}

export default function AdmissionsPage() {
  const underReview = useSchoolUnderReview();
  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PageTransition>
        {underReview ? (
          // Admissions and transfers reach people outside the school: they wait for verification
          <ReviewLockPanel
            className="mx-auto mt-6 max-w-lg"
            title="Admissions and transfers open once your school is verified"
            message="Applications from families and transfers to or from other schools start after our team has reviewed your school. Until then you can add students yourself from the Students page."
          />
        ) : (
          <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-100" />}>
            <AdmissionsContent />
          </Suspense>
        )}
      </PageTransition>
    </ProtectedRoute>
  );
}
