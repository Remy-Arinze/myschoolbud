'use client';

import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Download, FileText } from 'lucide-react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { saveFile, useGetMyReportCardsQuery, useLazyDownloadMyReportCardQuery } from '@/lib/store/api/resultsApi';
import { Notice, card, muted, num, avg, stat, errMsg } from '@/components/results/kit';
import { cn } from '@/lib/utils';

/** Report cards the school has released. Scores in progress stay with teachers until release. */
export default function StudentResultsPage() {
  return (
    <ProtectedRoute roles={['STUDENT']}>
      <StudentResults />
    </ProtectedRoute>
  );
}

const pos = (n: number | null | undefined, shared?: boolean) => {
  if (!n) return '–';
  const v = n % 100;
  const suf = v >= 11 && v <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${shared ? '=' : ''}${n}${suf}`;
};

function StudentResults() {
  const { data, isLoading, error } = useGetMyReportCardsQuery();
  const reports = useMemo(() => data?.data ?? [], [data]);
  const [picked, setPicked] = useState<string | null>(null);
  const current = reports.find((r) => r.termId === picked) ?? reports[0];
  const [download, { isFetching }] = useLazyDownloadMyReportCardQuery();
  const r = current?.report;

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Results</h1>
          <p className={cn('text-sm', muted)}>Your report cards appear here once your school releases them.</p>
        </div>
        {r && (
          <Button
            variant="outline"
            disabled={isFetching}
            onClick={async () => {
              try {
                const url = await download({ termId: current.termId }).unwrap();
                saveFile(url, `Report card ${r.term?.name ?? ''} ${r.term?.session ?? ''}.pdf`.replace(/\//g, '-'));
              } catch (e) {
                toast.error(errMsg(e, 'Could not download your report card'));
              }
            }}
          >
            <Download className="mr-1.5 h-4 w-4" />
            {isFetching ? 'Preparing…' : 'Download PDF'}
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className={cn(card, 'p-6 text-sm', muted)}>Loading…</div>
      ) : error ? (
        <Notice tone="error">{errMsg(error)}</Notice>
      ) : !r ? (
        <div className={cn(card, 'p-10 text-center')}>
          <FileText className={cn('mx-auto mb-2 h-8 w-8', muted)} />
          <p className="font-medium">No report cards yet</p>
          <p className={cn('text-sm', muted)}>When your school releases this term&apos;s results, your report card shows here and you get a notification.</p>
        </div>
      ) : (
        <>
          {reports.length > 1 && (
            <div className="overflow-x-auto">
              <Segmented<string>
                value={current.termId}
                onChange={setPicked}
                options={reports.map((x) => ({ value: x.termId, label: `${x.report.term?.name} · ${x.report.term?.session}` }))}
                aria-label="Term"
              />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Average', r.average == null ? '–' : `${avg(r.average)}%`],
              ...(r.showPositions ? [['Position', r.position ? `${pos(r.position, r.positionShared)} of ${r.classSize}` : '–']] : []),
              ...(r.attendance?.marked ? [['Attendance', `${r.attendance.present} of ${r.attendance.marked} days`]] : []),
              ['Class', r.className],
            ].map(([label, value]) => (
              <div key={label} className={cn(card, 'p-4')}>
                <div className={cn('text-xs', muted)}>{label}</div>
                <div className="mt-1 text-lg font-semibold">{value}</div>
              </div>
            ))}
          </div>

          <div className={cn(card, 'overflow-x-auto')}>
            <table className="w-full min-w-[600px] text-sm">
              <thead>
                <tr className={cn('border-b border-light-border text-left text-xs dark:border-dark-border', muted)}>
                  <th className="px-4 py-2 font-medium">Subject</th>
                  {(r.subjects?.[0]?.cells ?? []).map((c: any) => (
                    <th key={c.name} className="px-2 py-2 text-center font-medium">
                      {c.name}
                      <span className="block font-normal">/{num(c.weight, 0)}</span>
                    </th>
                  ))}
                  <th className="px-2 py-2 text-center font-medium">Total</th>
                  <th className="px-2 py-2 text-center font-medium">Grade</th>
                  {r.showPositions && <th className="px-2 py-2 text-center font-medium">Pos.</th>}
                  <th className="px-2 py-2 text-center font-medium">Class avg</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border dark:divide-dark-border">
                {[...(r.subjects ?? [])].sort((a: any, b: any) => String(a.name).localeCompare(String(b.name))).map((s: any) => (
                  <tr key={s.name}>
                    <td className="px-4 py-2 font-medium">{s.name}</td>
                    {(s.cells ?? []).map((c: any) => (
                      <td key={c.name} className="px-2 py-2 text-center tabular-nums">
                        {c.absent ? 'ABS' : num(c.value)}
                      </td>
                    ))}
                    <td className="px-2 py-2 text-center font-semibold tabular-nums">{num(s.total)}</td>
                    <td className="px-2 py-2 text-center">
                      <span className="font-semibold">{s.grade ?? '–'}</span> <span className={cn('text-xs', muted)}>{s.remark}</span>
                    </td>
                    {r.showPositions && <td className="px-2 py-2 text-center tabular-nums">{pos(s.position, s.positionShared)}</td>}
                    <td className={cn('px-2 py-2 text-center tabular-nums', muted)}>{stat(s.classAverage)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className={cn(card, 'p-4')}>
              <div className={cn('text-xs', muted)}>Form teacher{r.formTeacherName ? ` · ${r.formTeacherName}` : ''}</div>
              <p className="mt-1 text-sm">{r.formTeacherComment || '–'}</p>
            </div>
            <div className={cn(card, 'p-4')}>
              <div className={cn('text-xs', muted)}>Principal</div>
              <p className="mt-1 text-sm">{r.principalComment || '–'}</p>
            </div>
          </div>
          {r.nextTermBegins && (
            <p className={cn('text-sm', muted)}>
              Next term begins {new Date(r.nextTermBegins).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.
            </p>
          )}
        </>
      )}
    </div>
  );
}
