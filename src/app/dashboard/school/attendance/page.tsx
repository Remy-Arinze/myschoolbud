'use client';

import { Suspense, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Button } from '@/components/ui/Button';
import { PageHeader, Figure, FigureStrip, Panel, Tag } from '@/components/dashboard/PageKit';
import { Notice, card, errMsg, muted } from '@/components/results/kit';
import { cn } from '@/lib/utils';
import { useSchoolType } from '@/hooks/useSchoolType';
import { useGetMySchoolQuery } from '@/lib/store/api/schoolAdminApi';
import { useGetAttendanceDayQuery } from '@/lib/store/api/attendanceApi';
import { RegisterSheet } from '@/components/attendance/RegisterSheet';
import { addDays, lagosToday, longDay } from '@/components/attendance/kit';

export default function SchoolAttendancePage() {
  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <Suspense fallback={null}>
        <SchoolAttendance />
      </Suspense>
    </ProtectedRoute>
  );
}

function SchoolAttendance() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { data: schoolRes } = useGetMySchoolQuery();
  const schoolId = schoolRes?.data?.id;
  const { currentType } = useSchoolType();
  const section = currentType && currentType !== 'TERTIARY' ? currentType : 'SECONDARY';
  const today = lagosToday();
  const date = params.get('date') || today;
  const armId = params.get('arm');

  const go = useCallback(
    (next: { date?: string; arm?: string | null }) => {
      const q = new URLSearchParams();
      const d = next.date ?? date;
      if (d && d !== today) q.set('date', d);
      if (next.arm) q.set('arm', next.arm);
      router.push(`${pathname}${q.size ? `?${q}` : ''}`);
    },
    [router, pathname, date, today],
  );

  const { currentData, isFetching, error } = useGetAttendanceDayQuery({ schoolId: schoolId!, schoolType: section, date }, { skip: !schoolId || !!armId });
  const day = currentData?.data;

  if (armId && schoolId) {
    return (
      <div className="w-full space-y-4">
        <button onClick={() => go({ arm: null })} className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--light-text-secondary)] hover:text-[var(--light-text-primary)]">
          <ArrowLeft className="h-4 w-4" />
          All classes
        </button>
        <RegisterSheet schoolId={schoolId} classArmId={armId} initialDate={date} onDateChange={(d) => go({ date: d, arm: armId })} />
      </div>
    );
  }

  const t = day?.totals;
  const inSchool = t ? t.present + t.late : 0;
  const markedStudents = t ? t.present + t.absent + t.late + t.other : 0;
  const untaken = day?.classes.filter((c) => !c.taken && c.students > 0) ?? [];

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title="Attendance"
        meta={<span>Each class takes one register a day. Present and late count as in school on report cards.</span>}
        actions={
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" aria-label="Day before" onClick={() => go({ date: addDays(date, -1) })}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <input
              type="date"
              aria-label="Day"
              value={date}
              max={today}
              onChange={(e) => e.target.value && go({ date: e.target.value })}
              className="h-9 rounded-lg border border-light-border bg-transparent px-2 text-sm dark:border-dark-border"
            />
            <Button size="sm" variant="outline" aria-label="Next day" disabled={date >= today} onClick={() => go({ date: addDays(date, 1) })}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            {date !== today && (
              <Button size="sm" variant="ghost" onClick={() => go({ date: today })}>
                Today
              </Button>
            )}
          </div>
        }
      />

      {!schoolId || (!day && !error) ? (
        <div className={cn(card, 'p-6 text-sm', muted)}>Loading…</div>
      ) : error ? (
        <Notice tone="error">{errMsg(error)}</Notice>
      ) : day ? (
        <>
          {!day.schoolDay && (
            <Notice>
              {longDay(day.date)}: {day.reason}. No registers are needed.
            </Notice>
          )}

          {day.schoolDay && t && (
            <FigureStrip cols={4}>
              <Figure
                label={`Registers taken · ${longDay(day.date)}`}
                value={`${t.taken} of ${t.classes}`}
                progress={t.classes ? t.taken / t.classes : 0}
                tone={t.taken === t.classes ? 'green' : undefined}
              />
              <Figure label="In school" value={inSchool} note={markedStudents ? `${Math.round((inSchool * 100) / markedStudents)}% of the ${markedStudents} marked` : 'No one marked yet'} />
              <Figure label="Absent" value={t.absent} tone={t.absent ? 'amber' : undefined} note={t.other ? `${t.other} excused or sick` : undefined} />
              <Figure label="Late" value={t.late} />
            </FigureStrip>
          )}

          {day.schoolDay && untaken.length > 0 && day.date === today && (
            <Notice tone="warn">
              {untaken.length === 1 ? '1 register has' : `${untaken.length} registers have`} not been taken yet: {untaken.slice(0, 6).map((c) => c.name).join(', ')}
              {untaken.length > 6 ? ` and ${untaken.length - 6} more` : ''}.
            </Notice>
          )}

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className={cn(card, 'overflow-x-auto')}>
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className={cn('border-b border-light-border text-left text-xs dark:border-dark-border', muted)}>
                    <th className="px-4 py-2 font-medium">Class</th>
                    <th className="px-3 py-2 font-medium">Form teacher</th>
                    <th className="px-3 py-2 font-medium">Register</th>
                    <th className="px-3 py-2 text-right font-medium">In school</th>
                    <th className="px-3 py-2 text-right font-medium">Absent</th>
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border dark:divide-dark-border">
                  {day.classes.map((c) => (
                    <tr key={c.classArmId} className="cursor-pointer hover:bg-light-bg dark:hover:bg-dark-bg" onClick={() => go({ arm: c.classArmId })}>
                      <td className="px-4 py-2.5">
                        <div className="font-medium">{c.name}</div>
                        <div className={cn('text-xs', muted)}>{c.students} students</div>
                      </td>
                      <td className="px-3 py-2.5">{c.formTeacher ?? <span className={muted}>None</span>}</td>
                      <td className="px-3 py-2.5">
                        {!day.schoolDay ? (
                          <span className={muted}>–</span>
                        ) : c.taken ? (
                          c.marked < c.students ? <Tag tone="amber">Part taken</Tag> : <Tag tone="green">Taken</Tag>
                        ) : (
                          <Tag tone="grey">Not taken</Tag>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{c.taken ? c.present + c.late : '–'}</td>
                      <td className={cn('px-3 py-2.5 text-right tabular-nums', c.absent > 0 && 'font-medium text-rose-600')}>{c.taken ? c.absent : '–'}</td>
                      <td className="px-3 py-2.5 text-right text-sm font-medium text-blue-600">{c.taken ? 'Open' : day.schoolDay ? 'Take' : 'Open'}</td>
                    </tr>
                  ))}
                  {!day.classes.length && (
                    <tr>
                      <td colSpan={6} className={cn('px-4 py-8 text-center', muted)}>
                        No class has students yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="space-y-5">
              <Panel title="Absent 3 days or more in a row" note="Counted on the days their register was taken.">
                {day.absentRuns.length ? (
                  <ul className="divide-y divide-light-border dark:divide-dark-border">
                    {day.absentRuns.map((s) => (
                      <li key={s.studentId} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                        <div className="min-w-0">
                          <Link href={`/dashboard/school/students/${s.studentId}`} className="font-medium hover:underline">
                            {s.name}
                          </Link>
                          <div className={cn('text-xs', muted)}>{s.className}</div>
                        </div>
                        <Tag tone="amber">{s.days} days</Tag>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={cn('px-5 py-4 text-sm', muted)}>No one.</p>
                )}
              </Panel>

              <Panel title={`Under ${day.minPercent}% this term`} note="Once at least 5 days are marked. Change the minimum in Settings → Attendance.">
                {day.belowMinimum.length ? (
                  <ul className="divide-y divide-light-border dark:divide-dark-border">
                    {day.belowMinimum.map((s) => (
                      <li key={s.studentId} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                        <div className="min-w-0">
                          <Link href={`/dashboard/school/students/${s.studentId}`} className="font-medium hover:underline">
                            {s.name}
                          </Link>
                          <div className={cn('text-xs', muted)}>{s.className}</div>
                        </div>
                        <span className="text-xs tabular-nums">
                          <span className="font-medium text-rose-600">{s.percent}%</span>
                          <span className={muted}>
                            {' '}
                            · {s.present} of {s.marked} days
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={cn('px-5 py-4 text-sm', muted)}>No one.</p>
                )}
              </Panel>
            </div>
          </div>
          {isFetching && <p className={cn('text-xs', muted)}>Refreshing…</p>}
        </>
      ) : null}
    </div>
  );
}
