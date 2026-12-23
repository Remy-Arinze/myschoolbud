'use client';

import Link from 'next/link';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import toast from 'react-hot-toast';
import type { LoisInsightDto } from '@/lib/store/api/aiApi';
import { useSetBudSafetyHandledMutation } from '@/lib/store/api/budSafetyApi';
import { cn } from '@/lib/utils';

type Evidence = {
  flagId?: string;
  studentId?: string;
  studentName?: string;
  className?: string | null;
  excerpt?: string;
  why?: string;
  budDid?: string;
  alertedNames?: string[];
  handled?: boolean;
  handledByName?: string | null;
  handledAt?: string | null;
};

function asEvidence(raw: unknown): Evidence {
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Evidence) : {};
}

function when(iso: string) {
  return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/**
 * A safety report from Bud, shown in full on the card itself (the Overview's "Lois noticed" and the Lois
 * briefing). Who it is about, what they wrote, why Bud raised it, what Bud said back, who was alerted,
 * and a way to mark it handled. Only the school's safety contact, principals and owner receive these.
 */
export function BudSafetyReport({
  insight,
  schoolId,
  size = 'page',
}: {
  insight: LoisInsightDto;
  schoolId: string;
  size?: 'page' | 'lois';
}) {
  const e = asEvidence(insight.evidence);
  const [setHandled, { isLoading }] = useSetBudSafetyHandledMutation();
  const handled = !!e.handled;
  const body = size === 'lois' ? 'var(--lois-body)' : 'var(--text-body)';
  const small = size === 'lois' ? 'var(--lois-small)' : 'var(--text-small)';
  const alerted = e.alertedNames?.filter(Boolean) ?? [];

  const toggle = async () => {
    if (!e.flagId) return;
    try {
      await setHandled({ schoolId, flagId: e.flagId, handled: !handled }).unwrap();
      toast.success(handled ? 'Opened again' : 'Marked as handled');
    } catch {
      toast.error('Could not save that. Please try again.');
    }
  };

  const rows: { label: string; text: string }[] = [
    { label: 'Why Bud raised it', text: e.why || 'Bud saw a sign that this student may need help.' },
    { label: 'What Bud did', text: e.budDid || 'Bud answered with support.' },
    {
      label: 'Who was told',
      text: alerted.length ? `${alerted.join(', ')}, in the app and by email.` : 'No alert was sent. It is kept here for the safety contact and principal.',
    },
  ];

  return (
    <div className="space-y-3">
      <p className="text-[var(--light-text-muted)] dark:text-dark-text-muted" style={{ fontSize: small }}>
        From Bud, the students&apos; study buddy · {when(insight.createdAt)}
        {e.className ? ` · ${e.className}` : ''}
      </p>
      {e.excerpt ? (
        <blockquote
          className="border-l-2 border-gray-300 pl-3 text-[var(--light-text-primary)] dark:border-white/20 dark:text-dark-text-primary"
          style={{ fontSize: body }}
        >
          “{e.excerpt}”
        </blockquote>
      ) : null}
      <dl className="space-y-2">
        {rows.map((r) => (
          <div key={r.label}>
            <dt className="font-medium text-[var(--light-text-primary)] dark:text-dark-text-primary" style={{ fontSize: small }}>
              {r.label}
            </dt>
            <dd className="text-[var(--light-text-secondary)] dark:text-dark-text-secondary" style={{ fontSize: small }}>
              {r.text}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-[var(--light-text-muted)] dark:text-dark-text-muted" style={{ fontSize: small }}>
        Bud shares only the message that raised this, never the rest of the chat.
      </p>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {e.flagId ? (
          <button
            type="button"
            disabled={isLoading}
            onClick={toggle}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium transition-colors disabled:opacity-60',
              handled
                ? 'border border-[var(--light-border)] text-[var(--light-text-secondary)] hover:bg-[var(--light-hover)] dark:border-dark-border dark:text-dark-text-secondary'
                : 'bg-[var(--agora-blue)] text-white hover:bg-[color-mix(in_srgb,var(--agora-blue)_88%,black)]',
            )}
            style={{ fontSize: small }}
          >
            {handled ? <RotateCcw className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            {handled ? 'Open again' : 'Mark handled'}
          </button>
        ) : null}
        {e.studentId ? (
          <Link
            href={`/dashboard/school/students/${e.studentId}`}
            className="rounded-full px-3 py-1.5 text-[var(--light-text-secondary)] transition-colors hover:bg-[var(--light-hover)] dark:text-dark-text-secondary"
            style={{ fontSize: small }}
          >
            Open student
          </Link>
        ) : null}
        {handled && e.handledByName ? (
          <span className="text-[var(--light-text-muted)] dark:text-dark-text-muted" style={{ fontSize: small }}>
            Handled by {e.handledByName}
            {e.handledAt ? ` on ${new Date(e.handledAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` : ''}
          </span>
        ) : null}
      </div>
    </div>
  );
}
