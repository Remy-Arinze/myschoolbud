'use client';

import { useState } from 'react';
import { AlertCircle, CheckCircle2, Upload, X, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

const muted = 'text-light-text-muted dark:text-dark-text-muted';

/** One checked row, whatever is being imported */
export interface CheckedRow {
  row: number;
  name: string;
  /** Where they'll go or what they'll be, e.g. "JSS 1 A" or "Teacher · Mathematics" */
  detail: string | null;
  ok: boolean;
  problems: string[];
  notes: string[];
}

export function FilePicker({ id, busy, fileName, onPick }: { id: string; busy: boolean; fileName?: string; onPick: (f: File) => void }) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-light-border p-8 text-center hover:bg-light-bg dark:border-dark-border dark:hover:bg-dark-surface"
    >
      <input
        type="file"
        accept=".csv,.xlsx"
        className="hidden"
        id={id}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) onPick(f);
        }}
      />
      <Upload className={cn('h-9 w-9', muted)} />
      <span className="text-sm font-medium">{busy ? 'Checking every row…' : 'Choose a CSV or Excel file'}</span>
      {fileName && !busy && (
        <span className={cn('flex items-center gap-1 text-xs', muted)}>
          {fileName}
          <X className="h-3 w-3" />
        </span>
      )}
    </label>
  );
}

/** Every row checked: what will be added, and what needs fixing first. Nothing is written yet. */
export function PreviewStep({
  fileName,
  rows,
  roomNote,
  noun,
  importing,
  onReset,
  onImport,
}: {
  fileName: string;
  rows: CheckedRow[];
  roomNote?: string | null;
  noun: [string, string];
  importing: boolean;
  onReset: () => void;
  onImport: () => void;
}) {
  const [showReady, setShowReady] = useState(false);
  const problems = rows.filter((r) => !r.ok);
  const ready = rows.filter((r) => r.ok);
  const word = (n: number) => (n === 1 ? noun[0] : noun[1]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-light-bg p-4 dark:bg-dark-surface">
        <div>
          <div className="font-medium">{fileName}</div>
          <div className={cn('text-sm', muted)}>
            {rows.length} {rows.length === 1 ? 'row' : 'rows'} checked. Nothing has been added yet.
          </div>
        </div>
        <div className="flex items-center gap-5 text-sm">
          <span className="flex items-center gap-1.5 text-green-700 dark:text-green-400">
            <CheckCircle2 className="h-4 w-4" />
            <strong className="tabular-nums">{ready.length}</strong> ready
          </span>
          {problems.length > 0 && (
            <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
              <AlertCircle className="h-4 w-4" />
              <strong className="tabular-nums">{problems.length}</strong> need fixing
            </span>
          )}
        </div>
      </div>

      {roomNote && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          {roomNote}
        </p>
      )}

      {problems.length > 0 && (
        <div>
          <h4 className="mb-2 text-sm font-semibold">Fix these in your file, then check it again</h4>
          <RowList rows={problems.map((r) => ({ row: r.row, title: r.name, text: r.problems.join('. ') }))} />
        </div>
      )}

      {ready.length > 0 && (
        <div>
          <button type="button" className="text-sm font-medium text-[var(--agora-blue)] hover:underline" onClick={() => setShowReady((v) => !v)}>
            {showReady ? 'Hide' : 'Show'} the {ready.length} {word(ready.length)} ready to add
          </button>
          {showReady && (
            <ul className="mt-2 max-h-56 divide-y divide-light-border overflow-y-auto rounded-xl border border-light-border text-sm dark:divide-dark-border dark:border-dark-border">
              {ready.map((r) => (
                <li key={r.row} className="px-4 py-2">
                  <div className="flex items-center justify-between gap-3">
                    <span>
                      <span className={cn('mr-2 tabular-nums', muted)}>Row {r.row}</span>
                      {r.name}
                    </span>
                    <span className={muted}>{r.detail}</span>
                  </div>
                  {r.notes.length > 0 && <div className="mt-0.5 text-xs text-amber-700 dark:text-amber-300">{r.notes.join('. ')}</div>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onReset}>
          Choose another file
        </Button>
        <Button onClick={onImport} disabled={!ready.length || importing} isLoading={importing}>
          {!ready.length
            ? 'Nothing ready to add'
            : `${problems.length ? `Add the ${ready.length} ready` : `Add ${ready.length}`} ${word(ready.length)}`}
        </Button>
      </div>
    </div>
  );
}

export function ResultStep({
  added,
  errors,
  noun,
  footnote,
  onAgain,
  onDone,
}: {
  added: number;
  errors: Array<{ row: number; error: string }>;
  noun: [string, string];
  footnote?: string;
  onAgain: () => void;
  onDone: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-6 rounded-xl bg-light-bg p-4 dark:bg-dark-surface">
        <div className="flex items-center gap-2 text-green-700 dark:text-green-400">
          <CheckCircle2 className="h-5 w-5" />
          <span className="text-lg font-semibold tabular-nums">{added}</span> {added === 1 ? noun[0] : noun[1]} added
        </div>
        {errors.length > 0 && (
          <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
            <XCircle className="h-5 w-5" />
            <span className="text-lg font-semibold tabular-nums">{errors.length}</span> not added
          </div>
        )}
      </div>
      {errors.length > 0 && <RowList rows={errors.map((e) => ({ row: e.row, text: e.error }))} />}
      {footnote && <p className={cn('text-sm', muted)}>{footnote}</p>}
      <div className="flex justify-end gap-2">
        {errors.length > 0 && (
          <Button variant="outline" onClick={onAgain}>
            Import the fixed rows
          </Button>
        )}
        <Button onClick={onDone}>Done</Button>
      </div>
    </div>
  );
}

export function RowList({ rows }: { rows: Array<{ row: number; title?: string; text: string }> }) {
  return (
    <ul className="max-h-64 divide-y divide-rose-100 overflow-y-auto rounded-xl border border-rose-200 text-sm dark:divide-rose-900 dark:border-rose-900">
      {rows.map((r) => (
        <li key={r.row} className="px-4 py-2">
          <span className="mr-2 font-medium tabular-nums">Row {r.row}</span>
          {r.title && <span className="mr-2">{r.title}</span>}
          <span className="text-rose-700 dark:text-rose-300">{r.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** The columns a file needs, with a template download */
export function ColumnGuide({ columns, extra, onTemplate }: { columns: Array<[string, string, boolean]>; extra?: React.ReactNode; onTemplate: () => void }) {
  return (
    <div className="rounded-xl border border-light-border dark:border-dark-border">
      <div className="flex items-center justify-between gap-3 border-b border-light-border px-4 py-2.5 dark:border-dark-border">
        <span className="text-sm font-semibold">Columns</span>
        <Button variant="outline" size="sm" onClick={onTemplate}>
          Template
        </Button>
      </div>
      <table className="w-full text-sm">
        <tbody className="divide-y divide-light-border dark:divide-dark-border">
          {columns.map(([key, hint, required]) => (
            <tr key={key}>
              <td className="px-4 py-1.5 font-mono text-xs">{key}</td>
              <td className={cn('px-2 py-1.5', muted)}>{hint}</td>
              <td className="px-4 py-1.5 text-right text-xs">{required ? <span className="text-rose-600">Required</span> : <span className={muted}>Optional</span>}</td>
            </tr>
          ))}
          {extra}
        </tbody>
      </table>
    </div>
  );
}

export function downloadCsv(name: string, csv: string) {
  const url = window.URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}
