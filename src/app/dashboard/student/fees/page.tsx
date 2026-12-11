'use client';

import { Suspense, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BadgeCheck, CalendarClock, ChevronDown, CircleAlert, Clock, CreditCard, EyeOff, Receipt as ReceiptIcon, Upload, Wallet } from 'lucide-react';
import toast from 'react-hot-toast';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Button } from '@/components/ui/Button';
import { PageTransition, TransitionLink } from '@/components/ui/PageTransition';
import { cn } from '@/lib/utils';
import { MyFees, bursaryError, useGetMyFeesQuery, useSetMyOptionalLineMutation } from '@/lib/store/api/bursaryApi';
import { AnimatedMoney, EmptyState, FilterChips, ProgressBar, StatusPill, formatDate, listVariants, naira, relativeDays, rowVariants } from '@/components/bursary/kit';
import { Toggle } from '@/components/bursary/StructureBuilder';
import { UploadProofModal } from '@/components/bursary/UploadProofModal';
import { PayOnlineModal, PaymentReturn } from '@/components/bursary/PayOnline';

type Tab = 'pay' | 'receipts' | 'history';

export default function StudentFeesPage() {
  const { data, isLoading } = useGetMyFeesQuery();
  const f = data?.data;

  return (
    <ProtectedRoute roles={['STUDENT']}>
      <PageTransition>
        <div className="space-y-5 pb-10">
          <div>
            <h1 className="font-semibold tracking-tight" style={{ fontSize: 'var(--text-page-title)', fontFamily: 'var(--font-heading)' }}>Fees</h1>
            <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-page-subtitle)' }}>What you owe, what you’ve paid, and every receipt.</p>
          </div>
          <Suspense fallback={null}>
            <PaymentReturn />
          </Suspense>
          {isLoading ? (
            <div className="space-y-4">
              <div className="h-48 animate-pulse rounded-3xl bg-[var(--light-surface)]" />
              <div className="h-64 animate-pulse rounded-2xl bg-[var(--light-surface)]" />
            </div>
          ) : !f?.visible ? (
            <div className="rounded-2xl border border-[var(--light-border)] bg-[var(--light-surface)]">
              <EmptyState icon={EyeOff} title="Fees aren’t available here yet" body="Your school hasn’t turned on fees for students. Ask the bursary for your balance in the meantime." />
            </div>
          ) : (
            <FeesBody f={f} />
          )}
        </div>
      </PageTransition>
    </ProtectedRoute>
  );
}

