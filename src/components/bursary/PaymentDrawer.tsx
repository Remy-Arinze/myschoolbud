'use client';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '@/lib/store/store';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Check, ExternalLink, FileText, Receipt as ReceiptIcon, RotateCcw, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { TransitionLink } from '@/components/ui/PageTransition';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import { bursaryError, useConfirmPaymentMutation, useGetBursaryPaymentQuery, useRejectPaymentMutation, useReversePaymentMutation } from '@/lib/store/api/bursaryApi';
import { Drawer } from './Drawer';
import { Avatar, StatusPill, formatDate, naira } from './kit';
import { inputCls } from './RecordPaymentModal';

export function PaymentDrawer({ paymentId, onClose }: { paymentId: string | null; onClose: () => void }) {
  return (
    <Drawer open={!!paymentId} onClose={onClose} title="Payment">
      {paymentId && <PaymentBody id={paymentId} onClose={onClose} />}
    </Drawer>
  );
}

export function ProofPreview({ url, className }: { url: string; className?: string }) {
  const isPdf = /\.pdf($|\?)/i.test(url) || url.includes('/raw/');
  if (isPdf) {
    return (
      <a href={url} target="_blank" rel="noreferrer" className={`flex items-center gap-3 rounded-xl border border-[var(--light-border)] bg-white p-4 hover:border-[var(--agora-blue)] ${className ?? ''}`}>
        <FileText className="h-8 w-8 text-rose-500" />
        <span className="flex-1 font-medium" style={{ fontSize: 'var(--text-small)' }}>Open PDF proof</span>
        <ExternalLink className="h-4 w-4 text-[var(--light-text-muted)]" />
      </a>
    );
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" className={`group relative block overflow-hidden rounded-xl border border-[var(--light-border)] bg-slate-50 ${className ?? ''}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="Payment proof" className="max-h-80 w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]" />
      <span className="absolute right-2 top-2 rounded-md bg-white/90 px-2 py-1 opacity-0 shadow transition group-hover:opacity-100" style={{ fontSize: 'var(--text-tiny)' }}>
        Open full size
      </span>
    </a>
  );
}

