'use client';

/**
 * TeacherSelectionPopup.tsx
 *
 * Choose who teaches one lesson when more than one teacher can take the subject.
 * Shows each teacher's load against their own limit (from Subjects ▸ Who teaches),
 * marks anyone already teaching another class at that time, and suggests the
 * least-loaded teacher who is free.
 */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import type { TeacherWithWorkload } from '@/lib/store/api/schoolAdminApi';
import { cn } from '@/lib/utils';

export interface TeacherSelectionPopupProps {
  subject: { id: string; name: string; code?: string };
  slot: { dayOfWeek: string; startTime: string; endTime: string };
  teachers: TeacherWithWorkload[];
  /** teacherId → the class they already teach at this time. */
  busy?: Record<string, string>;
  /** teacherId → most lessons a week they should carry. */
  caps?: Record<string, number>;
  /** When changing an existing lesson: who teaches it now. */
  currentTeacherId?: string | null;
  onSelect: (teacherId: string, applyToAllSubjectPeriods: boolean) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

const DAY: Record<string, string> = {
  MONDAY: 'Monday', TUESDAY: 'Tuesday', WEDNESDAY: 'Wednesday', THURSDAY: 'Thursday',
  FRIDAY: 'Friday', SATURDAY: 'Saturday', SUNDAY: 'Sunday',
};

function loadNote(count: number, cap: number | undefined) {
  if (!cap) return { text: `${count} lessons a week`, tone: 'muted' as const };
  if (count >= cap) return { text: `${count} of ${cap} lessons · full`, tone: 'red' as const };
  if (count >= cap * 0.85) return { text: `${count} of ${cap} lessons · nearly full`, tone: 'amber' as const };
  return { text: `${count} of ${cap} lessons`, tone: 'muted' as const };
}

export function TeacherSelectionPopup({
  subject,
  slot,
  teachers,
  busy = {},
  caps = {},
  currentTeacherId = null,
  onSelect,
  onCancel,
  isLoading = false,
}: TeacherSelectionPopupProps) {
  // Free teachers first, then least loaded
  const sorted = useMemo(
    () =>
      [...teachers].sort((a, b) => {
        const ba = busy[a.id] ? 1 : 0;
        const bb = busy[b.id] ? 1 : 0;
        return ba - bb || (a.periodCount || 0) - (b.periodCount || 0);
      }),
    [teachers, busy],
  );
  const suggested = sorted.find((t) => !busy[t.id]);
  const [selectedId, setSelectedId] = useState<string | null>(currentTeacherId ?? suggested?.id ?? null);
  const [applyToAll, setApplyToAll] = useState(false);
  const allBusy = !suggested;

  return (
    <Modal
      isOpen
      onClose={onCancel}
      size="sm"
      elevated
      title={
        <div>
          <div>Who teaches this lesson?</div>
          <div className="mt-0.5 text-[13px] font-normal text-light-text-muted dark:text-dark-text-muted">
            {subject.name} · {DAY[slot.dayOfWeek] ?? slot.dayOfWeek} {slot.startTime}–{slot.endTime}
          </div>
        </div>
      }
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!selectedId || isLoading}
            onClick={() => {
              if (!selectedId) return;
              // Keeping the same teacher for just this lesson changes nothing
              if (selectedId === currentTeacherId && !applyToAll) onCancel();
              else onSelect(selectedId, applyToAll);
            }}
          >
            {isLoading ? 'Saving…' : currentTeacherId && selectedId === currentTeacherId && !applyToAll ? 'Keep' : 'Use this teacher'}
          </Button>
        </div>
      }
    >
      <div className="space-y-1.5">
        {sorted.map((t) => {
          const elsewhere = busy[t.id];
          const isSelected = selectedId === t.id;
          const note = loadNote(t.periodCount || 0, caps[t.id]);
          return (
            <button
              key={t.id}
              type="button"
              disabled={!!elsewhere}
              onClick={() => setSelectedId(t.id)}
              className={cn(
                'flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors',
                isSelected
                  ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-900/20'
                  : 'border-light-border hover:bg-black/[0.02] dark:border-dark-border dark:hover:bg-white/[0.03]',
                elsewhere && 'cursor-not-allowed opacity-60 hover:bg-transparent',
              )}
            >
              <span
                className={cn(
                  'flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border',
                  isSelected ? 'border-blue-500 bg-blue-500 text-white' : 'border-light-border dark:border-dark-border',
                )}
              >
                {isSelected && <Check className="h-3 w-3" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-[14px] font-medium text-light-text-primary dark:text-dark-text-primary">
                    {t.firstName} {t.lastName}
                  </span>
                  {t.id === currentTeacherId ? (
                    <span className="rounded-full bg-black/[0.05] px-1.5 py-px text-[11px] text-light-text-secondary dark:bg-white/[0.08] dark:text-dark-text-secondary">
                      Teaching now
                    </span>
                  ) : t.id === suggested?.id && teachers.length > 1 && (
                    <span className="rounded-full bg-black/[0.05] px-1.5 py-px text-[11px] text-light-text-secondary dark:bg-white/[0.08] dark:text-dark-text-secondary">
                      Suggested
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    'block text-[12px]',
                    elsewhere
                      ? 'text-light-text-muted dark:text-dark-text-muted'
                      : note.tone === 'red'
                        ? 'text-red-600 dark:text-red-400'
                        : note.tone === 'amber'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-light-text-muted dark:text-dark-text-muted',
                  )}
                >
                  {elsewhere ? `Teaching ${elsewhere} at this time` : note.text}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {teachers.length === 0 ? (
        <p className="text-[13px] text-light-text-secondary dark:text-dark-text-secondary">
          Nobody teaches {subject.name} yet. The lesson stays on the timetable;{' '}
          <Link href="/dashboard/school/subjects?view=teachers" className="text-blue-600 underline dark:text-blue-400">
            choose who teaches
          </Link>{' '}
          and it will be offered here.
        </p>
      ) : allBusy ? (
        <p className="mt-3 text-[13px] text-amber-700 dark:text-amber-400">
          Everyone who teaches {subject.name} is in another class at this time. Pick a different time, or{' '}
          <Link href="/dashboard/school/subjects?view=teachers" className="underline">
            add another teacher
          </Link>
          .
        </p>
      ) : (
        <label className="mt-3 flex cursor-pointer items-center gap-2 text-[13px] text-light-text-secondary dark:text-dark-text-secondary">
          <input
            type="checkbox"
            checked={applyToAll}
            onChange={(e) => setApplyToAll(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300"
          />
          Use them for every {subject.name} lesson in this class
        </label>
      )}
    </Modal>
  );
}
