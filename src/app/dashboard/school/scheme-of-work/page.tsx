'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PageHeader, Figure, FigureStrip, Tag } from '@/components/dashboard/PageKit';
import { Notice, card, errMsg, muted } from '@/components/results/kit';
import { SearchInput } from '@/components/ui/SearchInput';
import { Segmented } from '@/components/ui/Segmented';
import { cn } from '@/lib/utils';
import { useSchoolType } from '@/hooks/useSchoolType';
import { useGetMySchoolQuery } from '@/lib/store/api/schoolAdminApi';
import { useGetSchemeCoverageQuery, type CoverageRow } from '@/lib/store/api/schemeCoverageApi';

export default function SchemeOfWorkPage() {
  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <Suspense fallback={null}>
        <SchemeCoverage />
      </Suspense>
    </ProtectedRoute>
  );
}

type GroupBy = 'subject' | 'class' | 'teacher';
type Show = 'all' | 'behind' | 'noScheme';

const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' });

/** Where a row stands, in one word, for sorting and the tag */
function standing(r: CoverageRow): { rank: number; tag: React.ReactNode } {
  if (r.scheme.state === 'NONE') return { rank: 1, tag: <Tag tone="grey">No scheme</Tag> };
  if (r.scheme.state === 'PREPARING') return { rank: 2, tag: <Tag tone="grey">Being prepared</Tag> };
  const p = r.progress!;
  if (p.behind >= 3) return { rank: 0, tag: <Tag tone="amber">{p.behind} weeks behind</Tag> };
  if (p.behind > 0) return { rank: 0.5, tag: <Tag tone="amber">{p.behind === 1 ? '1 week behind' : `${p.behind} weeks behind`}</Tag> };
  if (!p.due) return { rank: 3, tag: <Tag tone="blue">Starting</Tag> };
  return { rank: 3, tag: <Tag tone="green">On track</Tag> };
}

