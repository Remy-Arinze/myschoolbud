'use client';

import { Suspense, useCallback } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ClipboardList, Users } from 'lucide-react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Button } from '@/components/ui/Button';
import { useTeacherDashboard } from '@/hooks/useTeacherDashboard';
import { useGetMyResultClassesQuery } from '@/lib/store/api/resultsApi';
import { ScoreSheet } from '@/components/results/ScoreSheet';
import { ClassResults } from '@/components/results/ClassResults';
import { Notice, card, muted, errMsg } from '@/components/results/kit';
import { cn } from '@/lib/utils';

export default function TeacherResultsPage() {
  return (
    <ProtectedRoute roles={['TEACHER']}>
      <Suspense fallback={null}>
        <TeacherResults />
      </Suspense>
    </ProtectedRoute>
  );
}

function TeacherResults() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { school, activeTerm, isLoading } = useTeacherDashboard();
  const schoolId = school?.id;
  const termId = params.get('term') || activeTerm?.id || '';
  const armId = params.get('arm');
  const subjectId = params.get('subject');

  const go = useCallback(
    (next: { arm?: string | null; subject?: string | null }) => {
      const q = new URLSearchParams();
      if (termId) q.set('term', termId);
      if (next.arm) q.set('arm', next.arm);
      if (next.subject) q.set('subject', next.subject);
      router.push(`${pathname}?${q.toString()}`);
    },
    [router, pathname, termId],
  );

  const { data, isLoading: loadingClasses, error } = useGetMyResultClassesQuery(
    { schoolId: schoolId!, termId },
    { skip: !schoolId || !termId },
  );
  const arms = data?.data.arms ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold">Results</h1>
        <p className={cn('text-sm', muted)}>
          Enter scores for the subjects you teach{arms.some((a) => a.isFormClass) ? ', then check your form class before the principal releases it' : ''}.
        </p>
      </div>

      {isLoading || (loadingClasses && !data) ? (
        <div className={cn(card, 'p-6 text-sm', muted)}>Loading…</div>
      ) : !termId ? (
        <Notice>There is no active term yet. Results open once the school starts a term.</Notice>
      ) : error ? (
        <Notice tone="error">{errMsg(error)}</Notice>
      ) : armId && subjectId ? (
        <ScoreSheet schoolId={schoolId!} termId={termId} armId={armId} subjectId={subjectId} onBack={() => go({})} />
      ) : armId ? (
        <div className="space-y-3">
          <button onClick={() => go({})} className="text-sm font-medium text-blue-600 hover:underline">
            ← All my classes
          </button>
          <ClassResults schoolId={schoolId!} termId={termId} armId={armId} onOpenSheet={(s) => go({ arm: armId, subject: s })} />
        </div>
      ) : arms.length === 0 ? (
        <div className={cn(card, 'p-8 text-center')}>
          <ClipboardList className={cn('mx-auto mb-2 h-8 w-8', muted)} />
          <p className="font-medium">No classes to enter results for</p>
          <p className={cn('text-sm', muted)}>Once the school assigns you subjects in a class for this session, they show here.</p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {arms.map((arm) => (
            <div key={arm.armId} className={cn(card, 'p-4')}>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{arm.name}</span>
                  {arm.isFormClass && (
                    <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">
                      Form class
                    </span>
                  )}
                </div>
                {arm.isFormClass && (
                  <Button size="sm" variant="outline" onClick={() => go({ arm: arm.armId })}>
                    <Users className="mr-1.5 h-3.5 w-3.5" />
                    Class results
                  </Button>
                )}
              </div>
              {arm.subjects.length ? (
                <div className="flex flex-wrap gap-2">
                  {arm.subjects.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => go({ arm: arm.armId, subject: s.id })}
                      className="rounded-lg border border-light-border px-3 py-1.5 text-sm hover:border-blue-500 dark:border-dark-border"
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              ) : (
                <p className={cn('text-sm', muted)}>You don&apos;t teach a subject here; you check its results as form teacher.</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
