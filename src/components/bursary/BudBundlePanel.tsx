'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { PermissionResource, PermissionType, useCurrentAdminPermissions } from '@/hooks/usePermissions';
import { bursaryError, BudBundleMode, useGetBudBundleQuery, useUpdateBudBundleMutation } from '@/lib/store/api/bursaryApi';
import { Panel, naira } from './kit';
import { inputCls } from './RecordPaymentModal';

const small = { fontSize: 'var(--text-small)' } as const;
const tiny = { fontSize: 'var(--text-tiny)' } as const;

const MODES: Array<{ value: BudBundleMode; label: string; body: string }> = [
  { value: 'OFF', label: 'Off', body: 'Students can still buy Bud for themselves.' },
  { value: 'SCHOOL', label: 'The school pays', body: 'Every student gets Bud. It’s added to your Schoolbud term bill.' },
  { value: 'FEES', label: 'Families pay in fees', body: 'A Bud line goes on one fee plan. Bud switches on for each student once it’s paid.' },
];

/**
 * Bud for the whole school (pricing phase 6): off, paid by the school on its term bill, or a Bud
 * line in one fee plan that switches Bud on for each student once paid.
 */
export function BudBundlePanel() {
  const { data, isLoading } = useGetBudBundleQuery();
  const [update, { isLoading: saving }] = useUpdateBudBundleMutation();
  const { hasPermission } = useCurrentAdminPermissions();
  const canAdmin = hasPermission(PermissionResource.BURSARY, PermissionType.ADMIN);
  const s = data?.data;

  const [mode, setMode] = useState<BudBundleMode>('OFF');
  const [label, setLabel] = useState('');
  const [pocketId, setPocketId] = useState('');
  useEffect(() => {
    if (!s) return;
    setMode(s.mode);
    setLabel(s.label);
    setPocketId(s.pocketId ?? s.pockets[0]?.id ?? '');
  }, [s]);

  const dirty = useMemo(() => {
    if (!s) return false;
    if (mode !== s.mode) return true;
    if (mode !== 'FEES') return false;
    return label.trim() !== s.label || pocketId !== (s.pocketId ?? s.pockets[0]?.id ?? '');
  }, [s, mode, label, pocketId]);

  if (isLoading || !s) return <div className="h-40 animate-pulse rounded-xl bg-[var(--light-surface)]" />;

  const rate = s.rate ?? 0;
  const save = async () => {
    try {
      await update(mode === 'FEES' ? { mode, label: label.trim(), pocketId: pocketId || null } : { mode }).unwrap();
      toast.success(
        mode === 'OFF' ? 'Bud for the whole school is off' : mode === 'SCHOOL' ? 'Every student now has Bud' : 'New bills on that plan include the Bud line',
      );
    } catch (e) {
      toast.error(bursaryError(e, 'Could not save Bud for your school'));
    }
  };

  return (
    <Panel
      title="Bud for your students"
      description={
        s.rate != null
          ? `Bud, the study companion, for ${naira(rate)} per student a term${s.individualRate ? `, against ${naira(s.individualRate)} a term when a student buys it alone` : ''}.`
          : 'Bud, the study companion, for every student in the school.'
      }
    >
      {!s.canBuy && s.mode === 'OFF' ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[var(--light-text-muted)]" style={small}>
            Bud for the whole school is charged on your Schoolbud term bill, so it needs a Core or Pro plan first.
          </p>
          <Link href="/dashboard/school/subscription" className="inline-flex items-center gap-1 font-medium text-[var(--agora-blue)]" style={small}>
            Plan &amp; billing <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Who pays for Bud">
            {MODES.map((m) => {
              const active = mode === m.value;
              const blocked = m.value === 'FEES' && !s.pockets.length;
              return (
                <button
                  key={m.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={!canAdmin || saving || blocked}
                  onClick={() => setMode(m.value)}
                  className={`rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                    active ? 'border-[var(--agora-blue)] bg-blue-50/60' : 'border-[var(--light-border)] hover:bg-slate-50'
                  }`}
                >
                  <span className="block font-medium" style={small}>
                    {m.label}
                  </span>
                  <span className="mt-0.5 block text-[var(--light-text-muted)]" style={tiny}>
                    {blocked ? 'Make a fee plan billed every term first.' : m.body}
                  </span>
                </button>
              );
            })}
          </div>

          {mode === 'SCHOOL' && (
            <div className="rounded-xl bg-slate-50 p-3 text-[var(--light-text-secondary)]" style={small}>
              {s.students} students × {naira(rate)} = <b>{naira(s.students * rate)}</b> a term, added to your Schoolbud bill on count day.
              {s.mode === 'SCHOOL' && ` ${s.studentsWithBud} students have Bud now.`}
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[var(--light-text-muted)]" style={tiny}>
                <li>Bud starts as soon as you turn this on, and new students get it the day they join.</li>
                <li>Paying the whole year upfront covers your plan, not Bud: Bud is billed each term.</li>
                <li>Turn it off before count day and nothing is billed; after, Bud runs to the end of the term.</li>
              </ul>
            </div>
          )}

          {mode === 'FEES' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block font-medium" style={small}>Name on the bill</span>
                  <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} readOnly={!canAdmin} className={inputCls} />
                </label>
                <label className="block">
                  <span className="mb-1.5 block font-medium" style={small}>Fee plan</span>
                  <select value={pocketId} onChange={(e) => setPocketId(e.target.value)} disabled={!canAdmin} className={inputCls}>
                    {s.pockets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 text-[var(--light-text-secondary)]" style={small}>
                Each student’s bill shows <b>{label.trim() || s.label}</b> at <b>{naira(rate)}</b>. Once it’s paid, Bud switches on for that student until the term ends.
                <ul className="mt-2 list-disc space-y-1 pl-5 text-[var(--light-text-muted)]" style={tiny}>
                  <li>It’s paid right after the Schoolbud line, and never holds up a transfer code.</li>
                  <li>Paid online, it goes straight to Schoolbud. Paid by bank or cash, it stays with you and goes on your next Schoolbud bill.</li>
                  <li>A discount or scholarship doesn’t switch Bud on; only payment does.</li>
                  <li>Bills already sent stay as they are.</li>
                </ul>
              </div>
            </>
          )}

          {canAdmin ? (
            <div className="flex justify-end">
              <Button size="sm" variant="outline" disabled={!dirty} isLoading={saving} onClick={save}>
                Save
              </Button>
            </div>
          ) : (
            <p className="flex items-center gap-1.5 text-[var(--light-text-muted)]" style={tiny}>
              <Lock className="h-3.5 w-3.5" /> View only. Someone with Bursary full control can change this.
            </p>
          )}
        </div>
      )}
    </Panel>
  );
}
