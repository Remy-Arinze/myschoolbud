'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { LoisOrb } from '@/components/ai/LoisOrb';

export const LOIS_AUTOFILL_PRO_MESSAGE =
  'Lois Auto-Fill is included with Pro. Upgrade to Pro to let Lois place subjects and teachers without overloading staff. You can still build this timetable by dragging subjects onto the grid.';

const LOIS_FILL_ALL_PRO_MESSAGE =
  'Filling every class at once is included with Pro. Lois places subjects and teachers across all your classes without putting a teacher in two places or overloading anyone. You can still build each class by dragging subjects onto its week.';

export function LoisAutoFillUpgradeModal({
  isOpen,
  onClose,
  scope = 'class',
}: {
  isOpen: boolean;
  onClose: () => void;
  /** 'all' when it came from "Fill every class" rather than one class's timetable. */
  scope?: 'class' | 'all';
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={scope === 'all' ? 'Filling every class is a Pro feature' : 'Lois Auto-Fill is a Pro feature'}
      size="sm"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <LoisOrb size="sm" />
          <p className="text-light-text-secondary dark:text-dark-text-secondary" style={{ fontSize: 'var(--text-body)' }}>
            {scope === 'all' ? LOIS_FILL_ALL_PRO_MESSAGE : LOIS_AUTOFILL_PRO_MESSAGE}
          </p>
        </div>
        <div className="flex gap-2 justify-end">
          <Button variant="ghost" size="sm" onClick={onClose}>
            {scope === 'all' ? 'Not now' : 'Keep editing'}
          </Button>
          <Link href="/dashboard/school/subscription">
            <Button variant="primary" size="sm">
              View plans
            </Button>
          </Link>
        </div>
      </div>
    </Modal>
  );
}

export function curateErrorMessage(error: unknown): string {
  const err = error as { data?: { message?: string | string[] }; message?: string; status?: number };
  const raw = err?.data?.message ?? err?.message;
  const text = Array.isArray(raw) ? raw.join(' ') : raw;
  if (text) return text;
  if (err?.status === 403) return LOIS_AUTOFILL_PRO_MESSAGE;
  return 'Could not auto-fill this timetable. Please try again.';
}
