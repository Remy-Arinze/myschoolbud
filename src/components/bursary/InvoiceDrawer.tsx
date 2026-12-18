'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Ban, BadgePercent, Receipt as ReceiptIcon, Wallet } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { TransitionLink } from '@/components/ui/PageTransition';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import { cn } from '@/lib/utils';
import {
  AdjustmentType,
  bursaryError,
  useGetInvoiceQuery,
  useRequestAdjustmentMutation,
  useSetInvoiceLineMutation,
  useVoidInvoiceMutation,
} from '@/lib/store/api/bursaryApi';
import { Drawer } from './Drawer';
import { Avatar, ProgressBar, StatusPill, formatDate, naira } from './kit';
import { Field, RecordPaymentModal, inputCls } from './RecordPaymentModal';
import { Toggle } from './StructureBuilder';

const ADJ_TYPES: Array<{ value: AdjustmentType; label: string; hint: string }> = [
  { value: 'DISCOUNT', label: 'Discount', hint: 'Sibling, staff child, early payment…' },
  { value: 'SCHOLARSHIP', label: 'Scholarship', hint: 'Covered by a sponsor or the school' },
  { value: 'WAIVER', label: 'Waiver', hint: 'The school forgives part of the fee' },
  { value: 'PENALTY', label: 'Late fee', hint: 'Adds to what is owed' },
  { value: 'WRITE_OFF', label: 'Write-off', hint: 'Unrecoverable debt' },
];

export function InvoiceDrawer({ invoiceId, onClose }: { invoiceId: string | null; onClose: () => void }) {
  return (
    <Drawer open={!!invoiceId} onClose={onClose} title="Invoice">
      {invoiceId && <InvoiceBody id={invoiceId} />}
    </Drawer>
  );
}

