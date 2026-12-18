'use client';

import { Suspense, useCallback, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/ui/Modal';
import { TermPicker } from '@/components/ui/TermPicker';
import { useSchoolType } from '@/hooks/useSchoolType';
import { useGetActiveSessionQuery, useGetMySchoolQuery, useGetSessionsQuery } from '@/lib/store/api/schoolAdminApi';
import { buildTermOptions } from '@/lib/academic/buildTermOptions';
import { useGetResultsOverviewQuery, useReleaseCheckedClassesMutation, useSetResultsReleaseDateMutation } from '@/lib/store/api/resultsApi';
import { ScoreSheet } from '@/components/results/ScoreSheet';
import { ClassResults } from '@/components/results/ClassResults';
import { ClassChip, Notice, card, muted, errMsg, releaseDay } from '@/components/results/kit';
import { cn } from '@/lib/utils';
import { ArrowLeft, CalendarClock, X } from 'lucide-react';
import Link from 'next/link';
import { PageHeader } from '@/components/dashboard/PageKit';

export default function SchoolResultsPage() {
  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <Suspense fallback={null}>
        <SchoolResults />
      </Suspense>
    </ProtectedRoute>
  );
}

function SchoolResults() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { data: schoolRes } = useGetMySchoolQuery();
  const schoolId = schoolRes?.data?.id;
  const { currentType } = useSchoolType();
  const { data: activeRes, isLoading: loadingActive } = useGetActiveSessionQuery(
    { schoolId: schoolId!, schoolType: currentType || undefined },
    { skip: !schoolId },
  );
  const { data: sessionsRes } = useGetSessionsQuery({ schoolId: schoolId!, schoolType: currentType || undefined }, { skip: !schoolId });
  const terms = useMemo(() => buildTermOptions(sessionsRes?.data, { schoolType: currentType }), [sessionsRes, currentType]);
  const activeTermId = activeRes?.data?.term?.id;
  const termId = params.get('term') || activeTermId || '';
  const armId = params.get('arm');
  const subjectId = params.get('subject');

  const go = useCallback(
    (next: { term?: string; arm?: string | null; subject?: string | null }) => {
      const q = new URLSearchParams();
      const t = next.term ?? termId;
      if (t) q.set('term', t);
      if (next.arm) q.set('arm', next.arm);
      if (next.subject) q.set('subject', next.subject);
      router.push(`${pathname}?${q.toString()}`);
    },
    [router, pathname, termId],
  );

  const { data, isLoading, isFetching, error } = useGetResultsOverviewQuery({ schoolId: schoolId!, termId }, { skip: !schoolId || !termId || !!armId });
  const allArms = data?.data.arms ?? [];
  const arms = allArms.filter((a) => a.students > 0);
  const emptyArms = allArms.filter((a) => a.students === 0);
  const checked = arms.filter((a) => a.status === 'CHECKED').length;
  const releasedCount = arms.filter((a) => a.status === 'RELEASED').length;
  const [releaseChecked, { isLoading: releasing }] = useReleaseCheckedClassesMutation();
  const [confirmAll, setConfirmAll] = useState(false);
  const releaseBy = data?.data.releaseBy ?? 'ADMIN';
  const releaseAt = data?.data.releaseAt ?? null;
  const holding = !!releaseAt && new Date(releaseAt) > new Date();
  const waiting = arms.filter((a) => a.scheduled).length;
  const [saveDate, { isLoading: savingDate }] = useSetResultsReleaseDateMutation();
  const [dateDraft, setDateDraft] = useState<string | null>(null);
  const shownDate = dateDraft ?? (releaseAt ? lagosYmd(releaseAt) : '');
  const setDate = async (date: string | null) => {
    try {
      const r = await saveDate({ schoolId: schoolId!, termId, date }).unwrap();
      setDateDraft(null);
      const moved = r.data.moved;
      toast.success(
        date
          ? `Results go out on ${releaseDay(r.data.releaseAt, true)}${moved ? `, including ${moved} class${moved === 1 ? '' : 'es'} already released` : ''}.`
          : moved
            ? `Release date removed. ${moved} waiting class${moved === 1 ? '' : 'es'} went out now.`
            : 'Release date removed. Classes go out as soon as they are released.',
      );
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  return (
    <div className="w-full space-y-5">
      {!(armId && subjectId) && (
        <PageHeader
          title="Results"
          meta={
            <span>
              {releaseBy === 'FORM_TEACHER'
                ? 'Teachers submit scores, and form teachers release their own class once it is complete.'
                : releaseBy === 'MIXED'
                  ? 'Teachers submit scores. In one section form teachers release their class; in the other they check it and you release.'
                  : 'Teachers submit scores, form teachers check their class, and you release report cards.'}{' '}
              <Link href="/dashboard/school/settings/profile?tab=grading#release" className="font-medium text-blue-600 hover:underline">
                Change who releases
              </Link>
            </span>
          }
          actions={
            terms.length > 0 && termId ? (
              <TermPicker terms={terms} value={termId} currentTermId={activeTermId} onChange={(t) => go({ term: t })} />
            ) : undefined
          }
        />
      )}

      {!schoolId || loadingActive ? (
        <div className={cn(card, 'p-6 text-sm', muted)}>Loading…</div>
      ) : !termId ? (
        <Notice>There is no active term yet. Start one in session settings to collect results.</Notice>
      ) : armId && subjectId ? (
        <ScoreSheet schoolId={schoolId!} termId={termId} armId={armId} subjectId={subjectId} onBack={() => go({ arm: armId })} />
      ) : armId ? (
        <div className="space-y-3">
          <button onClick={() => go({})} className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--light-text-secondary)] hover:text-[var(--light-text-primary)]">
            <ArrowLeft className="h-4 w-4" />
            All classes
          </button>
          <ClassResults schoolId={schoolId!} termId={termId} armId={armId} onOpenSheet={(s) => go({ arm: armId, subject: s })} />
        </div>
      ) : isLoading || (!data && !error) ? (
        <div className={cn(card, 'p-6 text-sm', muted)}>Loading classes…</div>
      ) : error ? (
        <Notice tone="error">{errMsg(error)}</Notice>
      ) : (
        <>
          <div className={cn(card, 'flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3')}>
            <CalendarClock className="h-5 w-5 shrink-0 text-violet-600" />
            <div className="min-w-[14rem] flex-1">
              <div className="text-sm font-medium">
                {holding ? `Results go out on ${releaseDay(releaseAt, true)} at 8am` : 'Release date'}
              </div>
              <p className={cn('text-xs', muted)}>
                {holding
                  ? 'Classes released before then wait, so every family gets results the same day.'
                  : 'Optional. Set a day and every class released before it reaches students together that morning.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="date"
                aria-label="Release date"
                value={shownDate}
                min={lagosYmd(new Date().toISOString())}
                onChange={(e) => setDateDraft(e.target.value)}
                className="h-9 rounded-lg border border-light-border bg-transparent px-2 text-sm dark:border-dark-border"
              />
              {dateDraft !== null && dateDraft !== (releaseAt ? lagosYmd(releaseAt) : '') && dateDraft && (
                <Button size="sm" disabled={savingDate} onClick={() => setDate(dateDraft)}>
                  Save
                </Button>
              )}
              {releaseAt && (
                <Button size="sm" variant="ghost" aria-label="Remove release date" disabled={savingDate} onClick={() => setDate(null)}>
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className={cn('text-sm', muted)}>
              {arms.length} classes{releaseBy !== 'FORM_TEACHER' && ` · ${checked} checked and waiting`} · {releasedCount} released
              {waiting > 0 && ` (${waiting} waiting for ${releaseDay(releaseAt)})`}
              {isFetching && ' · refreshing…'}
            </p>
            {(releaseBy !== 'FORM_TEACHER' || checked > 0) && (
              <Button disabled={!checked || releasing} onClick={() => setConfirmAll(true)}>
                Release {checked || ''} checked class{checked === 1 ? '' : 'es'}
              </Button>
            )}
          </div>
          <div className={cn(card, 'overflow-x-auto')}>
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className={cn('border-b border-light-border text-left text-xs dark:border-dark-border', muted)}>
                  <th className="px-4 py-2 font-medium">Class</th>
                  <th className="px-3 py-2 font-medium">Form teacher</th>
                  <th className="px-3 py-2 font-medium">Subjects in</th>
                  <th className="px-3 py-2 font-medium">Comments</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border dark:divide-dark-border">
                {arms.map((a) => {
                  const pct = a.subjects ? Math.round((a.sheetsSubmitted / a.subjects) * 100) : 0;
                  return (
                    <tr key={a.armId} className="cursor-pointer hover:bg-light-bg dark:hover:bg-dark-bg" onClick={() => go({ arm: a.armId })}>
                      <td className="px-4 py-2.5">
                        <div className="font-medium">{a.name}</div>
                        <div className={cn('text-xs', muted)}>{a.students} students</div>
                      </td>
                      <td className="px-3 py-2.5">{a.formTeacher ?? <span className={muted}>None</span>}</td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-20 rounded-full bg-light-border dark:bg-dark-border">
                            <div className="h-1.5 rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="tabular-nums">
                            {a.sheetsSubmitted}/{a.subjects}
                          </span>
                          {a.sheetsReturned > 0 && <span className="text-xs text-amber-700 dark:text-amber-300">{a.sheetsReturned} returned</span>}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">
                        {a.comments}/{a.students}
                      </td>
                      <td className="px-3 py-2.5">
                        <ClassChip status={a.status} scheduled={a.scheduled} />
                      </td>
                      <td className="px-3 py-2.5 text-right text-sm font-medium text-blue-600">Open</td>
                    </tr>
                  );
                })}
                {!arms.length && (
                  <tr>
                    <td colSpan={6} className={cn('px-4 py-8 text-center', muted)}>
                      No class has students enrolled for this term yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {emptyArms.length > 0 && (
            <p className={cn('text-xs', muted)}>
              {emptyArms.length} class{emptyArms.length === 1 ? ' has' : 'es have'} no students this term: {emptyArms.map((a) => a.name).join(', ')}.
            </p>
          )}
        </>
      )}

      <ConfirmModal
        isOpen={confirmAll}
        onClose={() => setConfirmAll(false)}
        title={`Release ${checked} checked class${checked === 1 ? '' : 'es'}?`}
        message={`Every student in these classes gets their report card ${holding ? `on ${releaseDay(releaseAt, true)} at 8am` : 'now'}. You can reopen a class later if something is wrong.`}
        confirmText="Release"
        variant="primary"
        isLoading={releasing}
        onConfirm={async () => {
          try {
            const r = await releaseChecked({ schoolId: schoolId!, termId }).unwrap();
            if (r.data.failed.length) toast.error(`${r.data.released} released, ${r.data.failed.length} could not be: ${r.data.failed[0].reason}`);
            else toast.success(`${r.data.released} class${r.data.released === 1 ? '' : 'es'} released`);
            setConfirmAll(false);
          } catch (e) {
            toast.error(errMsg(e));
            throw e;
          }
        }}
      />
    </div>
  );
}

/** YYYY-MM-DD of an instant, in Lagos. */
function lagosYmd(iso: string) {
  return new Date(new Date(iso).getTime() + 3_600_000).toISOString().slice(0, 10);
}
