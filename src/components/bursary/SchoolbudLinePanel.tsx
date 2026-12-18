'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { PermissionResource, PermissionType, useCurrentAdminPermissions } from '@/hooks/usePermissions';
import { bursaryError, useGetSchoolbudLineQuery, useUpdateSchoolbudLineMutation } from '@/lib/store/api/bursaryApi';
import { Panel, naira } from './kit';
import { Toggle } from './StructureBuilder';
import { inputCls } from './RecordPaymentModal';

const small = { fontSize: 'var(--text-small)' } as const;
const tiny = { fontSize: 'var(--text-tiny)' } as const;

/**
 * Families cover Schoolbud: one fee plan carries a Schoolbud line, paid with the fees. What families
 * pay online comes off the school's Schoolbud bill.
 */
export function SchoolbudLinePanel() {
  const { data, isLoading } = useGetSchoolbudLineQuery();
  const [update, { isLoading: saving }] = useUpdateSchoolbudLineMutation();
  const { hasPermission } = useCurrentAdminPermissions();
  const canAdmin = hasPermission(PermissionResource.BURSARY, PermissionType.ADMIN);
  const s = data?.data;

  const [label, setLabel] = useState('');
  const [pocketId, setPocketId] = useState('');
  useEffect(() => {
    if (!s) return;
    setLabel(s.label);
    setPocketId(s.pocketId ?? s.suggestedPocketId ?? '');
  }, [s]);

  const rate = s?.ourRate ?? 0;
  const dirty = useMemo(() => {
    if (!s) return false;
    return label.trim() !== s.label || pocketId !== (s.pocketId ?? s.suggestedPocketId ?? '');
  }, [s, label, pocketId]);

  const save = async (patch: Parameters<typeof update>[0], msg: string) => {
    try {
      await update(patch).unwrap();
      toast.success(msg);
    } catch (e) {
      toast.error(bursaryError(e, 'Could not save the Schoolbud line'));
    }
  };

  const turn = (on: boolean) =>
    save(
      on ? { on, pocketId: pocketId || s?.suggestedPocketId || null } : { on },
      on ? 'Bills from now on include the Schoolbud line' : 'The Schoolbud line is off for new bills',
    );

  const saveDetails = () => save({ label: label.trim(), pocketId: pocketId || null }, 'Saved');

  if (isLoading || !s) return <div className="h-40 animate-pulse rounded-xl bg-[var(--light-surface)]" />;

  const planName = s.pockets.find((p) => p.id === pocketId)?.name;

  return (
    <Panel
      title="Schoolbud in your fees"
      description="Add Schoolbud to one fee plan as its own line, so families pay for it with their fees instead of the school."
    >
      {!s.available ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[var(--light-text-muted)]" style={small}>
            This passes on what your plan costs per student, so it needs a Core or Pro plan first.
          </p>
          <Link href="/dashboard/school/subscription" className="inline-flex items-center gap-1 font-medium text-[var(--agora-blue)]" style={small}>
            Plan &amp; billing <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <Toggle on={s.on} disabled={!canAdmin || saving || (!s.on && !s.pockets.length)} onChange={turn} />
            <div>
              <p className="font-medium" style={{ fontSize: 'var(--text-body)' }}>
                {s.on ? `On${planName ? ` in “${planName}”` : ''}` : 'Off'}
              </p>
              <p className="text-[var(--light-text-muted)]" style={small}>
                {s.pockets.length
                  ? `Each student pays it once a term, on new bills. Our price on your plan: ${naira(rate)} per student a term.`
                  : 'Make a fee plan billed every term first; the line goes on one.'}
              </p>
            </div>
          </div>

          {s.on && (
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
                Each student’s bill shows <b>{label.trim() || s.label}</b> at <b>{naira(rate)}</b>, exactly what Schoolbud charges you per student. When a family pays it online, it goes to Schoolbud and comes off your Schoolbud bill.
              </div>

              <ul className="list-disc space-y-1 pl-5 text-[var(--light-text-muted)]" style={tiny}>
                <li>It’s paid first from each payment, and never holds up a transfer code.</li>
                <li>Students who join mid-term get it too. You weren’t billed for them this term, so what they pay goes to Schoolbud without coming off your bill.</li>
                <li>Bank and cash payments stay in your account, so that part stays on your Schoolbud bill.</li>
                <li>Scholarships and discounts can cover it; you’re still billed for that student.</li>
                <li>Bills already sent stay as they are.</li>
              </ul>

              {!s.splitLive && (
                <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 p-2.5 text-amber-900" style={small}>
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  For now, online payments for the line also go to your account and your Schoolbud bill stays the same. We’ll tell you when they start coming off it.
                </p>
              )}

              {canAdmin ? (
                <div className="flex justify-end">
                  <Button size="sm" variant="outline" disabled={!dirty} isLoading={saving} onClick={saveDetails}>
                    Save changes
                  </Button>
                </div>
              ) : (
                <p className="flex items-center gap-1.5 text-[var(--light-text-muted)]" style={tiny}>
                  <Lock className="h-3.5 w-3.5" /> View only. Someone with Bursary full control can change this.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </Panel>
  );
}
