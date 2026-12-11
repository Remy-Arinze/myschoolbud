'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { BadgeCheck, CircleAlert, FileText, Receipt as ReceiptIcon, UserX, Wallet } from 'lucide-react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import { Button } from '@/components/ui/Button';
import { PageTransition, TransitionLink } from '@/components/ui/PageTransition';
import { cn } from '@/lib/utils';
import { useGetStudentAccountQuery } from '@/lib/store/api/bursaryApi';
import { AnimatedMoney, Avatar, BursaryShell, EmptyState, FilterChips, Panel, ProgressBar, StatusPill, formatDate, listVariants, naira, rowVariants } from '@/components/bursary/kit';
import { RecordPaymentModal } from '@/components/bursary/RecordPaymentModal';
import { InvoiceDrawer } from '@/components/bursary/InvoiceDrawer';

type View = 'invoices' | 'payments' | 'statement';

export default function StudentAccountPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, isError } = useGetStudentAccountQuery(id);
  const [view, setView] = useState<View>('invoices');
  const [paying, setPaying] = useState(false);
  const [openInvoice, setOpenInvoice] = useState<string | null>(null);
  const a = data?.data;

  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PageTransition>
        <BursaryShell
          back={{ href: '/dashboard/school/bursary/invoices', label: 'Invoices' }}
          title={a ? a.student.name : 'Student account'}
          subtitle={a ? [a.student.className, a.student.publicId].filter(Boolean).join(' · ') : undefined}
          actions={
            a && (
              <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.WRITE}>
                <Button variant="primary" size="sm" onClick={() => setPaying(true)}>
                  <Wallet className="mr-1 h-4 w-4" /> Record payment
                </Button>
              </PermissionGate>
            )
          }
        >
          {isLoading ? (
            <div className="space-y-4">
              <div className="h-40 animate-pulse rounded-2xl bg-[var(--light-surface)]" />
              <div className="h-80 animate-pulse rounded-2xl bg-[var(--light-surface)]" />
            </div>
          ) : isError || !a ? (
            <EmptyState icon={UserX} title="Student not found in this school" />
          ) : (
            <div className="space-y-5">
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[var(--agora-text)] via-[#06306a] to-[#0b4aa0] p-6 text-white"
                >
                  <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
                  <div className="relative flex items-center gap-3">
                    <Avatar name={a.student.name} image={a.student.profileImage} size={48} />
                    <div>
                      <p className="font-semibold">{a.student.name}</p>
                      <p className="opacity-70" style={{ fontSize: 'var(--text-tiny)' }}>{a.student.className ?? 'No class'}</p>
                    </div>
                  </div>
                  <p className="relative mt-6 opacity-70" style={{ fontSize: 'var(--text-small)' }}>{a.balance < 0 ? 'In credit' : 'Owes the school'}</p>
                  <p className="relative text-4xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
                    <AnimatedMoney value={Math.abs(a.balance)} />
                  </p>
                  <p className="relative mt-1 opacity-70" style={{ fontSize: 'var(--text-tiny)' }}>
                    {a.invoices.filter((i) => i.balance > 0).length} open invoice(s) · last receipt {a.clearance.lastReceiptNumber ?? '—'}
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.06 }}
                  className={cn(
                    'flex flex-col justify-between rounded-2xl border p-6',
                    a.clearance.cleared ? 'border-emerald-200 bg-gradient-to-br from-emerald-50 to-white' : 'border-amber-200 bg-gradient-to-br from-amber-50 to-white',
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span className={cn('grid h-11 w-11 place-items-center rounded-xl', a.clearance.cleared ? 'bg-emerald-500 text-white' : 'bg-amber-400 text-white')}>
                      {a.clearance.cleared ? <BadgeCheck className="h-6 w-6" /> : <CircleAlert className="h-6 w-6" />}
                    </span>
                    <div>
                      <p className="font-semibold" style={{ fontSize: 'var(--text-card-title)' }}>{a.clearance.cleared ? 'Financially cleared' : 'Not cleared'}</p>
                      <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>For transfers, results and final-year clearance</p>
                    </div>
                  </div>
                  <p className="mt-4 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                    {a.clearance.cleared
                      ? 'No required fees are outstanding. Optional items do not block clearance.'
                      : `${naira(a.clearance.clearanceRelevantBalance)} in required fees is still unpaid.`}
                  </p>
                </motion.div>
              </div>

              <FilterChips
                layoutId="account-view"
                value={view}
                onChange={setView}
                options={[
                  { value: 'invoices', label: 'Invoices', count: a.invoices.filter((i) => i.balance > 0).length },
                  { value: 'payments', label: 'Payments' },
                  { value: 'statement', label: 'Statement' },
                ]}
              />

              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={view} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
                  {view === 'invoices' && (
                    a.invoices.length === 0 ? (
                      <EmptyState icon={FileText} title="No invoices" body="This student has not been billed yet." />
                    ) : (
                      <motion.div variants={listVariants} initial="hidden" animate="show" className="grid gap-3 md:grid-cols-2">
                        {a.invoices.map((inv) => (
                          <motion.button
                            key={inv.id}
                            variants={rowVariants}
                            type="button"
                            onClick={() => setOpenInvoice(inv.id)}
                            className="rounded-xl border border-[var(--light-border)] bg-[var(--light-surface)] p-4 text-left transition hover:-translate-y-0.5 hover:bg-white hover:shadow-md"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate font-semibold" style={{ fontSize: 'var(--text-body)' }}>{inv.title}</p>
                                <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{inv.number} · due {formatDate(inv.dueDate)}</p>
                              </div>
                              <StatusPill status={inv.status} overdue={inv.overdue} />
                            </div>
                            <div className="mt-3 flex items-end justify-between" style={{ fontSize: 'var(--text-small)' }}>
                              <span className="text-[var(--light-text-muted)]">{naira(inv.amountPaid)} of {naira(inv.total)}</span>
                              <span className="tabular-money font-semibold">{inv.balance > 0 ? `${naira(inv.balance)} left` : 'Settled'}</span>
                            </div>
                            <ProgressBar className="mt-2" value={inv.total ? (inv.amountPaid / inv.total) * 100 : 100} tone={inv.balance <= 0 ? 'green' : inv.overdue ? 'rose' : 'blue'} />
                            {inv.pendingAdjustments > 0 && (
                              <p className="mt-2 text-amber-700" style={{ fontSize: 'var(--text-tiny)' }}>{inv.pendingAdjustments} adjustment awaiting approval</p>
                            )}
                          </motion.button>
                        ))}
                      </motion.div>
                    )
                  )}

                  {view === 'payments' && (
                    <Panel bodyClassName="p-0">
                      {a.payments.length === 0 ? (
                        <EmptyState icon={Wallet} title="No payments yet" />
                      ) : (
                        <ul className="divide-y divide-[var(--light-border)]">
                          {a.payments.map((p) => (
                            <li key={p.id} className="flex items-center gap-3 px-4 py-3" style={{ fontSize: 'var(--text-small)' }}>
                              <span className="flex-1">
                                <span className="font-medium">{formatDate(p.paidAt)}</span>
                                <span className="ml-2 text-[var(--light-text-muted)]">{p.channel.replace('_', ' ').toLowerCase()}{p.reference && ` · ${p.reference}`}</span>
                              </span>
                              <StatusPill status={p.status} />
                              <span className="tabular-money w-28 text-right font-semibold">{naira(p.amount)}</span>
                              {p.receipt ? (
                                <TransitionLink href={`/dashboard/school/bursary/receipts/${p.receipt.id}`} className="inline-flex w-36 items-center justify-end gap-1 text-[var(--agora-blue)]">
                                  <ReceiptIcon className="h-3.5 w-3.5" /> {p.receipt.number}
                                </TransitionLink>
                              ) : (
                                <span className="w-36" />
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </Panel>
                  )}

                  {view === 'statement' && (
                    <Panel bodyClassName="p-0 overflow-x-auto">
                      <table className="w-full min-w-[640px]" style={{ fontSize: 'var(--text-small)' }}>
                        <thead className="text-left text-[var(--light-text-muted)]">
                          <tr className="border-b border-[var(--light-border)]">
                            <th className="px-4 py-2 font-medium">Date</th>
                            <th className="px-4 py-2 font-medium">Details</th>
                            <th className="px-4 py-2 text-right font-medium">Charged</th>
                            <th className="px-4 py-2 text-right font-medium">Paid / credited</th>
                            <th className="px-4 py-2 text-right font-medium">Balance</th>
                          </tr>
                        </thead>
                        <tbody>
                          {a.statement.map((e) => (
                            <tr key={e.id} className="border-b border-[var(--light-border)] last:border-0">
                              <td className="whitespace-nowrap px-4 py-2.5 text-[var(--light-text-muted)]">{formatDate(e.date)}</td>
                              <td className="px-4 py-2.5">{e.description}</td>
                              <td className="tabular-money px-4 py-2.5 text-right">{e.debit ? naira(e.debit) : ''}</td>
                              <td className="tabular-money px-4 py-2.5 text-right text-emerald-600">{e.credit ? naira(e.credit) : ''}</td>
                              <td className="tabular-money px-4 py-2.5 text-right font-medium">{naira(e.balance)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </Panel>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          )}
        </BursaryShell>
        {a && <RecordPaymentModal isOpen={paying} onClose={() => setPaying(false)} student={a.student} />}
        <InvoiceDrawer invoiceId={openInvoice} onClose={() => setOpenInvoice(null)} />
      </PageTransition>
    </ProtectedRoute>
  );
}