function FeesBody({ f }: { f: MyFees }) {
  const [tab, setTab] = useState<Tab>('pay');
  const [uploadFor, setUploadFor] = useState<string | null | undefined>(undefined);
  const [payFor, setPayFor] = useState<string | null | undefined>(undefined);
  const invoices = f.invoices ?? [];
  const payments = f.payments ?? [];
  const open = invoices.filter((i) => i.status === 'ISSUED' || i.status === 'PARTIALLY_PAID');
  const settled = invoices.filter((i) => !(i.status === 'ISSUED' || i.status === 'PARTIALLY_PAID'));
  const receipts = payments.filter((p) => p.receipt);
  const pending = payments.filter((p) => p.status === 'PENDING');
  const balance = f.balance ?? 0;
  const canPayOnline = !!f.onlinePaymentsEnabled && !!f.onlineFeeRule && balance >= 100;
  const paidPct = f.totalBilled ? Math.min(100, ((f.totalPaid ?? 0) / f.totalBilled) * 100) : 0;

  return (
    <>
      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[var(--agora-text)] via-[#06306a] to-[var(--agora-blue)] p-6 text-white sm:p-8"
      >
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-sky-400/20 blur-3xl" />
        <div className="relative grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <p className="opacity-75" style={{ fontSize: 'var(--text-small)' }}>{balance > 0 ? 'You owe' : balance < 0 ? 'You’re in credit' : 'All paid up'}</p>
            <p className="mt-1 text-5xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
              <AnimatedMoney value={Math.abs(balance)} />
            </p>
            {f.nextDue && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 backdrop-blur" style={{ fontSize: 'var(--text-small)' }}>
                <CalendarClock className="h-4 w-4" />
                {naira(f.nextDue.amount)} due {formatDate(f.nextDue.dueDate, { day: 'numeric', month: 'short' })} ({relativeDays(f.nextDue.dueDate)})
              </p>
            )}
            <div className="mt-5 max-w-md">
              <div className="mb-1 flex justify-between opacity-80" style={{ fontSize: 'var(--text-tiny)' }}>
                <span>{naira(f.totalPaid)} paid</span>
                <span>{naira(f.totalBilled)} billed</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/20">
                <motion.div className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-emerald-400" initial={{ width: 0 }} animate={{ width: `${paidPct}%` }} transition={{ duration: 1.1, delay: 0.2, ease: [0.22, 1, 0.36, 1] }} />
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row md:flex-col">
            {open.length > 0 && (
              <>
                {canPayOnline && (
                  <div className="flex flex-col items-stretch">
                    <Button variant="white" onClick={() => setPayFor(null)}>
                      <CreditCard className="mr-1.5 h-4 w-4" /> Pay now
                    </Button>
                    <span className="mt-1 text-center text-white/70" style={{ fontSize: '0.7rem' }}>
                      Card, bank transfer or USSD · receipt straight away
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setUploadFor(null)}
                  className={cn(
                    'inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 transition',
                    canPayOnline ? 'border border-white/30 text-white hover:bg-white/10' : 'bg-white font-medium text-[var(--agora-text)] hover:bg-white/90',
                  )}
                  style={{ fontSize: 'var(--text-small)' }}
                >
                  <Upload className="h-4 w-4" /> {canPayOnline ? 'Paid the school directly?' : 'I’ve paid — send proof'}
                </button>
              </>
            )}
          </div>
        </div>
      </motion.section>

      {/* Clearance + pending */}
      <div className="grid gap-3 sm:grid-cols-2">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className={cn('flex items-center gap-3 rounded-2xl border p-4', f.clearance?.cleared ? 'border-emerald-200 bg-emerald-50/70' : 'border-amber-200 bg-amber-50/70')}
        >
          {f.clearance?.cleared ? <BadgeCheck className="h-6 w-6 text-emerald-600" /> : <CircleAlert className="h-6 w-6 text-amber-600" />}
          <div>
            <p className="font-semibold" style={{ fontSize: 'var(--text-body)' }}>{f.clearance?.cleared ? 'Financially cleared' : 'Not yet cleared'}</p>
            <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
              {f.clearance?.cleared ? 'You’re good for exams, results and clearance.' : `${naira(f.clearance?.clearanceRelevantBalance)} in required fees is still unpaid.`}
            </p>
          </div>
        </motion.div>
        {pending.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="flex items-center gap-3 rounded-2xl border border-[var(--light-border)] bg-[var(--light-surface)] p-4">
            <span className="relative grid h-6 w-6 place-items-center">
              <span className="absolute inset-0 animate-ping rounded-full bg-[var(--agora-blue)] opacity-20" />
              <Clock className="h-5 w-5 text-[var(--agora-blue)]" />
            </span>
            <div>
              <p className="font-semibold" style={{ fontSize: 'var(--text-body)' }}>
                {naira(pending.reduce((a, p) => a + p.amount, 0))} being checked
              </p>
              <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>The bursary is confirming {pending.length} payment{pending.length === 1 ? '' : 's'} you sent.</p>
            </div>
          </motion.div>
        )}
      </div>

      <FilterChips
        layoutId="student-fees-tab"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'pay', label: 'To pay', count: open.length },
          { value: 'receipts', label: 'Receipts' },
          { value: 'history', label: 'History' },
        ]}
      />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
          {tab === 'pay' &&
            (open.length === 0 ? (
              <div className="rounded-2xl border border-[var(--light-border)] bg-[var(--light-surface)]">
                <EmptyState icon={BadgeCheck} title="Nothing to pay right now" body="New fees from your school will show up here." />
              </div>
            ) : (
              <motion.div variants={listVariants} initial="hidden" animate="show" className="space-y-3">
                {open.map((inv) => (
                  <motion.div key={inv.id} variants={rowVariants}>
                    <InvoiceCard inv={inv} onPaid={() => setUploadFor(inv.id)} onPay={canPayOnline && inv.balance >= 100 ? () => setPayFor(inv.id) : undefined} />
                  </motion.div>
                ))}
                {settled.length > 0 && (
                  <p className="pt-2 text-center text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                    {settled.length} settled invoice{settled.length === 1 ? '' : 's'} in History
                  </p>
                )}
              </motion.div>
            ))}

          {tab === 'receipts' &&
            (receipts.length === 0 ? (
              <div className="rounded-2xl border border-[var(--light-border)] bg-[var(--light-surface)]">
                <EmptyState icon={ReceiptIcon} title="No receipts yet" body="Every confirmed payment gets an official receipt you can download and verify." />
              </div>
            ) : (
              <motion.div variants={listVariants} initial="hidden" animate="show" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {receipts.map((p) => (
                  <motion.div key={p.id} variants={rowVariants}>
                    <TransitionLink
                      href={`/dashboard/student/fees/receipts/${p.receipt!.id}`}
                      className="group relative block overflow-hidden rounded-2xl border border-[var(--light-border)] bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-lg"
                    >
                      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[var(--agora-blue)] to-emerald-400" />
                      <div className="flex items-start justify-between">
                        <ReceiptIcon className="h-5 w-5 text-[var(--agora-blue)]" />
                        <span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{p.receipt!.number}</span>
                      </div>
                      <p className="tabular-money mt-3 text-xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>{naira(p.amount)}</p>
                      <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                        {p.channelLabel} · {formatDate(p.paidAt)}
                      </p>
                      <span className="mt-3 inline-block text-[var(--agora-blue)] transition-transform group-hover:translate-x-1" style={{ fontSize: 'var(--text-small)' }}>View & download →</span>
                    </TransitionLink>
                  </motion.div>
                ))}
              </motion.div>
            ))}

          {tab === 'history' && (
            <div className="overflow-hidden rounded-2xl border border-[var(--light-border)] bg-[var(--light-surface)]">
              {payments.length === 0 && settled.length === 0 ? (
                <EmptyState icon={Wallet} title="No history yet" />
              ) : (
                <ul className="divide-y divide-[var(--light-border)]">
                  {payments.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 px-4 py-3" style={{ fontSize: 'var(--text-small)' }}>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{p.channelLabel}</span>
                        <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                          {formatDate(p.paidAt)}
                          {p.reference && ` · ${p.reference}`}
                          {p.status === 'REJECTED' && p.rejectionReason && <span className="text-rose-600"> · {p.rejectionReason}</span>}
                        </span>
                      </span>
                      <StatusPill status={p.status} />
                      <span className="tabular-money w-28 text-right font-semibold">{naira(p.amount)}</span>
                    </li>
                  ))}
                  {settled.map((i) => (
                    <li key={i.id} className="flex items-center gap-3 px-4 py-3" style={{ fontSize: 'var(--text-small)' }}>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{i.title}</span>
                        <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{i.number}</span>
                      </span>
                      <StatusPill status={i.status} />
                      <span className="tabular-money w-28 text-right">{naira(i.total)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <UploadProofModal
        isOpen={uploadFor !== undefined}
        onClose={() => setUploadFor(undefined)}
        invoices={open.map((i) => ({ id: i.id, number: i.number, title: i.title, balance: i.balance }))}
        defaultInvoiceId={uploadFor ?? undefined}
        onlineAvailable={canPayOnline}
        onPayOnline={() => {
          const id = uploadFor ?? null;
          setUploadFor(undefined);
          setPayFor(id);
        }}
      />
      {canPayOnline && (
        <PayOnlineModal
          isOpen={payFor !== undefined}
          onClose={() => setPayFor(undefined)}
          balance={balance}
          feeRule={f.onlineFeeRule!}
          invoices={open.filter((i) => i.balance > 0).map((i) => ({ id: i.id, number: i.number, title: i.title, balance: i.balance }))}
          defaultInvoiceId={payFor}
        />
      )}
    </>
  );
}

function InvoiceCard({ inv, onPaid, onPay }: { inv: NonNullable<MyFees['invoices']>[number]; onPaid: () => void; onPay?: () => void }) {
  const [expanded, setExpanded] = useState(true);
  const [setLine, { isLoading }] = useSetMyOptionalLineMutation();
  const pct = inv.total ? (inv.amountPaid / inv.total) * 100 : 0;
  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--light-border)] bg-white shadow-[0_1px_2px_rgba(2,23,61,0.04)]">
      <button type="button" onClick={() => setExpanded((e) => !e)} className="flex w-full items-center gap-4 p-4 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate font-semibold" style={{ fontSize: 'var(--text-card-title)' }}>{inv.title}</p>
            <StatusPill status={inv.status} overdue={inv.overdue} />
          </div>
          <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            {inv.number} · due {formatDate(inv.dueDate)}
          </p>
          <ProgressBar className="mt-2 max-w-xs" value={pct} tone={inv.overdue ? 'rose' : 'blue'} />
        </div>
        <div className="text-right">
          <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>Left to pay</p>
          <p className="tabular-money text-lg font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>{naira(inv.balance)}</p>
        </div>
        <ChevronDown className={cn('h-4 w-4 text-[var(--light-text-muted)] transition-transform', expanded && 'rotate-180')} />
      </button>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
            <ul className="space-y-1.5 border-t border-[var(--light-border)] bg-[var(--light-surface)] px-4 py-3" style={{ fontSize: 'var(--text-small)' }}>
              {inv.lines.map((l) => (
                <li key={l.id} className={cn('flex items-center justify-between gap-3', !l.accepted && 'text-[var(--light-text-muted)]')}>
                  <span className="flex items-center gap-2">
                    {l.isOptional && (
                      <Toggle
                        on={l.accepted}
                        disabled={isLoading || l.amountPaid > 0}
                        onChange={(v) =>
                          setLine({ invoiceId: inv.id, lineId: l.id, accept: v })
                            .unwrap()
                            .then(() => toast.success(v ? `${l.description} added` : `${l.description} removed`))
                            .catch((e) => toast.error(bursaryError(e)))
                        }
                      />
                    )}
                    <span className={cn(!l.accepted && 'line-through')}>{l.description}</span>
                    {l.isOptional && <span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>optional</span>}
                  </span>
                  <span className="tabular-money">{naira(l.amount)}</span>
                </li>
              ))}
              {inv.adjustments.map((a, i) => (
                <li key={i} className="flex justify-between gap-3 text-emerald-700">
                  <span>{a.label} — {a.reason}</span>
                  <span className="tabular-money">{a.type === 'PENALTY' ? '+' : '−'}{naira(a.amount)}</span>
                </li>
              ))}
              {inv.amountPaid > 0 && (
                <li className="flex justify-between gap-3 border-t border-dashed border-[var(--light-border)] pt-1.5 text-emerald-700">
                  <span>Paid so far</span>
                  <span className="tabular-money">−{naira(inv.amountPaid)}</span>
                </li>
              )}
            </ul>
            <div className="flex justify-end gap-2 border-t border-[var(--light-border)] px-4 py-3">
              <Button size="sm" variant={onPay ? 'ghost' : 'outline'} onClick={onPaid}>
                <Upload className="mr-1 h-4 w-4" /> {onPay ? 'Paid directly' : 'I’ve paid this'}
              </Button>
              {onPay && (
                <Button size="sm" onClick={onPay}>
                  <CreditCard className="mr-1 h-4 w-4" /> Pay {naira(inv.balance)}
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
