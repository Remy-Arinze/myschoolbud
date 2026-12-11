'use client';

import { useRef } from 'react';
import { motion } from 'framer-motion';
import { Bell, Mail } from 'lucide-react';
import { cn } from '@/lib/utils';
import { inputCls } from '@/components/bursary/RecordPaymentModal';

/** The placeholders a school can drop into its own reminder words (mirrors the backend's `fill`). */
export const PLACEHOLDERS: Array<{ key: string; label: string }> = [
  { key: '{student}', label: 'Student’s first name' },
  { key: '{amount}', label: 'Amount owed' },
  { key: '{due}', label: 'Due date' },
  { key: '{fee}', label: 'Fee name' },
  { key: '{school}', label: 'School name' },
];

export const SAMPLE = { student: 'Ada', amount: '₦185,000', due: 'Friday, 11 December', fee: 'School fees', school: 'your school' };

export function fillMessage(text: string, vars: Record<string, string> = SAMPLE) {
  return text.replace(/\{(student|amount|due|fee|school)\}/gi, (_, k: string) => vars[k.toLowerCase()] ?? '');
}

const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

/** "3 days before it's due", "On the due date", "1 day after, then every 14 days until day 57". */
export function describeRule(r: { offsetDays: number; repeatEveryDays?: number | null; repeatUntilDays?: number | null }) {
  if (r.offsetDays < 0) return `${days(-r.offsetDays)} before it’s due`;
  if (r.offsetDays === 0) return 'On the due date';
  const first = `${days(r.offsetDays)} after it’s due`;
  if (!r.repeatEveryDays) return first;
  const weeks = r.repeatEveryDays % 7 === 0 ? `${r.repeatEveryDays / 7 === 1 ? 'week' : `${r.repeatEveryDays / 7} weeks`}` : days(r.repeatEveryDays);
  return `${first}, then every ${weeks} until ${days(r.repeatUntilDays ?? r.offsetDays)} late`;
}

/** What students get when the school writes nothing (mirrors the backend wording). */
export function defaultWording(offsetDays: number) {
  if (offsetDays > 0) return `{amount} for {fee} was due {due}. Please pay, or speak to the bursary if you need more time.`;
  if (offsetDays === 0) return `Just a reminder: {amount} for {fee} is due today.`;
  return `Just a reminder: {amount} for {fee} is due {due}.`;
}

/** Textarea with one-tap placeholders: they insert where the cursor is. */
export function MessageEditor({
  value,
  onChange,
  placeholder,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  autoFocus?: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const insert = (token: string) => {
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const next = value.slice(0, start) + token + value.slice(end);
    onChange(next.slice(0, 600));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  };
  return (
    <div>
      <textarea
        ref={ref}
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value.slice(0, 600))}
        rows={4}
        placeholder={placeholder}
        className={cn(inputCls, 'resize-none leading-relaxed')}
      />
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="mr-0.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          Insert:
        </span>
        {PLACEHOLDERS.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => insert(p.key)}
            className="rounded-full border border-[var(--light-border)] bg-white px-2.5 py-1 text-[var(--light-text-secondary)] transition hover:border-[var(--agora-blue)] hover:text-[var(--agora-blue)] active:scale-95"
            style={{ fontSize: 'var(--text-tiny)' }}
          >
            {p.label}
          </button>
        ))}
        <span className="ml-auto tabular-nums text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          {value.length}/600
        </span>
      </div>
    </div>
  );
}

/** How the message lands: a phone notification and the email's opening, with sample details. */
export function MessagePreview({ title, body, className }: { title: string; body: string; className?: string }) {
  return (
    <div className={cn('rounded-2xl bg-gradient-to-br from-slate-100 to-slate-50 p-3', className)}>
      <p className="mb-2 px-1 font-medium uppercase tracking-wide text-[var(--light-text-muted)]" style={{ fontSize: '10px' }}>
        What Ada sees
      </p>
      <motion.div layout className="rounded-xl bg-white/90 p-3 shadow-sm ring-1 ring-black/5 backdrop-blur">
        <div className="flex items-center gap-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          <span className="grid h-5 w-5 place-items-center rounded-md bg-[var(--agora-blue)] text-white">
            <Bell className="h-3 w-3" />
          </span>
          Myschoolbud · now
        </div>
        <p className="mt-1.5 font-semibold" style={{ fontSize: 'var(--text-small)' }}>
          {title}
        </p>
        <p className="mt-0.5 whitespace-pre-line text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
          {body}
        </p>
      </motion.div>
      <p className="mt-2 flex items-center gap-1.5 px-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
        <Mail className="h-3 w-3" /> The same words go by email, to the student and to guardians on file.
      </p>
    </div>
  );
}

/** Title the student's notification gets for a reminder this many days from the due date. */
export function previewTitle(offsetDays: number) {
  if (offsetDays > 0) return `${SAMPLE.amount} is overdue`;
  if (offsetDays === 0) return `${SAMPLE.amount} is due today`;
  return `${SAMPLE.amount} due in ${days(-offsetDays)}`;
}
