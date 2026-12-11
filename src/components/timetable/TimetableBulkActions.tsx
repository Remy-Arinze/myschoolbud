'use client';

/**
 * Actions that work on every class at once, so a school never has to build its
 * timetables one class at a time:
 * - CopyFromTermCard: an optional offer to start a term from an earlier term's timetables.
 * - FillAllModal: Lois fills every class, keeping teachers out of two classes at once.
 */

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export function CopyFromTermCard({
  fromLabel,
  toLabel,
  classCount,
  isCopying,
  onCopy,
  onDismiss,
}: {
  fromLabel: string;
  toLabel: string;
  classCount: number;
  isCopying: boolean;
  onCopy: () => void;
  onDismiss: () => void;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-light-border bg-white px-4 py-3 dark:border-dark-border dark:bg-dark-surface">
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium text-light-text-primary dark:text-dark-text-primary">
          Start {toLabel} from {fromLabel}?
        </p>
        <p className="text-[13px] text-light-text-secondary dark:text-dark-text-secondary">
          Copy the {classCount} timetable{classCount === 1 ? '' : 's'} from {fromLabel}. Classes that already have one here keep it, and you can change anything after.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" onClick={onCopy} disabled={isCopying}>
          {isCopying ? 'Copying…' : 'Copy timetables'}
        </Button>
        <button
          type="button"
          aria-label="Not now"
          title="Not now"
          onClick={onDismiss}
          className="rounded-lg p-1.5 text-light-text-muted hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export type FillAllMode = 'FILL_EMPTY' | 'REPLACE';

export function FillAllModal({
  isOpen,
  onClose,
  termLabel,
  classCount,
  startedCount,
  isFilling,
  onConfirm,
}: {
  isOpen: boolean;
  onClose: () => void;
  termLabel: string;
  classCount: number;
  /** Classes that already have lessons placed. */
  startedCount: number;
  isFilling: boolean;
  onConfirm: (mode: FillAllMode) => void;
}) {
  const [mode, setMode] = useState<FillAllMode>('FILL_EMPTY');
  useEffect(() => {
    if (isOpen) setMode('FILL_EMPTY');
  }, [isOpen]);

  const options: Array<{ key: FillAllMode; title: string; body: string }> = [
    {
      key: 'FILL_EMPTY',
      title: 'Fill the empty lessons',
      body:
        startedCount > 0
          ? `Lessons you've already placed stay where they are. Classes without a timetable get one.`
          : 'Every class gets a full week.',
    },
    {
      key: 'REPLACE',
      title: 'Start every class over',
      body: 'Clears what is there now and builds each week again from scratch.',
    },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="sm"
      title={
        <div>
          <div>Fill every class</div>
          <div className="mt-0.5 text-[13px] font-normal text-light-text-muted dark:text-dark-text-muted">
            {classCount} classes · {termLabel}
          </div>
        </div>
      }
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={isFilling}>
            Cancel
          </Button>
          <Button variant={mode === 'REPLACE' ? 'danger' : 'primary'} onClick={() => onConfirm(mode)} disabled={isFilling}>
            {isFilling ? 'Filling…' : mode === 'REPLACE' ? `Start ${classCount} classes over` : `Fill ${classCount} classes`}
          </Button>
        </div>
      }
    >
      <p className="mb-3 text-[13px] text-light-text-secondary dark:text-dark-text-secondary">
        Lois follows your weekly plan and Who teaches, and never puts a teacher in two classes at once.
      </p>
      <div className="space-y-1.5" role="radiogroup" aria-label="How to fill">
        {options
          .filter((o) => o.key === 'FILL_EMPTY' || startedCount > 0)
          .map((o) => (
            <button
              key={o.key}
              type="button"
              role="radio"
              aria-checked={mode === o.key}
              onClick={() => setMode(o.key)}
              className={cn(
                'flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors',
                mode === o.key
                  ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-900/20'
                  : 'border-light-border hover:bg-black/[0.02] dark:border-dark-border dark:hover:bg-white/[0.03]',
              )}
            >
              <span
                className={cn(
                  'mt-0.5 h-4 w-4 flex-shrink-0 rounded-full border',
                  mode === o.key ? 'border-[5px] border-blue-500' : 'border-light-border dark:border-dark-border',
                )}
              />
              <span>
                <span className="block text-[14px] font-medium text-light-text-primary dark:text-dark-text-primary">{o.title}</span>
                <span className="block text-[12px] text-light-text-muted dark:text-dark-text-muted">{o.body}</span>
              </span>
            </button>
          ))}
      </div>
    </Modal>
  );
}
