'use client';

import Link from 'next/link';
import { AlertCircle, CheckCircle2, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Figure, FigureStrip, Panel, Tag } from '@/components/dashboard/PageKit';
import { Notice, card, errMsg, muted } from '@/components/results/kit';
import { useGetClassHubQuery, type ClassHub, type ClassTeaching } from '@/lib/store/api/classesApi';

export type HubTab = 'students' | 'teachers' | 'timetable' | 'register' | 'results';

const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;
const RESULT_LABEL = { OPEN: 'Collecting scores', CHECKED: 'Checked, waiting to release', RELEASED: 'Released' } as const;

type Job = { key: string; text: string; detail?: string; tab?: HubTab; href?: string; tone: 'urgent' | 'normal' };

/**
 * A class at a glance: the answer to "how is this class doing?" in one place. Each line that
 * needs action opens the tab (or page) where it gets done.
 */
export function ClassHubOverview({
  schoolId,
  classId,
  teaching,
  onTab,
}: {
  schoolId: string;
  classId: string;
  teaching: ClassTeaching | undefined;
  onTab: (t: HubTab) => void;
}) {
  const { currentData, error } = useGetClassHubQuery({ schoolId, classId });
  const hub = currentData?.data;
  if (error) return <Notice tone="error">{errMsg(error)}</Notice>;
  if (!hub) return <div className={cn(card, 'p-6 text-sm', muted)}>Loading this class…</div>;

  const subjects = teaching?.subjects ?? [];
  const withTeacher = subjects.filter((s) => s.teacher).length;
  const jobs = jobsFor(hub, teaching);
  const att = hub.attendance;
  const isPrimary = hub.arm.section === 'PRIMARY';

  return (
    <div className="space-y-5">
      <FigureStrip cols={4}>
        <Figure
          label="Students"
          value={hub.students.total}
          note={hub.students.boys || hub.students.girls ? `${hub.students.boys} boys · ${hub.students.girls} girls` : 'In this class now'}
          onClick={() => onTab('students')}
        />
        <Figure
          label={`Attendance${att?.term ? ` · ${att.term.name}` : ''}`}
          value={att?.inSchoolPercent != null ? `${att.inSchoolPercent}%` : '–'}
          tone={att?.inSchoolPercent != null && att.inSchoolPercent < (att.minPercent ?? 75) ? 'amber' : undefined}
          note={
            att?.term
              ? `${att.registersTaken ?? 0} of ${att.schoolDaysSoFar ?? 0} registers taken`
              : hub.term
                ? `${hub.term.name} starts ${new Date(hub.term.startDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' })}`
                : 'No term running'
          }
          onClick={() => onTab('register')}
        />
        <Figure
          label={`Results${hub.term ? ` · ${hub.term.name}` : ''}`}
          value={
            !hub.results
              ? '–'
              : hub.results.status === 'RELEASED'
                ? 'Released'
                : subjects.length || hub.results.started
                  ? `${hub.results.submitted}/${subjects.length || hub.results.started}`
                  : '–'
          }
          tone={hub.results?.status === 'RELEASED' ? 'green' : undefined}
          note={
            !hub.results
              ? 'No term running'
              : hub.results.status === 'RELEASED'
                ? 'Report cards are out'
                : subjects.length || hub.results.started
                  ? `subjects submitted · ${RESULT_LABEL[hub.results.status]}`
                  : 'No subjects planned yet'
          }
          onClick={() => onTab('results')}
        />
        {hub.fees ? (
          <Figure
            label={`Fees${hub.term ? ` · ${hub.term.name}` : ''}`}
            value={hub.fees.invoices ? naira(hub.fees.owing) : '–'}
            tone={hub.fees.owing > 0 ? 'amber' : hub.fees.invoices ? 'green' : undefined}
            progress={hub.fees.billed ? hub.fees.paid / hub.fees.billed : undefined}
            note={
              hub.fees.invoices
                ? `owed by ${hub.fees.studentsOwing} student${hub.fees.studentsOwing === 1 ? '' : 's'} · ${naira(hub.fees.paid)} of ${naira(hub.fees.billed)} paid`
                : 'No fees billed this term'
            }
          />
        ) : (
          <Figure
            label="Timetable"
            value={hub.timetable ? hub.timetable.lessonsPerWeek : '–'}
            note={hub.timetable ? `lessons a week · ${hub.timetable.subjects} subjects` : 'No term running'}
            onClick={() => onTab('timetable')}
          />
        )}
      </FigureStrip>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel title="Needs attention" note={jobs.length ? undefined : 'Nothing needs you right now.'}>
          {jobs.length ? (
            <ul className="divide-y divide-light-border dark:divide-dark-border">
              {jobs.map((j) => {
                const body = (
                  <>
                    <AlertCircle className={cn('mt-0.5 h-4 w-4 shrink-0', j.tone === 'urgent' ? 'text-rose-600' : 'text-amber-600')} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium">{j.text}</div>
                      {j.detail && <div className={cn('text-xs', muted)}>{j.detail}</div>}
                    </div>
                    <ChevronRight className={cn('h-4 w-4 shrink-0', muted)} />
                  </>
                );
                const cls = 'flex w-full items-start gap-3 px-5 py-3 text-left hover:bg-light-bg dark:hover:bg-dark-bg';
                return (
                  <li key={j.key}>
                    {j.href ? (
                      <Link href={j.href} className={cls}>
                        {body}
                      </Link>
                    ) : (
                      <button type="button" className={cls} onClick={() => j.tab && onTab(j.tab)}>
                        {body}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="flex items-center gap-2 px-5 py-4 text-sm text-green-700 dark:text-green-300">
              <CheckCircle2 className="h-4 w-4" />
              Registers, teachers, timetable and results are all on track.
            </div>
          )}
        </Panel>

        <Panel title="This class">
          <dl className="divide-y divide-light-border text-sm dark:divide-dark-border">
            <Row label={isPrimary ? 'Class teacher' : 'Form teacher'}>
              {hub.arm.formTeacher ? (
                <Link href={`/dashboard/school/staff/${hub.arm.formTeacher.id}`} className="font-medium hover:underline">
                  {hub.arm.formTeacher.name}
                </Link>
              ) : (
                <button type="button" onClick={() => onTab('teachers')} className="font-medium text-rose-600 hover:underline">
                  None yet
                </button>
              )}
            </Row>
            <Row label="Subjects with a teacher">
              {subjects.length ? (
                <span className={cn('tabular-nums', withTeacher < subjects.length && 'text-amber-700 dark:text-amber-300')}>
                  {withTeacher} of {subjects.length}
                </span>
              ) : (
                <span className={muted}>No weekly plan yet</span>
              )}
            </Row>
            <Row label="Lessons a week">{hub.timetable ? <span className="tabular-nums">{hub.timetable.lessonsPerWeek}</span> : <span className={muted}>–</span>}</Row>
            <Row label="Today's register">
              {!att?.term || !att.schoolDay ? (
                <span className={muted}>No school today</span>
              ) : att.todayTaken ? (
                <span>
                  <Tag tone="green">Taken</Tag> <span className={cn('ml-1 text-xs', muted)}>{att.todayAbsent ? `${att.todayAbsent} absent` : 'no one absent'}</span>
                </span>
              ) : (
                <Tag tone="grey">Not taken</Tag>
              )}
            </Row>
            <Row label="Last report cards">
              {hub.lastReleased ? (
                <span>
                  {hub.lastReleased.average != null ? `${hub.lastReleased.average.toFixed(1)}% average` : 'Released'}
                  <span className={cn('ml-1 text-xs', muted)}>{hub.lastReleased.termName}</span>
                </span>
              ) : (
                <span className={muted}>None released yet</span>
              )}
            </Row>
          </dl>
        </Panel>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-5 py-2.5">
      <dt className={muted}>{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

function jobsFor(hub: ClassHub, teaching: ClassTeaching | undefined): Job[] {
  const jobs: Job[] = [];
  const att = hub.attendance;
  const isPrimary = hub.arm.section === 'PRIMARY';
  if (!hub.arm.formTeacher) {
    jobs.push({ key: 'form', tone: 'urgent', tab: 'teachers', text: `No ${isPrimary ? 'class' : 'form'} teacher`, detail: 'Someone needs to look after this class and its report cards.' });
  }
  if (att?.term && att.schoolDay && !att.todayTaken) {
    jobs.push({ key: 'register', tone: 'normal', tab: 'register', text: "Today's register has not been taken" });
  }
  for (const s of att?.absentRuns ?? []) {
    jobs.push({ key: `run-${s.studentId}`, tone: 'urgent', href: `/dashboard/school/students/${s.studentId}`, text: `${s.name} has been absent ${s.days} school days in a row` });
  }
  if (att?.belowMinimum?.length) {
    jobs.push({
      key: 'below',
      tone: 'normal',
      tab: 'register',
      text: `${att.belowMinimum.length} student${att.belowMinimum.length === 1 ? ' is' : 's are'} under ${att.minPercent}% attendance this term`,
      detail: att.belowMinimum.slice(0, 3).map((s) => `${s.name} (${s.percent}%)`).join(', '),
    });
  }
  if (teaching && !teaching.subjects.length) {
    jobs.push({ key: 'plan', tone: 'normal', tab: 'teachers', text: 'This class has no weekly plan yet', detail: 'Set its subjects and periods so results, teachers and the timetable line up.' });
  }
  const noTeacher = (teaching?.subjects ?? []).filter((s) => !s.teacher);
  if (noTeacher.length) {
    jobs.push({ key: 'teachers', tone: 'normal', tab: 'teachers', text: `${noTeacher.length} subject${noTeacher.length === 1 ? ' has' : 's have'} no teacher`, detail: noTeacher.slice(0, 4).map((s) => s.name).join(', ') });
  }
  const short = (teaching?.subjects ?? []).filter((s) => s.scheduled < s.periods);
  if (short.length) {
    jobs.push({ key: 'timetable', tone: 'normal', tab: 'timetable', text: `${short.length} subject${short.length === 1 ? ' is' : 's are'} short of lessons on the timetable`, detail: short.slice(0, 4).map((s) => `${s.name} ${s.scheduled}/${s.periods}`).join(', ') });
  }
  if (hub.timetable && hub.timetable.withoutTeacher > 0) {
    jobs.push({ key: 'lessons', tone: 'normal', tab: 'timetable', text: `${hub.timetable.withoutTeacher} lesson${hub.timetable.withoutTeacher === 1 ? ' has' : 's have'} no teacher on the timetable` });
  }
  if (hub.results?.returned) {
    jobs.push({ key: 'returned', tone: 'normal', tab: 'results', text: `${hub.results.returned} score sheet${hub.results.returned === 1 ? ' was' : 's were'} sent back to the teacher` });
  }
  if (hub.results?.status === 'CHECKED') {
    jobs.push({ key: 'release', tone: 'normal', tab: 'results', text: 'Results are checked and waiting to be released' });
  }
  if (hub.fees && hub.fees.studentsOwing > 0) {
    jobs.push({ key: 'fees', tone: 'normal', href: '/dashboard/school/bursary', text: `${hub.fees.studentsOwing} student${hub.fees.studentsOwing === 1 ? ' owes' : 's owe'} fees this term`, detail: `${naira(hub.fees.owing)} outstanding` });
  }
  return jobs;
}