function PaymentBody({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, isLoading } = useGetBursaryPaymentQuery(id);
  const [confirm, { isLoading: confirming }] = useConfirmPaymentMutation();
  const [reject, { isLoading: rejecting }] = useRejectPaymentMutation();
  const [reverse, { isLoading: reversing }] = useReversePaymentMutation();
  const [mode, setMode] = useState<null | 'reject' | 'reverse'>(null);
  const [reason, setReason] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const me = useSelector((s: RootState) => s.auth.user?.id);
  const p = data?.data;

  if (isLoading || !p) return <div className="m-5 h-64 animate-pulse rounded-xl bg-[var(--light-card)]" />;

  const run = async (fn: () => Promise<unknown>, msg: string) => {
    try {
      await fn();
      toast.success(msg);
      setMode(null);
      setReason('');
    } catch (e) {
      toast.error(bursaryError(e));
    }
  };

  return (
    <div className="space-y-5 p-5">
      <div className="text-center">
        <p className="tabular-money text-3xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>{naira(p.amount)}</p>
        <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
          {p.channelLabel} · {formatDate(p.paidAt)}
        </p>
        <div className="mt-2 flex justify-center">
          <StatusPill status={p.status} />
        </div>
      </div>

      <TransitionLink href={`/dashboard/school/bursary/students/${p.student.id}`} className="flex items-center gap-3 rounded-xl border border-[var(--light-border)] p-3 transition hover:border-[var(--agora-blue)]">
        <Avatar name={p.student.name} image={p.student.profileImage} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium" style={{ fontSize: 'var(--text-body)' }}>{p.student.name}</span>
          <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{p.student.className ?? p.student.publicId}</span>
        </span>
        <span className="text-right" style={{ fontSize: 'var(--text-tiny)' }}>
          <span className="block text-[var(--light-text-muted)]">Balance</span>
          <span className={`tabular-money font-semibold ${p.accountBalance > 0 ? 'text-rose-600' : 'text-emerald-600'}`} style={{ fontSize: 'var(--text-small)' }}>{naira(p.accountBalance)}</span>
        </span>
      </TransitionLink>

      <dl className="grid grid-cols-2 gap-3 rounded-xl bg-[var(--light-surface)] p-4" style={{ fontSize: 'var(--text-small)' }}>
        <Item label="Reference" value={p.reference} />
        <Item label="Paid by" value={p.payerName} />
        <Item label="Recorded by" value={p.recordedByRole === 'STUDENT' ? 'Student (proof upload)' : 'Bursary'} />
        <Item label="Submitted" value={formatDate(p.createdAt)} />
        {p.narration && <Item label="Note" value={p.narration} wide />}
        {p.rejectionReason && <Item label="Rejected because" value={p.rejectionReason} wide />}
        {p.reversalReason && <Item label="Reversed because" value={p.reversalReason} wide />}
      </dl>

      {p.proofUrl && <ProofPreview url={p.proofUrl} />}

      {p.allocations.length > 0 && (
        <section>
          <h3 className="mb-2 font-semibold" style={{ fontSize: 'var(--text-section-title)' }}>Applied to</h3>
          <ul className="divide-y divide-[var(--light-border)] rounded-xl border border-[var(--light-border)]">
            {p.allocations.map((a) => (
              <li key={a.id} className="flex justify-between px-3 py-2" style={{ fontSize: 'var(--text-small)' }}>
                <span>
                  {a.description} <span className="text-[var(--light-text-muted)]">· {a.invoiceNumber}</span>
                </span>
                <span className="tabular-money">{naira(a.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {p.receipt && (
        <TransitionLink href={`/dashboard/school/bursary/receipts/${p.receipt.id}`} onClick={onClose} className="flex items-center justify-between rounded-xl bg-emerald-50 px-4 py-3 text-emerald-800 transition hover:bg-emerald-100">
          <span className="flex items-center gap-2 font-medium" style={{ fontSize: 'var(--text-small)' }}>
            <ReceiptIcon className="h-4 w-4" /> Receipt {p.receipt.number}
            {p.receipt.voided && ' (void)'}
          </span>
          <span style={{ fontSize: 'var(--text-tiny)' }}>View →</span>
        </TransitionLink>
      )}

      {p.status === 'PENDING' && (
        <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.WRITE}>
          <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
            {p.possibleDuplicate && (
              <div className="flex gap-2 rounded-lg border border-amber-300 bg-amber-100/70 p-3 text-amber-900" style={{ fontSize: 'var(--text-small)' }}>
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  <span className="font-semibold">This may be a payment you already have.</span>{' '}
                  {p.possibleDuplicate.reason === 'SAME_REFERENCE'
                    ? `Another payment has the same reference${p.possibleDuplicate.reference ? ` (${p.possibleDuplicate.reference})` : ''}`
                    : 'This student has another payment of the same amount within a day of this one'}
                  : {naira(p.possibleDuplicate.amount)} paid {formatDate(p.possibleDuplicate.paidAt, { day: 'numeric', month: 'short' })},{' '}
                  {p.possibleDuplicate.status === 'PENDING'
                    ? 'also waiting for review'
                    : p.possibleDuplicate.receiptNumber
                      ? `already confirmed on receipt ${p.possibleDuplicate.receiptNumber}`
                      : 'already confirmed'}
                  . Check your bank statement before confirming.
                </p>
              </div>
            )}
            {p.twoPersonCheck && (
              <p className="rounded-lg bg-white/70 px-3 py-2 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
                {p.firstCheck
                  ? p.firstCheck.userId === me
                    ? 'You did the first check. A different person needs to confirm it before the receipt goes out.'
                    : `${p.firstCheck.name} checked this on ${formatDate(p.firstCheck.at, { day: 'numeric', month: 'short' })}. You're the second check.`
                  : 'Your school asks two different people to confirm this proof. You can do the first check.'}
              </p>
            )}
            <p className="font-medium" style={{ fontSize: 'var(--text-small)' }}>Did this money reach the school account?</p>
            {p.openInvoices.length > 1 && (
              <select className={inputCls} value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)}>
                <option value="">Apply to the oldest fees first</option>
                {p.openInvoices.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.number} · {i.title} · {naira(i.balance)} left
                  </option>
                ))}
              </select>
            )}
            <AnimatePresence>
              {mode === 'reject' && (
                <motion.input
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  autoFocus
                  className={inputCls}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Why? The student will see this (e.g. not found on statement)"
                />
              )}
            </AnimatePresence>
            <div className="flex justify-end gap-2">
              {mode === 'reject' ? (
                <>
                  <Button size="sm" variant="ghost" onClick={() => setMode(null)}>Cancel</Button>
                  <Button size="sm" variant="danger" isLoading={rejecting} disabled={reason.trim().length < 3} onClick={() => run(() => reject({ id: p.id, reason: reason.trim() }).unwrap(), 'Rejected — the student has been told why')}>
                    Reject
                  </Button>
                </>
              ) : (
                <>
                  <Button size="sm" variant="outline" onClick={() => setMode('reject')}>
                    <X className="mr-1 h-4 w-4" /> Not received
                  </Button>
                  {p.twoPersonCheck && p.firstCheck?.userId === me ? (
                    <Button size="sm" variant="primary" disabled title="A different person has to confirm it">
                      <Check className="mr-1 h-4 w-4" /> Waiting for a second person
                    </Button>
                  ) : p.twoPersonCheck && !p.firstCheck ? (
                    <Button
                      size="sm"
                      variant="primary"
                      isLoading={confirming}
                      onClick={() => run(() => confirm({ id: p.id, invoiceId: invoiceId || undefined }).unwrap(), 'Checked. Someone else now confirms it and the receipt goes out.')}
                    >
                      <Check className="mr-1 h-4 w-4" /> Mark as checked (1 of 2)
                    </Button>
                  ) : (
                    <Button size="sm" variant="primary" isLoading={confirming} onClick={() => run(() => confirm({ id: p.id, invoiceId: invoiceId || undefined }).unwrap(), 'Confirmed — receipt issued')}>
                      <Check className="mr-1 h-4 w-4" /> {p.firstCheck ? 'Confirm (2 of 2) & issue receipt' : 'Confirm & issue receipt'}
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        </PermissionGate>
      )}

      {p.status === 'CONFIRMED' && p.collectedBy === 'EXTERNAL' && (
        <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.ADMIN}>
          {mode === 'reverse' ? (
            <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50/60 p-4">
              <p className="font-medium text-rose-800" style={{ fontSize: 'var(--text-small)' }}>Reverse this payment?</p>
              <p className="text-rose-700/80" style={{ fontSize: 'var(--text-tiny)' }}>The receipt is voided and the amount goes back onto the student’s balance. History is kept.</p>
              <input autoFocus className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (e.g. recorded against the wrong student)" />
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setMode(null)}>Cancel</Button>
                <Button size="sm" variant="danger" isLoading={reversing} disabled={reason.trim().length < 3} onClick={() => run(() => reverse({ id: p.id, reason: reason.trim() }).unwrap(), 'Payment reversed')}>
                  Reverse payment
                </Button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setMode('reverse')} className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-[var(--light-text-muted)] transition hover:bg-rose-50 hover:text-rose-700" style={{ fontSize: 'var(--text-small)' }}>
              <RotateCcw className="h-4 w-4" /> Reverse this payment
            </button>
          )}
        </PermissionGate>
      )}
    </div>
  );
}

function Item({ label, value, wide }: { label: string; value?: string | null; wide?: boolean }) {
  return (
    <div className={wide ? 'col-span-2' : undefined}>
      <dt className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{label}</dt>
      <dd className="break-words font-medium">{value || '—'}</dd>
    </div>
  );
}
