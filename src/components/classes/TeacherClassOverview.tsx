'use client';

import { ChevronRight, ClipboardList, FileCheck, ListChecks } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useGetMyResultClassesQuery } from '@/lib/store/api/resultsApi';
import { SheetTile } from '@/components/results/SheetTile';
import { ClassTeachingPanel } from '@/components/classes/ClassTeachingPanel';
import { Figure, FigureStrip, Panel, SectionLabel } from '@/components/dashboard/PageKit';

type Topic = { weekNumber?: number; topic?: string; objectives?: string[] | string | null; status?: string } | null | undefined;

/**
 * A teacher's overview of one class, in the admin pages' style: figures, the score sheets
 * they owe here, what to teach next, and who teaches what.
 */
export function TeacherClassOverview({
  schoolId,
  classId,
  termId,
  termName,
  currentWeek,
  studentsCount,
  isFormTeacher,
  assessments,
  nextTopic,
  loadingTopic,
  onTab,
}: {
  schoolId: string;
  classId: string;
  termId?: string;
  termName?: string;
  currentWeek?: number | string | null;
  studentsCount: number;
  isFormTeacher: boolean;
  assessments: { _count?: { submissions?: number } }[];
  nextTopic: Topic;
  loadingTopic: boolean;
  onTab: (tab: string) => void;
}) {
  const { data } = useGetMyResultClassesQuery({ schoolId, termId: termId! }, { skip: !termId, refetchOnMountOrArgChange: true });
  const arm = data?.data.arms.find((a) => a.armId === classId);
  const sheets = arm?.subjects ?? [];
  const sheetsIn = sheets.filter((s) => s.status === 'SUBMITTED' || s.status === 'RELEASED').length;
  const toMark = assessments.reduce((n, a) => n + (a._count?.submissions ?? 0), 0);
  const objectives = Array.isArray(nextTopic?.objectives) ? nextTopic?.objectives.join(', ') : nextTopic?.objectives;

  return (
    <div className="space-y-6 pb-10">
      <FigureStrip cols={4}>
        <Figure label="Students" value={studentsCount} note={isFormTeacher ? 'in your form class' : 'in this class'} onClick={() => onTab('students')} />
        <Figure label="This term" value={currentWeek ? `Week ${currentWeek}` : '–'} note={termName ?? 'no active term'} />
        <Figure
          label="Score sheets"
          value={sheets.length ? `${sheetsIn}/${sheets.length}` : '–'}
          progress={sheets.length ? sheetsIn / sheets.length : undefined}
          note={sheets.length ? (sheetsIn === sheets.length ? 'all submitted' : 'submitted') : 'none for you here'}
          onClick={sheets.length ? () => onTab('scores') : undefined}
        />
        <Figure
          label="Assessments"
          value={assessments.length}
          tone={toMark ? 'amber' : undefined}
          note={toMark ? `${toMark} submission${toMark === 1 ? '' : 's'} to look at` : 'published this term'}
          onClick={() => onTab('assessments')}
        />
      </FigureStrip>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <div>
            <SectionLabel
              action={
                sheets.length > 0 && (
                  <button type="button" onClick={() => onTab('scores')} className="font-medium text-[var(--agora-blue)] hover:underline" style={{ fontSize: 'var(--text-small)' }}>
                    Open scores
                  </button>
                )
              }
            >
              Your score sheets
            </SectionLabel>
            {sheets.length ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {sheets.map((s) => (
                  <SheetTile key={s.id} subject={s} onOpen={() => onTab('scores')} />
                ))}
              </div>
            ) : (
              <Panel bodyClassName="px-5 py-4">
                <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                  {isFormTeacher ? 'You lead this class but don’t teach a subject in it.' : 'No subject of yours here this term.'}
                </p>
              </Panel>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Panel title="Next to teach" note="From your scheme of work" bodyClassName="px-5 py-4">
              {nextTopic ? (
                <div className="space-y-3">
                  <div>
                    <p className="font-medium uppercase tracking-wider text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-tiny)' }}>
                      Week {nextTopic.weekNumber}
                    </p>
                    <p className="line-clamp-1 font-semibold">{nextTopic.topic}</p>
                    {objectives && (
                      <p className="mt-0.5 line-clamp-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                        {objectives}
                      </p>
                    )}
                  </div>
                  <Button size="sm" variant="outline" onClick={() => onTab('scheme-of-work')}>
                    <ListChecks className="mr-1.5 h-3.5 w-3.5" />
                    {nextTopic.status === 'IN_PROGRESS' ? 'Continue' : 'Start'} this topic
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                    {loadingTopic ? 'Loading your teaching plan…' : 'All caught up, or no plan set yet.'}
                  </p>
                  <Button size="sm" variant="ghost" onClick={() => onTab('scheme-of-work')} disabled={loadingTopic}>
                    Scheme of work <ChevronRight className="ml-1 h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </Panel>

            <Panel title="Assessments" note={toMark ? 'Submissions waiting' : 'Nothing waiting'} bodyClassName="px-5 py-4">
              <div className="space-y-3">
                <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                  {toMark
                    ? `${toMark} submission${toMark === 1 ? ' is' : 's are'} in. Review them so their marks reach the score sheet.`
                    : 'Set a test or assignment online; its marks can count toward a score column.'}
                </p>
                <Button size="sm" variant="outline" onClick={() => onTab('assessments')}>
                  <FileCheck className="mr-1.5 h-3.5 w-3.5" />
                  {toMark ? 'Review submissions' : 'Assessments'}
                </Button>
              </div>
            </Panel>
          </div>

          {isFormTeacher && (
            <Panel bodyClassName="flex flex-wrap items-center justify-between gap-3 px-5 py-4" className="border-blue-200 dark:border-blue-900">
              <div className="min-w-0">
                <p className="font-semibold">You&apos;re the form teacher</p>
                <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                  Check every subject&apos;s scores and write comments before the principal releases report cards.
                </p>
              </div>
              <Button size="sm" onClick={() => onTab('reports')}>
                <ClipboardList className="mr-1.5 h-3.5 w-3.5" />
                Class results
              </Button>
            </Panel>
          )}
        </div>

        <div className="lg:col-span-2">
          <SectionLabel>Who teaches here</SectionLabel>
          <ClassTeachingPanel schoolId={schoolId} classId={classId} showPeriods={false} />
        </div>
      </div>
    </div>
  );
}