function InvoiceBody({ id }: { id: string }) {
  const { data, isLoading } = useGetInvoiceQuery(id);
  const [setLine] = useSetInvoiceLineMutation();
  const [paying, setPaying] = useState(false);
  const [panel, setPanel] = useState<null | 'adjust' | 'void'>(null);
  const inv = data?.data;

  if (isLoading || !inv) {
    return (
      <div className="space-y-3 p-5">
        <div className="h-16 animate-pulse rounded-xl bg-[var(--light-card)]" />
        <div className="h-40 animate-pulse rounded-xl bg-[var(--light-card)]" />
      </div>
    );
  }

  const paidPct = inv.total > 0 ? (inv.amountPaid / inv.total) * 100 : 0;
  const open = inv.status === 'ISSUED' || inv.status === 'PARTIALLY_PAID';

  return (
    <div className="space-y-5 p-5">
      <div className="flex items-center gap-3">
        <Avatar name={inv.student.name} image={inv.student.profileImage} size={44} />
        <div className="min-w-0 flex-1">
          <TransitionLink href={`/dashboard/school/bursary/students/${inv.student.id}`} className="block truncate font-semibold hover:text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-card-title)' }}>
            {inv.student.name}
          </TransitionLink>
          <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            {inv.number} · {inv.title}
          </p>
        </div>
        <StatusPill status={inv.status} overdue={inv.overdue} />
      </div>

      <div className="rounded-2xl bg-gradient-to-br from-[var(--agora-text)] to-[#0b3a7a] p-5 text-white">
        <div className="flex items-end justify-between">
          <div>
            <p className="opacity-70" style={{ fontSize: 'var(--text-tiny)' }}>Balance</p>
            <p className="tabular-money text-3xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>{naira(inv.balance)}</p>
          </div>
          <p className="text-right opacity-80" style={{ fontSize: 'var(--text-tiny)' }}>
            Due {formatDate(inv.dueDate)}
            <br />
            {naira(inv.amountPaid)} of {naira(inv.total)} paid
          </p>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20">
          <motion.div className="h-full rounded-full bg-emerald-400" initial={{ width: 0 }} animate={{ width: `${paidPct}%` }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
        </div>
      </div>

      {open && (
        <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.WRITE}>
          <div className="grid grid-cols-3 gap-2">
            <ActionTile icon={Wallet} label="Record payment" onClick={() => setPaying(true)} primary />
            <ActionTile icon={BadgePercent} label="Adjust" active={panel === 'adjust'} onClick={() => setPanel(panel === 'adjust' ? null : 'adjust')} />
            <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.ADMIN} fallback={<span />}>
              <ActionTile icon={Ban} label="Void" active={panel === 'void'} onClick={() => setPanel(panel === 'void' ? null : 'void')} disabled={inv.amountPaid > 0} />
            </PermissionGate>
          </div>
        </PermissionGate>
      )}

      <AnimatePresence initial={false}>
        {panel === 'adjust' && <AdjustForm key="adj" invoiceId={inv.id} balance={inv.balance} schoolbudLine={inv.lines.find((l) => l.isSchoolbudLine)?.description} onDone={() => setPanel(null)} />}
        {panel === 'void' && <VoidForm key="void" invoiceId={inv.id} onDone={() => setPanel(null)} />}
      </AnimatePresence>

      <section>
        <h3 className="mb-2 font-semibold" style={{ fontSize: 'var(--text-section-title)' }}>Items</h3>
        <ul className="divide-y divide-[var(--light-border)] rounded-xl border border-[var(--light-border)]">
          {inv.lines.map((l) => {
            const pct = l.amount > 0 ? (l.amountPaid / l.amount) * 100 : 0;
            return (
              <li key={l.id} className={cn('px-3 py-2.5', !l.accepted && 'opacity-60')}>
                <div className="flex items-center justify-between gap-3" style={{ fontSize: 'var(--text-small)' }}>
                  <span className="min-w-0">
                    <span className={cn('font-medium', !l.accepted && 'line-through')}>{l.description}</span>
                    {l.isOptional && <span className="ml-1.5 text-[var(--light-text-muted)]">(optional)</span>}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="tabular-money">{naira(l.amount)}</span>
                    {l.isOptional && open && (
                      <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.WRITE}>
                        <Toggle
                          on={l.accepted}
                          disabled={l.amountPaid > 0}
                          onChange={(v) =>
                            setLine({ id: inv.id, lineId: l.id, accept: v })
                              .unwrap()
                              .then(() => toast.success(v ? 'Added to invoice' : 'Removed from invoice'))
                              .catch((e) => toast.error(bursaryError(e)))
                          }
                        />
                      </PermissionGate>
                    )}
                  </span>
                </div>
                {l.accepted && l.amountPaid > 0 && <ProgressBar value={pct} tone="green" className="mt-1.5 h-1" />}
              </li>
            );
          })}
          {inv.adjustments
            .filter((a) => a.status !== 'REJECTED')
            .map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 bg-[var(--light-surface)] px-3 py-2.5" style={{ fontSize: 'var(--text-small)' }}>
                <span>
                  {a.label}
                  <span className="ml-1.5 text-[var(--light-text-muted)]">— {a.reason}</span>
                  {a.status === 'PENDING' && <StatusPill status="PENDING" className="ml-2" />}
                </span>
                <span className={cn('tabular-money', a.signedAmount < 0 ? 'text-emerald-600' : 'text-rose-600')}>
                  {a.signedAmount < 0 ? '−' : '+'}
                  {naira(Math.abs(a.signedAmount))}
                </span>
              </li>
            ))}
        </ul>
      </section>

      <section>
        <h3 className="mb-2 font-semibold" style={{ fontSize: 'var(--text-section-title)' }}>Payments</h3>
        {inv.payments.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--light-border)] p-4 text-center text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
            Nothing paid against this invoice yet.
          </p>
        ) : (
          <ul className="space-y-2">
            {inv.payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between rounded-xl border border-[var(--light-border)] px-3 py-2.5" style={{ fontSize: 'var(--text-small)' }}>
                <span>
                  <span className="font-medium">{formatDate(p.paidAt)}</span>
                  <span className="ml-2 text-[var(--light-text-muted)]">{p.channel.replace('_', ' ').toLowerCase()}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="tabular-money font-medium text-emerald-600">{naira(p.amount)}</span>
                  {p.receipt && (
                    <TransitionLink href={`/dashboard/school/bursary/receipts/${p.receipt.id}`} className="inline-flex items-center gap-1 text-[var(--agora-blue)]">
                      <ReceiptIcon className="h-3.5 w-3.5" /> {p.receipt.number}
                    </TransitionLink>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {inv.status === 'VOID' && inv.voidReason && (
        <p className="rounded-xl bg-slate-100 p-3 text-slate-600" style={{ fontSize: 'var(--text-small)' }}>
          Voided: {inv.voidReason}
        </p>
      )}

      <RecordPaymentModal isOpen={paying} onClose={() => setPaying(false)} student={inv.student} invoiceId={inv.id} />
    </div>
  );
}

function ActionTile({ icon: Icon, label, onClick, primary, active, disabled }: { icon: typeof Wallet; label: string; onClick: () => void; primary?: boolean; active?: boolean; disabled?: boolean }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      disabled={disabled}
      title={disabled ? 'Has payments — reverse them first' : undefined}
      className={cn(
        'flex w-full flex-col items-center gap-1 rounded-xl border px-2 py-3 font-medium transition disabled:cursor-not-allowed disabled:opacity-40',
        primary
          ? 'border-[var(--agora-blue)] bg-[var(--agora-blue)] text-white hover:brightness-110'
          : active
            ? 'border-[var(--agora-blue)] bg-[color-mix(in_srgb,var(--agora-blue)_8%,white)] text-[var(--agora-blue)]'
            : 'border-[var(--light-border)] bg-white hover:border-slate-300',
      )}
      style={{ fontSize: 'var(--text-tiny)' }}
    >
      <Icon className="h-4 w-4" />
      {label}
    </motion.button>
  );
}

const slide = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: 'auto' },
  exit: { opacity: 0, height: 0 },
  transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] },
};

