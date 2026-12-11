'use client';

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Banknote, Building2, CheckCircle2, CreditCard, Landmark, Search, Smartphone, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import {
  PaymentChannel,
  PaymentDetail,
  StudentRef,
  bursaryError,
  useGetStudentAccountQuery,
  useRecordPaymentMutation,
  useSearchBursaryStudentsQuery,
} from '@/lib/store/api/bursaryApi';
import { Avatar, naira, localDay, paidAtIso } from './kit';
import { TransitionLink } from '@/components/ui/PageTransition';

const CHANNELS: Array<{ value: PaymentChannel; label: string; icon: typeof Banknote }> = [
  { value: 'BANK_TRANSFER', label: 'Transfer', icon: Landmark },
  { value: 'CASH', label: 'Cash', icon: Banknote },
  { value: 'POS', label: 'POS', icon: CreditCard },
  { value: 'REMITA', label: 'Remita', icon: Building2 },
  { value: 'OTHER', label: 'Other', icon: Smartphone },
];

const today = () => localDay();

export function RecordPaymentModal({
  isOpen,
  onClose,
  student: preset,
  invoiceId,
}: {
  isOpen: boolean;
  onClose: () => void;
  student?: StudentRef | null;
  invoiceId?: string;
}) {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [student, setStudent] = useState<StudentRef | null>(preset ?? null);
  const [amount, setAmount] = useState('');
  const [channel, setChannel] = useState<PaymentChannel>('BANK_TRANSFER');
  const [paidAt, setPaidAt] = useState(today());
  const [reference, setReference] = useState('');
  const [payerName, setPayerName] = useState('');
  const [done, setDone] = useState<PaymentDetail | null>(null);

  const [record, { isLoading }] = useRecordPaymentMutation();

  useEffect(() => {
    if (!isOpen) return;
    setStudent(preset ?? null);
    setDone(null);
    setAmount('');
    setReference('');
    setPayerName('');
    setQuery('');
    setPaidAt(today());
    // Only reset when the modal opens or the student changes — not when a refetch hands us a new object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, preset?.id]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(t);
  }, [query]);

  const { data: results, isFetching } = useSearchBursaryStudentsQuery(debounced, { skip: debounced.length < 2 || !!student });
  const { data: account } = useGetStudentAccountQuery(student?.id ?? '', { skip: !student });
  const balance = account?.data?.balance ?? 0;
  const openInvoices = useMemo(() => (account?.data?.invoices ?? []).filter((i) => i.balance > 0), [account]);

  const amountNum = Number(amount.replace(/,/g, ''));
  const valid = !!student && amountNum > 0 && !!paidAt && (channel === 'CASH' || reference.trim().length > 0 || channel === 'OTHER');

  const submit = async () => {
    if (!student || !valid) return;
    try {
      const res = await record({
        studentId: student.id,
        amount: amountNum,
        channel,
        paidAt: paidAtIso(paidAt),
        reference: reference.trim() || undefined,
        payerName: payerName.trim() || undefined,
        invoiceId,
      }).unwrap();
      setDone(res.data);
    } catch (err) {
      toast.error(bursaryError(err, 'Could not record this payment'));
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={done ? undefined : 'Record a payment'} hideHeader={!!done} size="lg">
      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.div
            key="done"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center px-4 py-8 text-center"
          >
            <motion.div
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.05 }}
              className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/50"
            >
              <CheckCircle2 className="h-9 w-9" />
            </motion.div>
            <h3 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>
              {naira(done.amount)} received
            </h3>
            <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
              From {done.student.name}. Receipt {done.receipt?.number} has been issued.
              <br />
              New balance: <strong className="tabular-money">{naira(done.accountBalance)}</strong>
              {done.accountBalance < 0 && ' (in credit)'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {done.receipt && (
                <TransitionLink href={`/dashboard/school/bursary/receipts/${done.receipt.id}`} onClick={onClose}>
                  <Button variant="primary">View receipt</Button>
                </TransitionLink>
              )}
              <Button
                variant="outline"
                onClick={() => {
                  setDone(null);
                  setAmount('');
                  setReference('');
                  if (!preset) setStudent(null);
                }}
              >
                Record another
              </Button>
              <Button variant="ghost" onClick={onClose}>
                Close
              </Button>
            </div>
          </motion.div>
        ) : (
          <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-5">
            {/* Student */}
            <div>
              <label className="mb-1.5 block font-medium" style={{ fontSize: 'var(--text-small)' }}>
                Student
              </label>
              {student ? (
                <div className="flex items-center gap-3 rounded-xl border border-[var(--light-border)] bg-[var(--light-surface)] p-3">
                  <Avatar name={student.name} image={student.profileImage} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium" style={{ fontSize: 'var(--text-body)' }}>
                      {student.name}
                    </p>
                    <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                      {[student.className, student.publicId].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                      Balance
                    </p>
                    <p className={cn('tabular-money font-semibold', balance > 0 ? 'text-rose-600' : 'text-emerald-600')} style={{ fontSize: 'var(--text-body)' }}>
                      {naira(balance)}
                    </p>
                  </div>
                  {!preset && (
                    <button type="button" onClick={() => setStudent(null)} className="rounded-md p-1 text-[var(--light-text-muted)] hover:bg-[var(--light-hover)]" aria-label="Change student">
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ) : (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--light-text-muted)]" />
                  <input
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search by name or student ID"
                    className="w-full rounded-xl border border-[var(--light-border)] bg-white py-2.5 pl-9 pr-3 outline-none transition focus:border-[var(--agora-blue)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--agora-blue)_15%,transparent)]"
                    style={{ fontSize: 'var(--text-body)' }}
                  />
                  <AnimatePresence>
                    {debounced.length >= 2 && (
                      <motion.ul
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-[var(--light-border)] bg-white p-1 shadow-xl"
                      >
                        {isFetching && <li className="px-3 py-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>Searching…</li>}
                        {!isFetching && (results?.data ?? []).length === 0 && (
                          <li className="px-3 py-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                            No students match “{debounced}”.
                          </li>
                        )}
                        {(results?.data ?? []).map((s) => (
                          <li key={s.id}>
                            <button
                              type="button"
                              onClick={() => setStudent(s)}
                              className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-[var(--light-hover)]"
                            >
                              <Avatar name={s.name} image={s.profileImage} size={30} />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-medium" style={{ fontSize: 'var(--text-body)' }}>{s.name}</span>
                                <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                                  {[s.className, s.publicId].filter(Boolean).join(' · ')}
                                </span>
                              </span>
                              <span className={cn('tabular-money', s.balance > 0 ? 'text-rose-600' : 'text-emerald-600')} style={{ fontSize: 'var(--text-small)' }}>
                                {naira(s.balance)}
                              </span>
                            </button>
                          </li>
                        ))}
                      </motion.ul>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>

            {/* Amount */}
            <div>
              <label className="mb-1.5 block font-medium" style={{ fontSize: 'var(--text-small)' }}>
                Amount received
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl font-semibold text-[var(--light-text-muted)]">₦</span>
                <input
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^\d.]/g, '');
                    const [whole, frac] = raw.split('.');
                    const pretty = whole ? Number(whole).toLocaleString('en-NG') : '';
                    setAmount(frac !== undefined ? `${pretty}.${frac.slice(0, 2)}` : pretty);
                  }}
                  placeholder="0"
                  className="tabular-money w-full rounded-xl border border-[var(--light-border)] bg-white py-3 pl-10 pr-3 text-2xl font-semibold outline-none transition focus:border-[var(--agora-blue)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--agora-blue)_15%,transparent)]"
                  style={{ fontFamily: 'var(--font-heading)' }}
                />
              </div>
              {student && balance > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <QuickAmount label={`Full balance · ${naira(balance)}`} onClick={() => setAmount(balance.toLocaleString('en-NG'))} />
                  {openInvoices.slice(0, 2).map((inv) => (
                    <QuickAmount key={inv.id} label={`${inv.number} · ${naira(inv.balance)}`} onClick={() => setAmount(inv.balance.toLocaleString('en-NG'))} />
                  ))}
                </div>
              )}
              {student && amountNum > 0 && balance > 0 && amountNum > balance && (
                <p className="mt-1.5 text-amber-700" style={{ fontSize: 'var(--text-tiny)' }}>
                  {naira(amountNum - balance)} more than owed — the extra will sit as credit on the student’s account.
                </p>
              )}
            </div>

            {/* Channel */}
            <div>
              <label className="mb-1.5 block font-medium" style={{ fontSize: 'var(--text-small)' }}>
                How was it paid?
              </label>
              <div className="grid grid-cols-5 gap-2">
                {CHANNELS.map((c) => {
                  const active = channel === c.value;
                  return (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setChannel(c.value)}
                      className={cn(
                        'relative flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 transition',
                        active
                          ? 'border-[var(--agora-blue)] bg-[color-mix(in_srgb,var(--agora-blue)_8%,white)] text-[var(--agora-blue)]'
                          : 'border-[var(--light-border)] bg-white text-[var(--light-text-muted)] hover:border-slate-300',
                      )}
                    >
                      <c.icon className="h-4 w-4" />
                      <span className="font-medium" style={{ fontSize: 'var(--text-tiny)' }}>{c.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Date paid">
                <input type="date" value={paidAt} max={today()} onChange={(e) => setPaidAt(e.target.value)} className={inputCls} />
              </Field>
              <Field label={channel === 'CASH' ? 'Reference (optional)' : 'Reference / teller no.'}>
                <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder={channel === 'REMITA' ? 'RRR' : 'e.g. FT2412…'} className={inputCls} />
              </Field>
              <Field label="Paid by (optional)" className="sm:col-span-2">
                <input value={payerName} onChange={(e) => setPayerName(e.target.value)} placeholder="Name on the transfer or teller" className={inputCls} />
              </Field>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[var(--light-border)] pt-4">
              <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                A numbered receipt is issued straight away and the oldest fees are cleared first.
              </p>
              <Button variant="primary" onClick={submit} isLoading={isLoading} disabled={!valid}>
                Record {amountNum > 0 ? naira(amountNum) : 'payment'}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  );
}

export const inputCls =
  'w-full rounded-lg border border-[var(--light-border)] bg-white px-3 py-2 outline-none transition focus:border-[var(--agora-blue)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--agora-blue)_15%,transparent)] text-[length:var(--text-body)]';

export function Field({ label, children, className, hint }: { label: string; children: React.ReactNode; className?: string; hint?: string }) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 block font-medium" style={{ fontSize: 'var(--text-small)' }}>
        {label}
      </span>
      {children}
      {hint && (
        <span className="mt-1 block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          {hint}
        </span>
      )}
    </label>
  );
}

function QuickAmount({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border border-[var(--light-border)] bg-white px-2.5 py-1 text-[var(--light-text-muted)] transition hover:border-[var(--agora-blue)] hover:text-[var(--agora-blue)]"
      style={{ fontSize: 'var(--text-tiny)' }}
    >
      {label}
    </button>
  );
}
