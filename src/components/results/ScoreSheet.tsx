'use client';

import { PersonHover } from '@/components/people/PersonHover';
import { useRef, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, Check, ClipboardPaste, Download, FileSpreadsheet, Loader2, Send, Upload } from 'lucide-react';
import { useDispatch } from 'react-redux';
import type { AppDispatch } from '@/lib/store/store';
import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/ui/Modal';
import { cn } from '@/lib/utils';
import {
  resultsApi,
  saveFile,
  useGetScoreSheetQuery,
  useLazyDownloadSheetTemplateQuery,
  usePlaceAssessmentMutation,
  useReadSheetTemplateMutation,
  useSaveScoreCellsMutation,
  useSubmitScoreSheetMutation,
  type CellItem,
  type ImportPreview,
  type ResultColumn,
  type SheetRow,
} from '@/lib/store/api/resultsApi';
import { SheetChip, Notice, errMsg, num, stat, ordinal, card, muted } from './kit';
import { previewPaste } from './paste';
import { Figure, FigureStrip, PageHeader } from '@/components/dashboard/PageKit';
import { ImportPreviewModal } from './ImportPreviewModal';

type Args = { schoolId: string; termId: string; armId: string; subjectId: string };
const keyOf = (i: { enrollmentId: string; columnKey: string }) => `${i.enrollmentId}:${i.columnKey}`;

/**
 * One subject's scores for one class. Three ways in: type (saves as you go), paste a column
 * from Excel/Sheets/WhatsApp, or fill the Excel template offline and upload it.
 */