function SchemeCoverage() {
  const { data: schoolRes } = useGetMySchoolQuery();
  const schoolId = schoolRes?.data?.id;
  const { currentType } = useSchoolType();
  // ?term=<id> looks back at another term of this section (e.g. last term)
  const termId = useSearchParams().get('term') || undefined;
  const [groupBy, setGroupBy] = useState<GroupBy>('subject');
  const [show, setShow] = useState<Show>('all');
  const [search, setSearch] = useState('');
  const { currentData, error, isFetching } = useGetSchemeCoverageQuery({ schoolId: schoolId!, schoolType: currentType || undefined, termId }, { skip: !schoolId });
  const cov = currentData?.data;

  const groups = useMemo(() => {
    if (!cov) return [];
    const q = search.trim().toLowerCase();
    const rows = cov.rows.filter((r) => {
      if (show === 'behind' && !(r.progress && r.progress.behind > 0)) return false;
      if (show === 'noScheme' && r.scheme.state === 'PUBLISHED') return false;
      return !q || `${r.subject} ${r.className} ${r.teacher?.name ?? ''}`.toLowerCase().includes(q);
    });
    const keyOf = (r: CoverageRow) => (groupBy === 'subject' ? r.subject : groupBy === 'class' ? r.className : r.teacher?.name ?? 'No teacher');
    const map = new Map<string, CoverageRow[]>();
    for (const r of rows) (map.get(keyOf(r)) ?? map.set(keyOf(r), []).get(keyOf(r))!).push(r);
    return [...map.entries()]
      .map(([name, list]) => ({
        name,
        rows: list.sort((a, b) => standing(a).rank - standing(b).rank || (b.progress?.behind ?? 0) - (a.progress?.behind ?? 0)),
        behind: list.filter((r) => r.progress && r.progress.behind > 0).length,
      }))
      // Groups with classes behind first, then by name
      .sort((a, b) => b.behind - a.behind || a.name.localeCompare(b.name, undefined, { numeric: true }));
  }, [cov, groupBy, show, search]);

  const s = cov?.summary;
  const live = s ? s.onTrack + s.behind : 0;

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title="Scheme of work"
        meta={
          cov?.term ? (
            <span>
              {cov.term.name}, {cov.term.session}
              {cov.term.ended ? ` · ended ${fmtDay(cov.term.endDate)}` : cov.term.weekOfTerm > 0 ? ` · week ${cov.term.weekOfTerm} of term` : ` · starts ${fmtDay(cov.term.startDate)}`}. Weeks count once their last day is over; teachers mark them on their class page.
            </span>
          ) : (
            <span>How far each class is through its scheme this term.</span>
          )
        }
      />

      {!schoolId || (!cov && !error) ? (
        <div className={cn(card, 'p-6 text-sm', muted)}>Loading…</div>
      ) : error ? (
        <Notice tone="error">{errMsg(error)}</Notice>
      ) : !cov?.term ? (
        <Notice>There is no term running in this section. Start one under School year to see scheme coverage.</Notice>
      ) : !cov.rows.length ? (
        <Notice>No lessons are on the timetable for {cov.term.name} yet. Scheme coverage follows the timetable: who teaches which subject to which class.</Notice>
      ) : (
        <>
          <FigureStrip cols={4}>
            <Figure
              label="Weeks taught so far"
              value={s!.weeksDue ? `${s!.weeksDone} of ${s!.weeksDue}` : '–'}
              progress={s!.weeksDue ? s!.weeksDone / s!.weeksDue : undefined}
              tone={s!.weeksDue && s!.weeksDone === s!.weeksDue ? 'green' : undefined}
              note={s!.weeksDue ? 'Across every class with a published scheme' : 'No teaching week is over yet'}
            />
            <Figure label="On track" value={live ? `${s!.onTrack} of ${live}` : '–'} tone={live && s!.onTrack === live ? 'green' : undefined} note="Class subjects with a published scheme" />
            <Figure
              label="Behind"
              value={s!.behind}
              tone={s!.behind ? 'amber' : undefined}
              note={s!.farBehind ? `${s!.farBehind} by 3 weeks or more` : s!.behind ? 'Weeks over but not marked taught' : 'Nobody is behind'}
              onClick={s!.behind ? () => setShow('behind') : undefined}
            />
            <Figure
              label="No scheme yet"
              value={s!.noScheme + s!.preparing}
              tone={s!.noScheme ? 'amber' : undefined}
              note={s!.preparing ? `${s!.preparing} being prepared` : `Of ${s!.classSubjects} class subjects`}
              onClick={s!.noScheme + s!.preparing ? () => setShow('noScheme') : undefined}
            />
          </FigureStrip>

          {s!.noScheme === s!.classSubjects && (
            <Notice>
              No class has a scheme of work for {cov.term.name} yet. Open a class and use its Scheme of work tab to set one up from the library; it is spread over the
              term&apos;s teaching weeks, skipping holidays.
            </Notice>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Segmented<GroupBy>
                value={groupBy}
                onChange={setGroupBy}
                options={[
                  { value: 'subject', label: 'By subject' },
                  { value: 'class', label: 'By class' },
                  { value: 'teacher', label: 'By teacher' },
                ]}
              />
              <Segmented<Show>
                value={show}
                onChange={setShow}
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'behind', label: `Behind${s!.behind ? ` (${s!.behind})` : ''}` },
                  { value: 'noScheme', label: 'No scheme' },
                ]}
              />
            </div>
            <SearchInput value={search} onChange={setSearch} placeholder="Search subject, class or teacher" containerClassName="sm:w-72" size="md" />
          </div>

          {!groups.length ? (
            <div className={cn(card, 'p-8 text-center text-sm', muted)}>
              {search ? 'No matches.' : show === 'behind' ? 'No class is behind. Good.' : 'Every class subject has a published scheme.'}
            </div>
          ) : (
            <div className={cn(card, 'overflow-x-auto', isFetching && 'opacity-70')}>
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className={cn('border-b border-light-border text-left text-xs dark:border-dark-border', muted)}>
                    <th className="px-5 py-2 font-medium">{groupBy === 'class' ? 'Subject' : 'Class'}</th>
                    <th className="px-3 py-2 font-medium">{groupBy === 'teacher' ? 'Subject' : 'Teacher'}</th>
                    <th className="px-3 py-2 font-medium">This week</th>
                    <th className="px-3 py-2 font-medium">Weeks taught</th>
                    <th className="px-3 py-2 font-medium" />
                  </tr>
                </thead>
                {groups.map((g) => (
                  <tbody key={g.name} className="divide-y divide-light-border dark:divide-dark-border">
                    <tr className="bg-slate-50/70 dark:bg-white/[0.03]">
                      <td colSpan={5} className="px-5 py-2">
                        <span className="font-semibold">{g.name}</span>
                        <span className={cn('ml-2 text-xs', g.behind ? 'text-amber-700 dark:text-amber-400' : muted)}>
                          {g.behind ? `${g.behind} of ${g.rows.length} behind` : g.rows.length === 1 ? (groupBy === 'class' ? '1 subject' : '1 class') : `${g.rows.length} ${groupBy === 'class' ? 'subjects' : 'classes'}`}
                        </span>
                      </td>
                    </tr>
                    {g.rows.map((r) => (
                      <CoverageLine key={`${r.armId}:${r.subjectId}`} r={r} groupBy={groupBy} />
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function CoverageLine({ r, groupBy }: { r: CoverageRow; groupBy: GroupBy }) {
  const p = r.progress;
  const st = standing(r);
  const href = `/dashboard/school/courses/${r.armId}?tab=curriculum${r.scheme.id ? `&scheme=${r.scheme.id}` : ''}${
    p?.firstMissing ? `&week=${p.firstMissing.weekNumber}` : p?.now ? `&week=${p.now.weekNumber}` : ''
  }`;
  return (
    <tr className="align-top hover:bg-light-bg dark:hover:bg-dark-bg">
      <td className="px-5 py-2.5">
        <div className="font-medium">{groupBy === 'class' ? r.subject : r.className}</div>
        <div className={cn('text-xs', muted)}>{r.lessonsPerWeek === 1 ? '1 lesson' : `${r.lessonsPerWeek} lessons`} a week</div>
      </td>
      <td className="px-3 py-2.5">
        {groupBy === 'teacher' ? (
<span>{r.subject}</span>
        ) : r.teacher ? (
          <Link href={`/dashboard/school/staff/${r.teacher.id}`} className="hover:underline">
            {r.teacher.name}
          </Link>
        ) : (
          <span className={muted}>No teacher</span>
        )}
      </td>
      <td className="max-w-[18rem] px-3 py-2.5">
        {p?.now ? (
          <>
            <div className="truncate" title={p.now.topic}>
              {p.now.catchUp ? 'Catch-up week' : `Wk ${p.now.weekNumber}: ${p.now.topic}`}
            </div>
            {!p.now.catchUp && <div className={cn('text-xs', p.now.done ? 'text-green-700' : muted)}>{p.now.done ? 'Marked taught' : 'Not marked yet'}</div>}
          </>
        ) : (
          <span className={muted}>–</span>
        )}
      </td>
      <td className="px-3 py-2.5">
        {p ? (
          <>
            <div className="flex items-center gap-2">
              <span className="tabular-nums">
                {p.due - p.behind} of {p.due}
              </span>
              <span className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                <span
                  className={cn('block h-full rounded-full', p.behind ? 'bg-amber-500' : 'bg-green-500')}
                  style={{ width: `${p.due ? ((p.due - p.behind) / p.due) * 100 : 0}%` }}
                />
              </span>
            </div>
            {p.firstMissing && (
              <div className={cn('mt-0.5 max-w-[16rem] truncate text-xs', muted)} title={p.firstMissing.topic}>
                Stopped before wk {p.firstMissing.weekNumber}: {p.firstMissing.topic}
              </div>
            )}
          </>
        ) : (
          <span className={muted}>–</span>
        )}
      </td>
      <td className="px-3 py-2.5 text-right">
        <div className="flex items-center justify-end gap-3">
          {st.tag}
          <Link href={href} className="text-sm font-medium text-blue-600 hover:underline">
            {r.scheme.state === 'NONE' ? 'Set up' : 'Open'}
          </Link>
        </div>
      </td>
    </tr>
  );
}
