'use client';

import { ReactNode, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Copy, MessageCircle, Wallet } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';
import { useGetAdmissionFeePreviewQuery, useGetClassesQuery, useGetMySchoolQuery } from '@/lib/store/api/schoolAdminApi';
import { formatDate, naira } from '@/components/bursary/kit';

export const fieldCls =
  'w-full rounded-lg border border-[var(--light-border)] bg-white px-3 py-2 text-[var(--light-text-primary)] outline-none transition focus:border-[var(--agora-blue)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--agora-blue)_20%,transparent)]';

export function useSchoolId() {
  const { data } = useGetMySchoolQuery();
  return { schoolId: data?.data?.id as string | undefined, schoolName: data?.data?.name as string | undefined };
}

export function copyText(text: string, label = 'Copied') {
  void navigator.clipboard.writeText(text);
  toast.success(label);
}

/** wa.me wants the number in international form with digits only; Nigerian 0803… becomes 234803… */
export function whatsappUrl(phone: string | null | undefined, text: string) {
  let digits = (phone ?? '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = `234${digits.slice(1)}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

// ------------------------------------------------------------------ status

const STATUS: Record<string, { label: string; cls: string; dot: string }> = {
  WAITING: { label: 'Waiting', cls: 'bg-amber-50 text-amber-800 ring-amber-200', dot: 'bg-amber-500' },
  ADMITTED: { label: 'Admitted', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' },
  DECLINED: { label: 'Declined', cls: 'bg-slate-100 text-slate-600 ring-slate-200', dot: 'bg-slate-400' },
  ISSUED: { label: 'Code issued', cls: 'bg-sky-50 text-sky-800 ring-sky-200', dot: 'bg-sky-500' },
  RECEIVING: { label: 'Being received', cls: 'bg-violet-50 text-violet-700 ring-violet-200', dot: 'bg-violet-500' },
  JOINED: { label: 'Moved', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' },
  WITHDRAWN: { label: 'Withdrawn', cls: 'bg-slate-100 text-slate-500 ring-slate-200', dot: 'bg-slate-300' },
  EXPIRED: { label: 'Expired', cls: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500' },
  // Admission steps
  NEW: { label: 'New', cls: 'bg-amber-50 text-amber-800 ring-amber-200', dot: 'bg-amber-500' },
  SCREENING: { label: 'Exam or interview', cls: 'bg-sky-50 text-sky-800 ring-sky-200', dot: 'bg-sky-500' },
  OFFERED: { label: 'Offer sent', cls: 'bg-violet-50 text-violet-700 ring-violet-200', dot: 'bg-violet-500' },
  OFFER_ACCEPTED: { label: 'Offer accepted', cls: 'bg-teal-50 text-teal-700 ring-teal-200', dot: 'bg-teal-500' },
};
export type Badge = keyof typeof STATUS;

export function StatusBadge({ status, label }: { status: Badge; label?: string }) {
  const s = STATUS[status];
  return (
    <span
      className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 font-medium ring-1 ring-inset', s.cls)}
      style={{ fontSize: 'var(--text-tiny)' }}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', s.dot)} />
      {label ?? s.label}
    </span>
  );
}

// ------------------------------------------------------------------ layout bits

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold uppercase tracking-wide text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Label/value pairs; empty values are skipped. */
export function Facts({ items }: { items: Array<[string, ReactNode | null | undefined]> }) {
  const shown = items.filter(([, v]) => v !== null && v !== undefined && v !== '');
  if (!shown.length) return <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>Nothing given.</p>;
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
      {shown.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            {k}
          </dt>
          <dd className="break-words font-medium text-[var(--light-text-primary)]" style={{ fontSize: 'var(--text-small)' }}>
            {v}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function CodeBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--light-border)] bg-slate-50 px-4 py-3">
      <div className="min-w-0">
        <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          {label}
        </p>
        <p className="truncate font-mono font-semibold tracking-wide text-[var(--light-text-primary)]" style={{ fontSize: '1.05rem' }}>
          {value}
        </p>
      </div>
      <button
        type="button"
        onClick={() => copyText(value, `${label} copied`)}
        className="rounded-lg p-2 text-[var(--light-text-muted)] transition hover:bg-white hover:text-[var(--agora-blue)]"
        aria-label={`Copy ${label}`}
      >
        <Copy className="h-4 w-4" />
      </button>
    </div>
  );
}

export function WhatsAppButton({ phone, text, label }: { phone?: string | null; text: string; label: string }) {
  return (
    <a
      href={whatsappUrl(phone, text)}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 font-medium text-white transition hover:brightness-95"
      style={{ fontSize: 'var(--text-small)' }}
    >
      <MessageCircle className="h-4 w-4" />
      {label}
    </a>
  );
}

// ------------------------------------------------------------------ class picker + fees

type Arm = { armId: string; label: string; level: string; year: string };

/**
 * Where the child goes: one list of this school's classes (level + arm). The arm decides the academic
 * year, so nobody types a year. Below it, what that class is billed this term.
 */
/** "Primary 2" + "A" → "Primary 2 A"; arms already named "Primary 2 A" are kept as they are. */
function armLabel(level: string, arm: string) {
  const norm = (x: string) => x.replace(/\s+/g, '').toLowerCase();
  return norm(arm).startsWith(norm(level)) ? arm : `${level} ${arm}`.trim();
}

export function ClassPicker({
  schoolId,
  value,
  onChange,
  suggestLevel,
}: {
  schoolId: string;
  value: { level: string; armId: string };
  onChange: (v: { level: string; armId: string }) => void;
  /** Pre-select the first arm of this level (the class asked for, or the class at the old school) */
  suggestLevel?: string | null;
}) {
  const { data, isLoading } = useGetClassesQuery({ schoolId });
  const arms: Arm[] = useMemo(
    () =>
      (data?.data ?? [])
        .filter((c) => c.isActive !== false && c.classLevel)
        .map((c) => ({ armId: c.classArmId ?? c.id, label: armLabel(c.classLevel!, c.name), level: c.classLevel!, year: c.academicYear }))
        .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })),
    [data],
  );
  const levels = useMemo(() => [...new Set(arms.map((a) => a.level))], [arms]);

  // First time the list lands: suggest the class asked for
  const [suggested, setSuggested] = useState(false);
  useEffect(() => {
    if (suggested || !arms.length || value.armId) return;
    setSuggested(true);
    const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();
    const hit = suggestLevel ? arms.find((a) => norm(a.level) === norm(suggestLevel)) : undefined;
    if (hit) onChange({ level: hit.level, armId: hit.armId });
  }, [arms, suggestLevel, suggested, value.armId, onChange]);

  return (
    <div className="space-y-3">
      <label className="block">
        <span className="mb-1.5 block font-medium" style={{ fontSize: 'var(--text-small)' }}>
          Class
        </span>
        <select
          className={fieldCls}
          disabled={isLoading}
          value={value.armId}
          onChange={(e) => {
            const arm = arms.find((a) => a.armId === e.target.value);
            onChange({ level: arm?.level ?? '', armId: e.target.value });
          }}
        >
          <option value="">{isLoading ? 'Loading classes…' : 'Choose a class'}</option>
          {levels.map((lvl) => (
            <optgroup key={lvl} label={lvl}>
              {arms
                .filter((a) => a.level === lvl)
                .map((a) => (
                  <option key={a.armId} value={a.armId}>
                    {a.label} · {a.year}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        {!isLoading && !arms.length && (
          <span className="mt-1 block text-amber-700" style={{ fontSize: 'var(--text-tiny)' }}>
            No classes yet. Create classes first, then come back.
          </span>
        )}
      </label>
      {value.armId && <FeePreview schoolId={schoolId} armId={value.armId} />}
    </div>
  );
}

function FeePreview({ schoolId, armId }: { schoolId: string; armId: string }) {
  const { data, isFetching, isError } = useGetAdmissionFeePreviewQuery({ schoolId, classArmId: armId });
  const [open, setOpen] = useState(false);
  if (isError) return null; // no Bursary on the plan, or no access: say nothing
  const f = data?.data;
  return (
    <div className="rounded-xl border border-[var(--light-border)] bg-white">
      <button
        type="button"
        onClick={() => f?.plans.length && setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
          <Wallet className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1" style={{ fontSize: 'var(--text-small)' }}>
          {isFetching || !f ? (
            <span className="text-[var(--light-text-muted)]">Checking fees for this class…</span>
          ) : f.plans.length ? (
            <>
              <span className="font-semibold">{naira(f.required)}</span>
              <span className="text-[var(--light-text-muted)]">
                {' '}
                to pay{f.term ? ` this ${f.term.toLowerCase().includes('term') ? f.term : `${f.term} term`}` : ''}
                {f.optional > 0 ? ` · ${naira(f.optional)} optional` : ''}
              </span>
              <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                Billed automatically once they join ({f.plans.length} fee plan{f.plans.length === 1 ? '' : 's'})
              </span>
            </>
          ) : (
            <span className="text-[var(--light-text-muted)]">No fee plan covers this class this term.</span>
          )}
        </span>
        {!!f?.plans.length && <ChevronDown className={cn('h-4 w-4 text-[var(--light-text-muted)] transition-transform', open && 'rotate-180')} />}
      </button>
      <AnimatePresence initial={false}>
        {open && f && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="space-y-3 border-t border-[var(--light-border)] px-3 py-3">
              {f.plans.map((p) => (
                <div key={p.id}>
                  <p className="flex justify-between font-medium" style={{ fontSize: 'var(--text-small)' }}>
                    <span>{p.name}</span>
                    <span>{naira(p.required)}</span>
                  </p>
                  <ul className="mt-1 space-y-0.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                    {p.items.map((i, n) => (
                      <li key={n} className="flex justify-between">
                        <span>
                          {i.name}
                          {i.optional ? ' (optional)' : ''}
                        </span>
                        <span>{naira(i.amount)}</span>
                      </li>
                    ))}
                    {p.dueDate && <li>Due {formatDate(p.dueDate)}</li>}
                  </ul>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ------------------------------------------------------------------ academic records (read-only)

type Grade = { subject: string; term?: string | null; academicYear?: string | null; score: number; maxScore: number; grade?: string };
type Enrollment = { id: string; classLevel: string; academicYear: string; grades: Grade[] };

/** Scores from the previous school, by class and term. Read-only history: never copied over. */
export function RecordsView({ enrollments }: { enrollments?: Enrollment[] | null }) {
  const list = (enrollments ?? []).filter((e) => e.grades?.length);
  const [open, setOpen] = useState<string | null>(list[0]?.id ?? null);
  if (!list.length) {
    return <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>No scores recorded at the previous school.</p>;
  }
  return (
    <div className="divide-y divide-[var(--light-border)] overflow-hidden rounded-xl border border-[var(--light-border)]">
      {list.map((e) => {
        const isOpen = open === e.id;
        const total = e.grades.reduce((t, g) => t + g.score, 0);
        const max = e.grades.reduce((t, g) => t + g.maxScore, 0);
        const terms = [...new Set(e.grades.map((g) => g.term || 'Term'))];
        return (
          <div key={e.id}>
            <button type="button" onClick={() => setOpen(isOpen ? null : e.id)} className="flex w-full items-center gap-3 bg-white px-3 py-2.5 text-left hover:bg-slate-50">
              <span className="flex-1 font-medium" style={{ fontSize: 'var(--text-small)' }}>
                {e.classLevel} <span className="text-[var(--light-text-muted)]">· {e.academicYear}</span>
              </span>
              <span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                {max ? `${Math.round((total / max) * 100)}% average` : ''}
              </span>
              <ChevronDown className={cn('h-4 w-4 text-[var(--light-text-muted)] transition-transform', isOpen && 'rotate-180')} />
            </button>
            {isOpen && (
              <div className="space-y-3 bg-slate-50/60 px-3 py-3">
                {terms.map((t) => (
                  <div key={t}>
                    <p className="mb-1 font-medium text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                      {t}
                    </p>
                    <table className="w-full" style={{ fontSize: 'var(--text-tiny)' }}>
                      <tbody>
                        {e.grades
                          .filter((g) => (g.term || 'Term') === t)
                          .map((g, i) => (
                            <tr key={i} className="border-t border-[var(--light-border)] first:border-0">
                              <td className="py-1 pr-2">{g.subject}</td>
                              <td className="py-1 pr-2 text-right tabular-nums">
                                {g.score}/{g.maxScore}
                              </td>
                              <td className="w-8 py-1 text-right font-semibold">{g.grade}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Inline "why?" box used for declining. */
export function ReasonBox({
  placeholder,
  note,
  busy,
  onCancel,
  onSubmit,
  submitLabel = 'Decline',
}: {
  placeholder: string;
  note: string;
  busy?: boolean;
  onCancel: () => void;
  onSubmit: (reason: string) => void;
  submitLabel?: string;
}) {
  const [reason, setReason] = useState('');
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-2.5 rounded-xl border border-rose-200 bg-rose-50/60 p-3">
      <p className="text-rose-900" style={{ fontSize: 'var(--text-small)' }}>
        {note}
      </p>
      <textarea autoFocus rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={placeholder} className={cn(fieldCls, 'resize-none')} />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg px-3 py-1.5 font-medium text-[var(--light-text-muted)] hover:bg-white" style={{ fontSize: 'var(--text-small)' }}>
          Cancel
        </button>
        <button
          type="button"
          disabled={busy || reason.trim().length < 3}
          onClick={() => onSubmit(reason.trim())}
          className="rounded-lg bg-rose-600 px-3 py-1.5 font-medium text-white transition hover:bg-rose-700 disabled:opacity-50"
          style={{ fontSize: 'var(--text-small)' }}
        >
          {busy ? 'Saving…' : submitLabel}
        </button>
      </div>
    </motion.div>
  );
}
