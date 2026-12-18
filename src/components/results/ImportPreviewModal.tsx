'use client';

import { AlertTriangle, ArrowRight } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type { ImportPreview } from '@/lib/store/api/resultsApi';
import { muted } from './kit';

/** What a paste or an uploaded file will change, checked by the teacher before anything is saved. */
export function ImportPreviewModal({
  preview,
  source,
  saving,
  onClose,
  onSave,
}: {
  preview: ImportPreview;
  source: string;
  saving: boolean;
  onClose: () => void;
  onSave: () => void;
}) {
  const { changes, problems } = preview;
  const students = new Set(changes.map((c) => c.enrollmentId)).size;
  const replacing = changes.filter((c) => c.before !== '').length;

  return (
    <Modal
      isOpen
      onClose={saving ? () => undefined : onClose}
      title="Check before saving"
      size="lg"
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={onSave} disabled={!changes.length || saving} isLoading={saving}>
            Save {changes.length} score{changes.length === 1 ? '' : 's'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="text-sm">
          {changes.length ? (
            <>
              {source} fills <span className="font-semibold">{changes.length}</span> score{changes.length === 1 ? '' : 's'} for{' '}
              <span className="font-semibold">{students}</span> student{students === 1 ? '' : 's'}
              {replacing > 0 && (
                <>
                  , and replaces <span className="font-semibold">{replacing}</span> already saved
                </>
              )}
              .
            </>
          ) : (
            `${source} has nothing that can be saved yet.`
          )}
        </p>

        {problems.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            <p className="mb-1 flex items-center gap-1.5 font-medium">
              <AlertTriangle className="h-4 w-4" />
              {problems.length} line{problems.length === 1 ? '' : 's'} skipped
            </p>
            <ul className="max-h-28 space-y-0.5 overflow-y-auto text-xs">
              {problems.map((p, i) => (
                <li key={i}>{p.message}</li>
              ))}
            </ul>
          </div>
        )}

        {changes.length > 0 && (
          <div className="max-h-[45vh] overflow-y-auto rounded-lg border border-light-border dark:border-dark-border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-white dark:bg-dark-card">
                <tr className={cn('border-b border-light-border text-left text-xs dark:border-dark-border', muted)}>
                  <th className="px-3 py-2 font-medium">Student</th>
                  <th className="px-3 py-2 font-medium">Column</th>
                  <th className="px-3 py-2 text-right font-medium">Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border dark:divide-dark-border">
                {changes.map((c) => (
                  <tr key={`${c.enrollmentId}:${c.columnKey}`}>
                    <td className="px-3 py-1.5">{c.name}</td>
                    <td className={cn('px-3 py-1.5', muted)}>{c.column}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">
                      {c.before ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span className={cn('line-through', muted)}>{c.before}</span>
                          <ArrowRight className={cn('h-3 w-3', muted)} />
                          <span className="font-semibold text-amber-700 dark:text-amber-300">{c.after}</span>
                        </span>
                      ) : (
                        <span className="font-semibold">{c.after}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {preview.studentsNotInFile > 0 && changes.length > 0 && (
          <p className={cn('text-xs', muted)}>
            {preview.studentsNotInFile} student{preview.studentsNotInFile === 1 ? ' isn’t' : 's aren’t'} in it; their scores stay as they are.
          </p>
        )}
      </div>
    </Modal>
  );
}
