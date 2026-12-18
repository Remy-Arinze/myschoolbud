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
import { SheetTile, sheetQueue } from '@/components/results/SheetTile';
import { Notice, errMsg } from '@/components/results/kit';
import { Figure, FigureStrip, PageHeader, Panel, SectionLabel, Tag } from '@/components/dashboard/PageKit';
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
  const { school, activeTerm, activeSession, isLoading } = useTeacherDashboard();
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

  // Refetched on every visit so progress is current after a sheet is worked on
  const { data, isLoading: loadingClasses, error } = useGetMyResultClassesQuery(
    { schoolId: schoolId!, termId },
    { skip: !schoolId || !termId, refetchOnMountOrArgChange: true },
  );
  const arms = data?.data.arms ?? [];
  const queue = sheetQueue(arms);
  // A class with no students owes no sheet
  const owed = queue.filter((x) => x.subject.students > 0);
  const returned = owed.filter((x) => x.subject.status === 'RETURNED');
  const finished = owed.filter((x) => x.subject.status === 'SUBMITTED' || x.subject.status === 'RELEASED').length;
  const toDo = owed.length - finished;
  const formArm = arms.find((a) => a.isFormClass);

  // A sheet or a class view is its own screen with its own header
  if (termId && schoolId && armId && subjectId) {
    const next = owed.find(
      (x) => !(x.arm.armId === armId && x.subject.id === subjectId) && (x.subject.status === 'OPEN' || x.subject.status === 'RETURNED'),
    );
    return (
      <div className="w-full">
        <ScoreSheet
          key={`${armId}:${subjectId}`}
          schoolId={schoolId}
          termId={termId}
          armId={armId}
          subjectId={subjectId}
          onBack={() => go({})}
          nextSheet={next ? { label: `${next.arm.name} ${next.subject.name}`, open: () => go({ arm: next.arm.armId, subject: next.subject.id }) } : null}
        />
      </div>
    );
  }
  if (termId && schoolId && armId) {
    const arm = arms.find((a) => a.armId === armId);
    return (
      <div className="w-full">
        <PageHeader
          back={{ onClick: () => go({}), label: 'All my sheets' }}
          title={`${arm?.name ?? 'Class'} results`}
          meta={activeTerm?.name ? <span>{activeTerm.name}</span> : undefined}
        />
        <ClassResults schoolId={schoolId} termId={termId} armId={armId} onOpenSheet={(s) => go({ arm: armId, subject: s })} />
      </div>
    );
  }

  return (
    <div className="w-full">
      <PageHeader
        title="Results"
        meta={
          <>
            {activeSession?.name && <span>{activeSession.name}</span>}
            {activeSession?.name && activeTerm?.name && <span aria-hidden>·</span>}
            {activeTerm?.name && <span>{activeTerm.name}</span>}
          </>
        }
        actions={
          formArm ? (
            <Button variant="outline" size="sm" onClick={() => go({ arm: formArm.armId })}>
              <Users className="mr-1.5 h-4 w-4" />
              {formArm.name} class results
            </Button>
          ) : undefined
        }
      />

      {isLoading || (loadingClasses && !data) ? (
        <div className="space-y-3">
          <div className="h-24 animate-pulse rounded-3xl bg-[var(--light-card)] dark:bg-dark-card" />
          <div className="h-48 animate-pulse rounded-3xl bg-[var(--light-card)] dark:bg-dark-card" />
        </div>
      ) : !termId ? (
        <Notice>There is no active term yet. Results open once the school starts a term.</Notice>
      ) : error ? (
        <Notice tone="error">{errMsg(error)}</Notice>
      ) : !arms.length ? (
        <div className="rounded-3xl border border-dashed border-[var(--light-border)] bg-[var(--light-surface)] px-6 py-14 text-center dark:border-dark-border dark:bg-dark-card">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white text-[var(--agora-blue)] dark:bg-dark-bg">
            <ClipboardList className="h-5 w-5" />
          </span>
          <h2 className="mt-4 text-xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
            No sheets for you yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
            Once the school gives you a subject in a class for this session, its score sheet shows here.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <FigureStrip cols={3}>
            <Figure
              label="Sheets to finish"
              value={toDo}
              tone={toDo ? 'blue' : 'green'}
              note={toDo ? 'enter scores, then submit' : 'all done for this term'}
            />
            <Figure
              label="Returned to you"
              value={returned.length}
              tone={returned.length ? 'amber' : undefined}
              note={returned.length ? 'need a change first' : 'nothing sent back'}
            />
            <Figure
              label="Submitted"
              value={`${finished}/${owed.length}`}
              progress={owed.length ? finished / owed.length : 0}
              note={finished === owed.length && owed.length ? 'every sheet is in' : 'sheets with the form teacher'}
            />
          </FigureStrip>

          {returned.length > 0 && (
            <div>
              <SectionLabel>Needs a change first</SectionLabel>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {returned.map((x) => (
                  <SheetTile
                    key={`${x.arm.armId}:${x.subject.id}`}
                    subject={x.subject}
                    prefix={x.arm.name}
                    onOpen={() => go({ arm: x.arm.armId, subject: x.subject.id })}
                  />
                ))}
              </div>
            </div>
          )}

          <div>
            <SectionLabel>My sheets by class</SectionLabel>
            <Panel>
              {arms.map((arm, i) => {
                const armOwed = arm.students ? arm.subjects : [];
                const armDone = armOwed.filter((s) => s.status === 'SUBMITTED' || s.status === 'RELEASED').length;
                return (
                  <div
                    key={arm.armId}
                    className={cn('flex flex-col gap-3 px-5 py-4 md:flex-row md:items-start', i > 0 && 'border-t border-[var(--light-border)] dark:border-dark-border')}
                  >
                    <div className="md:w-48 md:shrink-0 md:pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-[var(--light-text-primary)] dark:text-white" style={{ fontSize: 'var(--text-card-title)' }}>
                          {arm.name}
                        </h3>
                        {arm.isFormClass && <Tag>Form class</Tag>}
                      </div>
                      <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                        {arm.students} student{arm.students === 1 ? '' : 's'}
                        {armOwed.length > 0 && ` · ${armDone}/${armOwed.length} in`}
                      </p>
                      {arm.isFormClass && (
                        <button
                          type="button"
                          onClick={() => go({ arm: arm.armId })}
                          className="mt-1 font-medium text-[var(--agora-blue)] hover:underline"
                          style={{ fontSize: 'var(--text-small)' }}
                        >
                          Check class results
                        </button>
                      )}
                    </div>
                    {arm.subjects.length ? (
                      <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                        {arm.subjects.map((s) => (
                          <SheetTile key={s.id} subject={s} onOpen={() => go({ arm: arm.armId, subject: s.id })} />
                        ))}
                      </div>
                    ) : (
                      <p className="flex-1 text-[var(--light-text-muted)] md:pt-1" style={{ fontSize: 'var(--text-small)' }}>
                        You don&apos;t teach a subject here; you check its results as form teacher.
                      </p>
                    )}
                  </div>
                );
              })}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
