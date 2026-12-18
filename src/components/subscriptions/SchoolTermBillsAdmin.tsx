'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { inputCls } from '@/components/bursary/RecordPaymentModal';
import { PastBills } from './TermBillingPanel';
import {
  TIER_LABEL,
  TermBillDto,
  useGetSchoolTermBillsAdminQuery,
  useGetSchoolTermOverviewAdminQuery,
  useRunTermBillingAdminMutation,
  useSettleTermBillAdminMutation,
} from '@/lib/store/api/termBillingApi';

const money = (n: number, currency = 'NGN') =>
  new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
const date = (s: string | null) => (s ? new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const small = { fontSize: 'var(--text-small)' } as const;

/** Super admin: a school's term billing, its bills, and settling one by bank transfer or waiver. */
export function SchoolTermBillsAdmin({ schoolId }: { schoolId: string }) {
  const { data: ov } = useGetSchoolTermOverviewAdminQuery(schoolId);
  const { data: billsRes, isLoading } = useGetSchoolTermBillsAdminQuery(schoolId);
  const [run, { isLoading: running }] = useRunTermBillingAdminMutation();
  const [settling, setSettling] = useState<TermBillDto | null>(null);
  const o = ov?.data;
  const bills = billsRes?.data ?? [];
  const open = bills.filter((b) => b.status === 'OPEN');

  const runNow = async () => {
    try {
      const r = await run().unwrap();
      const d = r.data;
      toast.success(`Run done: ${d.issued ?? 0} issued, ${d.moved ?? 0} moved, ${d.charged ?? 0} charged`);
    } catch (e: any) {
      toast.error(e?.data?.message || 'Run failed');
    }
  };

  return (
    <div className="space-y-6">
      <section className="grid gap-4 rounded-2xl border border-light-border bg-light-card p-5 dark:border-dark-border dark:bg-dark-surface sm:grid-cols-4">
        <Stat label="Plan" value={o ? `${TIER_LABEL[o.tier]}${o.pendingTier ? ` → ${TIER_LABEL[o.pendingTier]} next term` : ''}` : '…'} />
        <Stat label="Billing" value={o ? (o.billingModel === 'PER_STUDENT_TERM' ? 'Per student, per term' : 'Monthly / yearly') : '…'} />
        <Stat label="Students now" value={o ? String(o.students) : '…'} />
        <Stat label="Next count" value={o?.nextCount ? `${date(o.nextCount.countDay)} · ${o.nextCount.label}` : o?.hasSchoolYear === false ? 'No school year' : '—'} />
        <div className="sm:col-span-4 flex flex-wrap items-center justify-between gap-3 border-t border-light-border pt-4 dark:border-dark-border">
          <p className="text-light-text-secondary" style={small}>
            {o?.tier === 'FREE' ? 'On the Free plan' : `Paid through ${date(o?.endDate ?? null)}`} · {o?.billingPhase === 'OK' ? 'in good standing' : o?.billingPhase === 'GRACE_PERIOD' ? 'in grace time' : o ? 'paused, waiting on the school' : ''}
            {o?.card ? ` · card ending ${o.card.last4}${o.autoRenew ? ', pays automatically' : ''}` : ''}
          </p>
          <Button variant="outline" size="sm" onClick={runNow} isLoading={running}>
            Run billing now (all schools)
          </Button>
        </div>
      </section>

      {open.map((b) => (
        <section key={b.id} className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/60 p-5 dark:border-amber-900/40 dark:bg-amber-950/20 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">{b.label} · {TIER_LABEL[b.tier]}</p>
            <p className="text-light-text-secondary" style={small}>
              {b.students} students · {money(b.amountDue, b.currency)} due {date(b.dueDate)}
              {b.startsTermBilling ? ' · starts their paid plan' : ''}
            </p>
          </div>
          <Button variant="primary" size="sm" onClick={() => setSettling(b)}>Settle</Button>
        </section>
      ))}

      {isLoading ? (
        <div className="h-32 animate-pulse rounded-2xl bg-light-card" />
      ) : bills.length ? (
        <PastBills bills={bills} title="All bills" />
      ) : (
        <p className="rounded-2xl border border-dashed border-light-border p-6 text-center text-light-text-secondary" style={small}>
          No term bills yet.
        </p>
      )}

      <SettleModal bill={settling} onClose={() => setSettling(null)} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-light-text-muted" style={{ fontSize: 'var(--text-tiny)' }}>{label}</p>
      <p className="font-semibold text-light-text-primary dark:text-dark-text-primary" style={small}>{value}</p>
    </div>
  );
}

function SettleModal({ bill, onClose }: { bill: TermBillDto | null; onClose: () => void }) {
  const [settle, { isLoading }] = useSettleTermBillAdminMutation();
  const [action, setAction] = useState<'MARK_PAID' | 'WAIVE'>('MARK_PAID');
  const [note, setNote] = useState('');
  const [reference, setReference] = useState('');
  const [amount, setAmount] = useState('');
  if (!bill) return null;
  const valid = note.trim().length >= 3 && (action === 'WAIVE' || amount === '' || Number(amount) >= 0);

  const submit = async () => {
    try {
      await settle({
        id: bill.id,
        action,
        note: note.trim(),
        ...(action === 'MARK_PAID' && reference.trim() ? { reference: reference.trim() } : {}),
        ...(action === 'MARK_PAID' && amount !== '' ? { amount: Number(amount) } : {}),
      }).unwrap();
      toast.success(action === 'WAIVE' ? 'Bill waived' : 'Bill marked paid');
      setNote('');
      setReference('');
      setAmount('');
      onClose();
    } catch (e: any) {
      toast.error(e?.data?.message?.toString?.() || 'Could not settle the bill');
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={`Settle: ${bill.label}`} size="md">
      <div className="space-y-4">
        <p className="text-light-text-secondary" style={small}>
          {money(bill.amountDue, bill.currency)} for {bill.students} students. Settling it gives the school its plan for the term, as if paid online.
        </p>
        <div className="flex gap-2">
          {(['MARK_PAID', 'WAIVE'] as const).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAction(a)}
              className={`flex-1 rounded-lg border px-3 py-2 font-medium ${action === a ? 'border-[var(--agora-blue)] bg-blue-50 text-blue-700 dark:bg-blue-900/30' : 'border-light-border'}`}
              style={small}
            >
              {a === 'MARK_PAID' ? 'Paid by bank transfer' : 'Waive it'}
            </button>
          ))}
        </div>
        {action === 'MARK_PAID' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              <span className="mb-1 block font-medium" style={small}>Amount received (₦)</span>
              <input className={inputCls} type="number" min={0} placeholder={String(bill.amountDue)} value={amount} onChange={(e) => setAmount(e.target.value)} />
            </label>
            <label>
              <span className="mb-1 block font-medium" style={small}>Bank reference</span>
              <input className={inputCls} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Optional" />
            </label>
          </div>
        )}
        <label className="block">
          <span className="mb-1 block font-medium" style={small}>Note (kept on the bill)</span>
          <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder={action === 'WAIVE' ? 'Why it is waived' : 'e.g. Transfer to GTBank, 14 Jan'} />
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant={action === 'WAIVE' ? 'danger' : 'primary'} onClick={submit} isLoading={isLoading} disabled={!valid}>
            {action === 'WAIVE' ? 'Waive bill' : 'Mark paid'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