function AdjustForm({ invoiceId, balance, onDone, schoolbudLine }: { invoiceId: string; balance: number; onDone: () => void; schoolbudLine?: string }) {
  const [type, setType] = useState<AdjustmentType>('DISCOUNT');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [request, { isLoading }] = useRequestAdjustmentMutation();
  const n = Number(amount.replace(/,/g, '')) || 0;
  const reduces = type !== 'PENALTY';
  const tooBig = reduces && n > balance;

  return (
    <motion.div {...slide} className="overflow-hidden">
      <div className="space-y-3 rounded-xl border border-[var(--light-border)] bg-[var(--light-surface)] p-4">
        <div className="flex flex-wrap gap-1.5">
          {ADJ_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setType(t.value)}
              className={cn(
                'rounded-full border px-2.5 py-1 font-medium transition',
                type === t.value ? 'border-[var(--agora-blue)] bg-[var(--agora-blue)] text-white' : 'border-[var(--light-border)] bg-white',
              )}
              style={{ fontSize: 'var(--text-tiny)' }}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{ADJ_TYPES.find((t) => t.value === type)?.hint}</p>
        <div className="grid grid-cols-[140px_1fr] gap-2">
          <Field label="Amount">
            <input
              inputMode="decimal"
              className={cn(inputCls, 'tabular-money')}
              value={amount}
              onChange={(e) => {
                const v = e.target.value.replace(/[^\d]/g, '');
                setAmount(v ? Number(v).toLocaleString('en-NG') : '');
              }}
              placeholder="0"
            />
          </Field>
          <Field label="Reason">
            <input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Second child discount (10%)" />
          </Field>
        </div>
        {reduces && balance > 0 && (
          <div className="flex gap-1.5">
            {[10, 25, 50, 100].map((pct) => (
              <button key={pct} type="button" onClick={() => setAmount(Math.round((balance * pct) / 100).toLocaleString('en-NG'))} className="rounded-md bg-white px-2 py-0.5 text-[var(--light-text-muted)] ring-1 ring-[var(--light-border)] hover:text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-tiny)' }}>
                {pct}%
              </button>
            ))}
          </div>
        )}
        {tooBig && <p className="text-rose-600" style={{ fontSize: 'var(--text-tiny)' }}>Cannot be more than the balance ({naira(balance)}).</p>}
        {schoolbudLine && reduces && n > 0 && (
          <p className="rounded-lg bg-slate-50 p-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            This bill has the Schoolbud line ({schoolbudLine}). If this covers it, Schoolbud still bills the school for this student.
          </p>
        )}
        <div className="flex items-center justify-between gap-2">
          <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>Someone else with Bursary full control must approve it.</p>
          <Button
            size="sm"
            variant="primary"
            isLoading={isLoading}
            disabled={n <= 0 || reason.trim().length < 3 || tooBig}
            onClick={async () => {
              try {
                await request({ invoiceId, type, amount: n, reason: reason.trim() }).unwrap();
                toast.success('Sent for approval');
                onDone();
              } catch (e) {
                toast.error(bursaryError(e));
              }
            }}
          >
            Request
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

function VoidForm({ invoiceId, onDone }: { invoiceId: string; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [voidInvoice, { isLoading }] = useVoidInvoiceMutation();
  return (
    <motion.div {...slide} className="overflow-hidden">
      <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50/60 p-4">
        <p className="font-medium text-rose-800" style={{ fontSize: 'var(--text-small)' }}>Void this invoice?</p>
        <p className="text-rose-700/80" style={{ fontSize: 'var(--text-tiny)' }}>The student will no longer owe it. This is recorded and cannot be undone.</p>
        <input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (e.g. billed to the wrong class)" />
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
          <Button
            size="sm"
            variant="danger"
            isLoading={isLoading}
            disabled={reason.trim().length < 3}
            onClick={async () => {
              try {
                await voidInvoice({ id: invoiceId, reason: reason.trim() }).unwrap();
                toast.success('Invoice voided');
                onDone();
              } catch (e) {
                toast.error(bursaryError(e));
              }
            }}
          >
            Void invoice
          </Button>
        </div>
      </div>
    </motion.div>
  );
}
