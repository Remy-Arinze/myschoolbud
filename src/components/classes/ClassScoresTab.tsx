'use client';

import { useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { useGetMyResultClassesQuery } from '@/lib/store/api/resultsApi';
import { ScoreSheet } from '@/components/results/ScoreSheet';
import { ClassResults } from '@/components/results/ClassResults';
import { SheetTile, sheetQueue } from '@/components/results/SheetTile';
import { Notice, card, muted, errMsg } from '@/components/results/kit';
import { cn } from '@/lib/utils';

/**
 * Scores for one class, inside the teacher's class page: the subjects they teach here open
 * the same score sheet as Results. With `mode="class"` the form teacher sees the whole
 * class's results to check before release.
 */
export function ClassScoresTab({
  schoolId,
  termId,
  armId,
  mode = 'subjects',
}: {
  schoolId: string;
  termId?: string;
  armId: string;
  mode?: 'subjects' | 'class';
}) {
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const { data, isLoading, error, refetch } = useGetMyResultClassesQuery(
    { schoolId, termId: termId! },
    { skip: !termId, refetchOnMountOrArgChange: true },
  );
  const arm = data?.data.arms.find((a) => a.armId === armId);

  if (!termId) return <Notice>There is no active term yet. Scores open once the school starts a term.</Notice>;
  if (isLoading) return <div className={cn(card, 'p-6 text-sm', muted)}>Loading…</div>;
  if (error) return <Notice tone="error">{errMsg(error)}</Notice>;

  if (subjectId) {
    // After submitting, offer the next unfinished sheet in this class
    const next = sheetQueue(arm ? [arm] : []).find(
      (x) => x.subject.id !== subjectId && x.subject.students > 0 && (x.subject.status === 'OPEN' || x.subject.status === 'RETURNED'),
    );
    return (
      <ScoreSheet
        schoolId={schoolId}
        termId={termId}
        armId={armId}
        subjectId={subjectId}
        onBack={() => {
          setSubjectId(null);
          void refetch();
        }}
        embedded
        nextSheet={
          next
            ? {
                label: next.subject.name,
                open: () => setSubjectId(next.subject.id),
              }
            : null
        }
      />
    );
  }

  if (mode === 'class') {
    return <ClassResults schoolId={schoolId} termId={termId} armId={armId} onOpenSheet={(s) => setSubjectId(s)} />;
  }

  const subjects = arm?.subjects ?? [];
  if (!subjects.length) {
    return (
      <div className={cn(card, 'p-8 text-center')}>
        <ClipboardList className={cn('mx-auto mb-2 h-8 w-8', muted)} />
        <p className="font-medium">No subjects to score in this class</p>
        <p className={cn('text-sm', muted)}>
          {arm?.isFormClass
            ? 'You lead this class but don’t teach a subject in it. Check its results under Class results.'
            : 'Once the school assigns you a subject here for this session, its score sheet shows here.'}
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {subjects.map((s) => (
        <SheetTile key={s.id} subject={s} onOpen={() => setSubjectId(s.id)} />
      ))}
    </div>
  );
}