export function ScoreSheet({
  onBack,
  nextSheet,
  embedded = false,
  ...args
}: Args & {
  onBack?: () => void;
  nextSheet?: { label: string; open: () => void } | null;
  /** Inside a class page's tab: a smaller header, since the page has its own */
  embedded?: boolean;
}) {
  const dispatch = useDispatch<AppDispatch>();
  const { data, isLoading, error, refetch } = useGetScoreSheetQuery(args);
  const [saveCells] = useSaveScoreCellsMutation();
  const [submit, { isLoading: submitting }] = useSubmitScoreSheetMutation();
  const [place] = usePlaceAssessmentMutation();
  const [downloadTemplate, { isFetching: downloading }] = useLazyDownloadSheetTemplateQuery();
  const [readTemplate, { isLoading: reading }] = useReadSheetTemplateMutation();
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [preview, setPreview] = useState<{ from: 'paste' | 'file'; data: ImportPreview } | null>(null);
  const [savingPreview, setSavingPreview] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Saves are gathered while one is in flight and sent together: typing never waits on the server
  const queued = useRef(new Map<string, CellItem>());
  const waiters = useRef<((failed: Map<string, string>) => void)[]>([]);
  const running = useRef(false);

  const sheet = data?.data;

  const flush = async () => {
    if (running.current) return;
    running.current = true;
    while (queued.current.size) {
      const items = [...queued.current.values()];
      queued.current.clear();
      const ws = waiters.current;
      waiters.current = [];
      setPendingCount(items.length);
      const failed = new Map<string, string>();
      try {
        const res = await saveCells({ ...args, items }).unwrap();
        dispatch(
          resultsApi.util.updateQueryData('getScoreSheet', args, (draft) => {
            draft.data = res.data.sheet;
          }),
        );
        for (const e of res.data.errors) failed.set(keyOf(e), `${e.name}: ${e.message}`);
        setLastSaved(new Date());
      } catch (e) {
        const msg = errMsg(e, 'Could not save');
        for (const i of items) failed.set(keyOf(i), msg);
      }
      ws.forEach((w) => w(failed));
    }
    // Anyone still waiting (e.g. submit waiting for the last save) is now up to date
    const rest = waiters.current;
    waiters.current = [];
    rest.forEach((w) => w(new Map()));
    setPendingCount(0);
    running.current = false;
  };

  const enqueue = (items: CellItem[]) =>
    new Promise<Map<string, string>>((resolve) => {
      for (const i of items) queued.current.set(keyOf(i), i);
      waiters.current.push(resolve);
      void flush();
    });

  if (isLoading) return <div className={cn(card, 'p-6 text-sm', muted)}>Loading score sheet…</div>;
  if (error || !sheet) return <Notice tone="error">{errMsg(error, 'Could not load this score sheet')}</Notice>;

  const missing = sheet.rows.filter((r) => !r.complete).length;
  const done = sheet.rows.length - missing;
  const showPos = sheet.rows.some((r) => r.position != null);
  const label = `${sheet.arm.name} ${sheet.subject.name}`;

  const saveOne = async (row: SheetRow, col: ResultColumn, raw: string, absent = false): Promise<boolean> => {
    const score = raw.trim() === '' ? null : Number(raw);
    if (score != null && (!Number.isFinite(score) || score < 0 || score > col.weight)) {
      toast.error(`${col.name} is out of ${num(col.weight)}`);
      return false;
    }
    const before = row.cells[col.key];
    if (!absent && !before?.absent && (before?.manualScore ?? null) === score) return true;
    const item = { enrollmentId: row.enrollmentId, columnKey: col.key, score: absent ? null : score, absent };
    const failed = await enqueue([item]);
    const msg = failed.get(keyOf(item));
    if (msg) toast.error(msg);
    return !msg;
  };

  const savePreview = async () => {
    if (!preview) return;
    setSavingPreview(true);
    const items = preview.data.changes.map((c) => ({ enrollmentId: c.enrollmentId, columnKey: c.columnKey, score: c.score, absent: c.absent }));
    const failed = await enqueue(items);
    setSavingPreview(false);
    const ok = items.length - failed.size;
    if (ok) toast.success(`${ok} score${ok === 1 ? '' : 's'} saved`);
    if (failed.size) toast.error([...failed.values()].slice(0, 3).join('\n') + (failed.size > 3 ? `\n…and ${failed.size - 3} more` : ''));
    setPreview(null);
  };

  const onPaste = (text: string, rowIdx: number, colKey: string) => {
    const p = previewPaste(sheet, text, rowIdx, colKey);
    if (!p.changes.length && !p.problems.length) {
      toast('Nothing new in what you pasted');
      return;
    }
    setPreview({ from: 'paste', data: p });
  };

  const getTemplate = async () => {
    try {
      const url = await downloadTemplate(args).unwrap();
      saveFile(url, `${label} ${sheet.term.name}.xlsx`.replace(/[^\w.-]+/g, '-'));
    } catch (e) {
      toast.error(errMsg(e, 'Could not download the template'));
    }
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const res = await readTemplate({ ...args, file }).unwrap();
      if (!res.data.changes.length && !res.data.problems.length) toast('Nothing new in that file: every score already matches the sheet');
      else setPreview({ from: 'file', data: res.data });
    } catch (e) {
      toast.error(errMsg(e, 'Could not read that file'));
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const doSubmit = async () => {
    if (pendingCount) {
      toast('Saving your last scores first…');
      await enqueue([]);
    }
    try {
      const res = await submit(args).unwrap();
      // Show the new state at once: a refetch that races the last save can otherwise leave "Not submitted" up
      dispatch(
        resultsApi.util.updateQueryData('getScoreSheet', args, (draft) => {
          if (draft.data) {
            draft.data.status = res.data.status;
            draft.data.canEdit = false;
          }
        }),
      );
      void refetch();
      toast.success(res.data.allSubjectsIn ? 'Submitted. Every subject for this class is now in.' : 'Sheet submitted');
      setConfirmSubmit(false);
    } catch (e) {
      toast.error(errMsg(e, 'Could not submit'));
      throw e;
    }
  };

  const move = (rowIdx: number, colKey: string) => {
    const next = document.querySelector<HTMLInputElement>(`[data-cell="${rowIdx}:${colKey}"]`);
    next?.focus();
    next?.select();
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      {(() => {
        const actions = sheet.canEdit ? (
          <>
            <SaveState pending={pendingCount} lastSaved={lastSaved} />
            <Button onClick={() => setConfirmSubmit(true)} disabled={!sheet.rows.length}>
              <Send className="mr-1.5 h-4 w-4" />
              Submit sheet
            </Button>
          </>
        ) : undefined;
        const meta = (
          <>
            <span>{sheet.arm.name}</span>
            <span aria-hidden>·</span>
            <span>{sheet.term.name}</span>
          </>
        );
        return embedded ? (
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="mb-2 inline-flex items-center gap-1.5 text-[var(--light-text-secondary)] hover:text-[var(--light-text-primary)] dark:text-dark-text-secondary"
                  style={{ fontSize: 'var(--text-small)' }}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  All subjects
                </button>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
                  {sheet.subject.name}
                </h2>
                <SheetChip status={sheet.status} />
              </div>
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
        ) : (
          <PageHeader
            back={onBack ? { onClick: onBack, label: 'All my sheets' } : undefined}
            title={sheet.subject.name}
            badge={<SheetChip status={sheet.status} />}
            meta={meta}
            actions={actions}
          />
        );
      })()}

      {sheet.rows.length > 0 && (
        <FigureStrip cols={4}>
          <Figure
            label="Complete"
            value={`${done}/${sheet.rows.length}`}
            progress={done / sheet.rows.length}
            note={missing ? `${missing} still missing a score` : 'every student has a score'}
          />
          <Figure label="Class average" value={stat(sheet.stats?.average)} note="out of 100" />
          <Figure label="Highest" value={stat(sheet.stats?.highest)} note="best total" />
          <Figure label="Lowest" value={stat(sheet.stats?.lowest)} note="lowest total" />
        </FigureStrip>
      )}

      {sheet.status === 'SUBMITTED' && nextSheet && (
        <div className={cn(card, 'flex flex-wrap items-center justify-between gap-2 border-green-200 bg-green-50 px-4 py-3 dark:border-green-900 dark:bg-green-950/30')}>
          <span className="flex items-center gap-2 text-sm text-green-900 dark:text-green-200">
            <Check className="h-4 w-4" />
            This sheet is in.
          </span>
          <Button size="sm" onClick={nextSheet.open}>
            Next: {nextSheet.label}
            <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
          </Button>
        </div>
      )}
      {sheet.status === 'RETURNED' && sheet.returnReason && <Notice tone="warn">Returned for a change: {sheet.returnReason}</Notice>}
      {sheet.lockedReason && sheet.status !== 'SUBMITTED' && <Notice>{sheet.lockedReason}</Notice>}
      {sheet.lockedReason && sheet.status === 'SUBMITTED' && !nextSheet && <Notice>{sheet.lockedReason}</Notice>}
      {sheet.awaitingReview > 0 && (
        <Notice tone="warn">
          {sheet.awaitingReview} online submission{sheet.awaitingReview === 1 ? '' : 's'} still need{sheet.awaitingReview === 1 ? 's' : ''} your review before
          the sheet can go in.{' '}
          <Link href="/dashboard/teacher/assessments" className="font-medium underline">
            Review submissions
          </Link>
        </Notice>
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
                      // "none" is kept, so the assessment stops asking once it's been left out
                      await place({ schoolId: args.schoolId, assessmentId: a.id, columnKey: v }).unwrap();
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

      {/* Ways in */}
      {sheet.canEdit && sheet.rows.length > 0 && (
        <div className={cn(card, 'flex flex-wrap items-center justify-between gap-3 px-4 py-3')}>
          <div className="flex min-w-0 items-start gap-2.5">
            <ClipboardPaste className={cn('mt-0.5 h-4 w-4 shrink-0', muted)} />
            <p className="text-sm">
              <span className="font-medium">Have the scores elsewhere?</span>{' '}
              <span className={muted}>
                Copy a column from Excel, Google Sheets or a WhatsApp list and paste it into the first box. Names are matched for you.
              </span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button size="sm" variant="outline" onClick={getTemplate} disabled={downloading}>
              {downloading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-1.5 h-3.5 w-3.5" />}
              Excel template
            </Button>
            <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()} disabled={reading}>
              {reading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Upload className="mr-1.5 h-3.5 w-3.5" />}
              Upload filled
            </Button>
            <input ref={fileRef} type="file" accept=".xlsx,.csv" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
          </div>
        </div>
      )}

      {sheet.rows.length === 0 ? (
        <div className={cn(card, 'p-6 text-center text-sm', muted)}>No students take this subject in this class.</div>
      ) : (
        <div className={cn(card, 'max-h-[70vh] overflow-auto')}>
          <table className="w-full min-w-[640px] text-sm">
            <thead className="sticky top-0 z-10 bg-white dark:bg-dark-card">
              <tr className={cn('border-b border-light-border text-left text-xs dark:border-dark-border', muted)}>
                <th className="w-10 px-3 py-2 text-right font-medium">#</th>
                <th className="px-3 py-2 font-medium">Student</th>
                {sheet.columns.map((c) => (
                  <th key={c.key} className="px-2 py-2 text-center font-medium">
                    {c.name}
                    <span className="block font-normal">out of {num(c.weight)}</span>
                  </th>
                ))}
                <th className="px-2 py-2 text-center font-medium">Total</th>
                <th className="px-2 py-2 text-center font-medium">Grade</th>
                {showPos && <th className="px-2 py-2 text-center font-medium">Pos.</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-light-border dark:divide-dark-border">
              {sheet.rows.map((row, i) => (
                <tr key={row.enrollmentId} className="hover:bg-light-bg/60 dark:hover:bg-dark-bg/40">
                  <td className={cn('px-3 py-1.5 text-right text-xs tabular-nums', muted)}>{i + 1}</td>
                  <td className="px-3 py-1.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn('h-1.5 w-1.5 shrink-0 rounded-full', row.complete ? 'bg-green-500' : 'bg-amber-400')}
                        title={row.complete ? 'Complete' : 'Missing a score'}
                      />
                      <div className="min-w-0">
                        <PersonHover kind="student" id={row.studentId}>
                          <div className="truncate font-medium">{row.name}</div>
                        </PersonHover>
                        {row.publicId && <div className={cn('text-xs', muted)}>{row.publicId}</div>}
                      </div>
                    </div>
                  </td>
                  {sheet.columns.map((c) => (
                    <td key={c.key} className="px-2 py-1.5 text-center">
                      <Cell
                        row={row}
                        col={c}
                        rowIdx={i}
                        editable={sheet.canEdit}
                        onSave={(v, absent) => saveOne(row, c, v, absent)}
                        onMove={(dir) => move(i + dir, c.key)}
                        onPaste={(text) => onPaste(text, i, c.key)}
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
                  {showPos && <td className="px-2 py-1.5 text-center tabular-nums">{ordinal(row.position)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sheet.rows.length > 0 && (
        <div className={cn('flex flex-wrap items-center justify-between gap-2 text-xs', muted)}>
          <span>Green dot: complete · amber dot: missing a score</span>
          {sheet.canEdit && (
            <span className="hidden sm:inline">
              <FileSpreadsheet className="mr-1 inline h-3.5 w-3.5" />
              Enter or ↓ moves down · ↑ moves up · type ABS or hover a box to mark absent
            </span>
          )}
        </div>
      )}

      {preview && (
        <ImportPreviewModal
          preview={preview.data}
          source={preview.from === 'paste' ? 'What you pasted' : 'Your file'}
          saving={savingPreview}
          onClose={() => setPreview(null)}
          onSave={savePreview}
        />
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

function SaveState({ pending, lastSaved }: { pending: number; lastSaved: Date | null }) {
  if (pending)
    return (
      <span className={cn('flex items-center gap-1.5 text-xs', muted)}>
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Saving {pending > 1 ? `${pending} scores` : ''}…
      </span>
    );
  if (lastSaved)
    return (
      <span className="flex items-center gap-1.5 text-xs text-green-700 dark:text-green-400">
        <Check className="h-3.5 w-3.5" />
        All changes saved
      </span>
    );
  return null;
}

function Cell({
  row,
  col,
  rowIdx,
  editable,
  onSave,
  onMove,
  onPaste,
}: {
  row: SheetRow;
  col: ResultColumn;
  rowIdx: number;
  editable: boolean;
  onSave: (value: string, absent?: boolean) => Promise<boolean>;
  onMove: (dir: 1 | -1) => void;
  onPaste: (text: string) => void;
}) {
  const cell = row.cells[col.key];
  const initial = cell?.manualScore != null ? String(Math.round(cell.manualScore * 100) / 100) : '';
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A score the sheet refused (too high, or the save failed): keep it visible but clearly not saved
  const [refused, setRefused] = useState(false);
  const value = draft ?? initial;
  const over = draft != null && draft.trim() !== '' && Number(draft) > col.weight;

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
  if (cell?.absent && draft == null) {
    return (
      <button
        data-cell={`${rowIdx}:${col.key}`}
        onClick={() => onSave('', false)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'Enter') onMove(1);
          if (e.key === 'ArrowUp') onMove(-1);
          if (e.key === 'Backspace' || e.key === 'Delete') onSave('', false);
        }}
        className="w-16 rounded-md border border-light-border px-2 py-1 text-xs font-medium dark:border-dark-border"
        title="Marked absent. Click to clear."
      >
        ABS
      </button>
    );
  }
  const commit = async () => {
    if (draft == null) return;
    const isAbs = /^abs(ent)?$/i.test(draft.trim());
    setBusy(true);
    const ok = await onSave(isAbs ? '' : draft, isAbs);
    setBusy(false);
    if (ok) setDraft(null);
    setRefused(!ok);
  };
  return (
    <div className="group relative inline-flex items-center">
      <input
        data-cell={`${rowIdx}:${col.key}`}
        inputMode="decimal"
        value={value}
        onChange={(e) => {
          setDraft(e.target.value.replace(/[^\d.absentABSENT]/g, ''));
          setRefused(false);
        }}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={commit}
        onPaste={(e) => {
          const text = e.clipboardData.getData('text');
          // More than one value: preview it across the sheet instead of stuffing one box
          if (/[\n\t]/.test(text.trim()) || /[a-z]{2,}.*\d|\d[\s,]+\d/i.test(text.trim())) {
            e.preventDefault();
            onPaste(text);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            // Moving focus blurs this box, and the blur saves it: one save, not two
            e.preventDefault();
            onMove(e.key === 'ArrowUp' ? -1 : 1);
          }
          if (e.key === 'Escape') {
            setDraft(null);
            setRefused(false);
          }
        }}
        className={cn(
          'w-16 rounded-md border bg-transparent px-2 py-1 text-center tabular-nums outline-none transition-colors focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20',
          refused || over
            ? 'border-rose-500 bg-rose-50 text-rose-700 focus:border-rose-500 dark:bg-rose-500/10 dark:text-rose-300'
            : busy
              ? 'border-blue-300'
              : 'border-light-border dark:border-dark-border',
        )}
        aria-invalid={refused || over}
        title={over ? `${col.name} is out of ${num(col.weight)}` : refused ? 'Not saved. Fix it, or press Esc to undo.' : undefined}
        aria-label={`${col.name} for ${row.name}`}
      />
      <button
        tabIndex={-1}
        onClick={() => onSave('', true)}
        className={cn('absolute left-full ml-1 hidden rounded px-1 text-[10px] hover:bg-light-bg group-hover:inline dark:hover:bg-dark-bg', muted)}
        title="Mark absent"
      >
        ABS
      </button>
    </div>
  );
}
