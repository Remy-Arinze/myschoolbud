'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { ArrowLeft, Send } from 'lucide-react';
import { useDispatch } from 'react-redux';
import type { AppDispatch } from '@/lib/store/store';
import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/ui/Modal';
import { cn } from '@/lib/utils';
import {
  resultsApi,
  useGetScoreSheetQuery,
  usePlaceAssessmentMutation,
  useSaveScoreCellMutation,
  useSubmitScoreSheetMutation,
  type ResultColumn,
  type SheetRow,
} from '@/lib/store/api/resultsApi';
import { SheetChip, Notice, errMsg, num, ordinal, card, muted } from './kit';

type Args = { schoolId: string; termId: string; armId: string; subjectId: string };

/**
 * One subject's scores for one class. Type a mark and leave the box (or press Enter) to save;
 * Enter moves down the column. Columns fed by an online assessment are read-only here.
 */
export function ScoreSheet({ onBack, ...args }: Args & { onBack?: () => void }) {
  const dispatch = useDispatch<AppDispatch>();
  const { data, isLoading, error } = useGetScoreSheetQuery(args);
  const [saveCell] = useSaveScoreCellMutation();
  const [submit, { isLoading: submitting }] = useSubmitScoreSheetMutation();
  const [place] = usePlaceAssessmentMutation();
  const [saving, setSaving] = useState<string | null>(null);
  // One save at a time: each reply then reflects every save before it, so replies can't land out of order
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const sheet = data?.data;

  if (isLoading) return <div className={cn(card, 'p-6 text-sm', muted)}>Loading score sheet…</div>;
  if (error || !sheet) return <Notice tone="error">{errMsg(error, 'Could not load this score sheet')}</Notice>;

  const missing = sheet.rows.filter((r) => !r.complete).length;

  const save = (row: SheetRow, col: ResultColumn, raw: string, absent = false): Promise<boolean> => {
    const run = queue.current.then(() => saveNow(row, col, raw, absent));
    queue.current = run.catch(() => undefined);
    return run;
  };

  const saveNow = async (row: SheetRow, col: ResultColumn, raw: string, absent = false) => {
    const cellKey = `${row.enrollmentId}:${col.key}`;
    const score = raw.trim() === '' ? null : Number(raw);
    if (score != null && (!Number.isFinite(score) || score < 0 || score > col.weight)) {
      toast.error(`${col.name} is out of ${num(col.weight)}`);
      return false;
    }
    const before = row.cells[col.key];
    if (!absent && !before?.absent && (before?.manualScore ?? null) === score) return true;
    setSaving(cellKey);
    try {
      const res = await saveCell({ ...args, enrollmentId: row.enrollmentId, columnKey: col.key, score: absent ? null : score, absent }).unwrap();
      dispatch(
        resultsApi.util.updateQueryData('getScoreSheet', args, (draft) => {
          const d = draft.data;
          const pos = new Map(res.data.rows.map((x) => [x.enrollmentId, x.position]));
          // The reply is frozen, so copy the saved row before touching it
          d.rows = d.rows.map((r) => {
            const next = r.enrollmentId === row.enrollmentId && res.data.row ? { ...res.data.row } : r;
            if (pos.has(next.enrollmentId)) next.position = pos.get(next.enrollmentId) ?? null;
            return next;
          });
          d.stats = res.data.stats;
        }),
      );
      return true;
    } catch (e) {
      toast.error(errMsg(e, 'Could not save that score'));
      return false;
    } finally {
      setSaving(null);
    }
  };

  const doSubmit = async () => {
    try {
      const res = await submit(args).unwrap();
      toast.success(res.data.allSubjectsIn ? 'Submitted. Every subject for this class is now in.' : 'Sheet submitted');
      setConfirmSubmit(false);
    } catch (e) {
      toast.error(errMsg(e, 'Could not submit'));
      throw e;
    }
  };

  const moveDown = (rowIdx: number, colKey: string) => {
    const next = document.querySelector<HTMLInputElement>(`[data-cell="${rowIdx + 1}:${colKey}"]`);
    next?.focus();
    next?.select();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          {onBack && (
            <button onClick={onBack} className={cn('mt-1 rounded-lg p-1 hover:bg-light-bg dark:hover:bg-dark-bg', muted)} aria-label="Back">
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold">{sheet.subject.name}</h2>
              <SheetChip status={sheet.status} />
            </div>
            <p className={cn('text-sm', muted)}>
              {sheet.arm.name} · {sheet.term.name} · {sheet.rows.length} student{sheet.rows.length === 1 ? '' : 's'}
              {sheet.stats?.average != null && ` · class average ${num(sheet.stats.average)}`}
            </p>
          </div>
        </div>
        {sheet.canEdit && (
          <Button onClick={() => setConfirmSubmit(true)} disabled={!sheet.rows.length}>
            <Send className="mr-1.5 h-4 w-4" />
            Submit sheet
          </Button>
        )}
      </div>

      {sheet.status === 'RETURNED' && sheet.returnReason && <Notice tone="warn">Returned for a change: {sheet.returnReason}</Notice>}
      {sheet.lockedReason && <Notice>{sheet.lockedReason}</Notice>}
      {sheet.awaitingReview > 0 && (
        <Notice tone="warn">
          {sheet.awaitingReview} online submission{sheet.awaitingReview === 1 ? '' : 's'} still need{sheet.awaitingReview === 1 ? 's' : ''} your review before
          the sheet can go in.{' '}
          <Link href="/dashboard/teacher/assessments" className="font-medium underline">
            Review submissions
          </Link>
        </Notice>
      )}
      {sheet.fallbackColumns && (
        <Notice>Your school hasn&apos;t set its own score columns, so the default CA and exam split is used.</Notice>
      )}
      {sheet.unplacedAssessments.length > 0 && (
        <div className={cn(card, 'p-3')}>
          <p className="text-sm font-medium">Online assessments not yet counted</p>
          <p className={cn('mb-2 text-xs', muted)}>Choose the column each one counts toward. Its marks then fill that column for every student.</p>
          <div className="space-y-2">
            {sheet.unplacedAssessments.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>
                  {a.title} <span className={muted}>· out of {num(a.maxScore)}</span>
                </span>
                <select
                  defaultValue=""
                  className="rounded-lg border border-light-border bg-transparent px-2 py-1 text-sm dark:border-dark-border"
                  onChange={async (e) => {
                    const v = e.target.value;
                    if (!v) return;
                    try {
                      await place({ schoolId: args.schoolId, assessmentId: a.id, columnKey: v === 'none' ? null : v }).unwrap();
                      toast.success(v === 'none' ? 'Left out of results' : 'Counted toward the sheet');
                    } catch (err) {
                      toast.error(errMsg(err));
                    }
                  }}
                >
                  <option value="">Counts toward…</option>
                  {sheet.columns.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.name} ({num(c.weight)})
                    </option>
                  ))}
                  <option value="none">Doesn&apos;t count</option>
                </select>
              </div>
            ))}
          </div>
        </div>
      )}
      {sheet.unmatched.length > 0 && (
        <Notice>
          {sheet.unmatched.length} older mark{sheet.unmatched.length === 1 ? '' : 's'} don&apos;t match a column (
          {[...new Set(sheet.unmatched.map((u) => u.assessmentName || 'unnamed'))].slice(0, 4).join(', ')}) and are left out of totals.
        </Notice>
      )}

      {sheet.rows.length === 0 ? (
        <div className={cn(card, 'p-6 text-center text-sm', muted)}>No students take this subject in this class.</div>
      ) : (
        <div className={cn(card, 'overflow-x-auto')}>
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className={cn('border-b border-light-border text-left text-xs dark:border-dark-border', muted)}>
                <th className="px-3 py-2 font-medium">Student</th>
                {sheet.columns.map((c) => (
                  <th key={c.key} className="px-2 py-2 text-center font-medium">
                    {c.name}
                    <span className="block font-normal">out of {num(c.weight)}</span>
                  </th>
                ))}
                <th className="px-2 py-2 text-center font-medium">Total</th>
                <th className="px-2 py-2 text-center font-medium">Grade</th>
                {sheet.rows.some((r) => r.position != null) && <th className="px-2 py-2 text-center font-medium">Pos.</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-light-border dark:divide-dark-border">
              {sheet.rows.map((row, i) => (
                <tr key={row.enrollmentId} className={cn(!row.complete && 'bg-amber-50/40 dark:bg-amber-950/10')}>
                  <td className="px-3 py-1.5">
                    <div className="font-medium">{row.name}</div>
                    {row.publicId && <div className={cn('text-xs', muted)}>{row.publicId}</div>}
                  </td>
                  {sheet.columns.map((c) => (
                    <td key={c.key} className="px-2 py-1.5 text-center">
                      <Cell
                        row={row}
                        col={c}
                        rowIdx={i}
                        editable={sheet.canEdit}
                        saving={saving === `${row.enrollmentId}:${c.key}`}
                        onSave={(v, absent) => save(row, c, v, absent)}
                        onEnter={() => moveDown(i, c.key)}
                      />
                    </td>
                  ))}
                  <td
                    className={cn('px-2 py-1.5 text-center tabular-nums', row.complete ? 'font-semibold' : muted)}
                    title={row.complete ? undefined : 'So far. The grade shows once every column has a score.'}
                  >
                    {num(row.total)}
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    {row.grade ? <span className="font-semibold">{row.grade}</span> : <span className={muted}>–</span>}
                  </td>
                  {sheet.rows.some((r) => r.position != null) && (
                    <td className="px-2 py-1.5 text-center tabular-nums">{ordinal(row.position)}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sheet.stats && sheet.rows.length > 0 && (
        <p className={cn('text-xs', muted)}>
          Highest {num(sheet.stats.highest)} · Lowest {num(sheet.stats.lowest)} · {missing ? `${missing} still missing a score` : 'Every student has a score'}
        </p>
      )}

      <ConfirmModal
        isOpen={confirmSubmit}
        onClose={() => setConfirmSubmit(false)}
        onConfirm={doSubmit}
        title="Submit this sheet?"
        message={
          missing
            ? `${missing} student${missing === 1 ? ' is' : 's are'} still missing a score. Enter it or mark them absent first.`
            : 'The form teacher will see these scores. You can only change them again if the sheet is returned to you.'
        }
        confirmText="Submit"
        variant="primary"
        isLoading={submitting}
        confirmDisabled={missing > 0}
      />
    </div>
  );
}

function Cell({
  row,
  col,
  rowIdx,
  editable,
  saving,
  onSave,
  onEnter,
}: {
  row: SheetRow;
  col: ResultColumn;
  rowIdx: number;
  editable: boolean;
  saving: boolean;
  onSave: (value: string, absent?: boolean) => Promise<boolean>;
  onEnter: () => void;
}) {
  const cell = row.cells[col.key];
  const initial = cell?.manualScore != null ? String(Math.round(cell.manualScore * 100) / 100) : '';
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? initial;

  if (cell?.source === 'assessment') {
    return (
      <span className="inline-flex flex-col items-center" title={`From ${cell.assessments.filter(Boolean).join(', ')}`}>
        <span className="tabular-nums">{num(cell.value)}</span>
        <span className={cn('text-[10px]', muted)}>online</span>
      </span>
    );
  }
  if (cell?.awaitingReview.length) {
    return <span className="text-xs text-amber-700 dark:text-amber-300" title={cell.awaitingReview.join(', ')}>To review</span>;
  }
  if (!editable) {
    return <span className="tabular-nums">{cell?.absent ? 'ABS' : num(cell?.value)}</span>;
  }
  if (cell?.absent) {
    return (
      <button
        onClick={() => onSave('', false)}
        className="rounded-md border border-light-border px-2 py-1 text-xs font-medium dark:border-dark-border"
        title="Marked absent. Click to clear."
      >
        ABS
      </button>
    );
  }
  const commit = async () => {
    if (draft == null) return;
    const ok = await onSave(draft);
    if (ok) setDraft(null);
  };
  return (
    <div className="group relative inline-flex items-center">
      <input
        data-cell={`${rowIdx}:${col.key}`}
        inputMode="decimal"
        value={value}
        onChange={(e) => setDraft(e.target.value.replace(/[^\d.]/g, ''))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            // Moving focus blurs this box, and the blur saves it: one save, not two
            e.preventDefault();
            const input = e.currentTarget;
            onEnter();
            if (document.activeElement === input) input.blur();
          }
          if (e.key === 'Escape') setDraft(null);
        }}
        className={cn(
          'w-16 rounded-md border bg-transparent px-2 py-1 text-center tabular-nums outline-none focus:border-blue-500',
          saving ? 'border-blue-300' : 'border-light-border dark:border-dark-border',
        )}
        aria-label={`${col.name} for ${row.name}`}
      />
      <button
        tabIndex={-1}
        onClick={() => onSave('', true)}
        className={cn('ml-1 hidden rounded px-1 text-[10px] hover:bg-light-bg group-hover:inline dark:hover:bg-dark-bg', muted)}
        title="Mark absent"
      >
        ABS
      </button>
    </div>
  );
}
