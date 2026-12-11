'use client';

import { useBursaryMode } from '@/components/bursary/access';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleDollarSign,
  ClipboardList,
  FileStack,
  Hourglass,
  Layers,
  Plus,
  Receipt as ReceiptIcon,
  Send,
  Wallet,
} from 'lucide-react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import { Button } from '@/components/ui/Button';
import { PageTransition, TransitionLink } from '@/components/ui/PageTransition';
import { useGetBursaryOverviewQuery } from '@/lib/store/api/bursaryApi';
import { Avatar, BursaryShell, EmptyState, Kpi, Panel, ProgressBar, SkeletonRows, formatDate, listVariants, naira, rowVariants } from '@/components/bursary/kit';
import { RecordPaymentModal } from '@/components/bursary/RecordPaymentModal';

export default function BursaryOverviewPage() {
  const { data, isLoading } = useGetBursaryOverviewQuery();
  const { full } = useBursaryMode();
  const [recording, setRecording] = useState(false);
  const o = data?.data;

  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PageTransition>
        <BursaryShell
          title="Bursary"
          subtitle="Fees, payments and receipts — all in one place."
          actions={
            <>
              {full && (
              <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.ADMIN}>
                <TransitionLink href="/dashboard/school/bursary/plans/new">
                  <Button variant="outline" size="sm">
                    <Plus className="mr-1 h-4 w-4" /> Fee plan
                  </Button>
                </TransitionLink>
              </PermissionGate>
              )}
              <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.WRITE}>
                <Button variant="primary" size="sm" onClick={() => setRecording(true)}>
                  <Wallet className="mr-1 h-4 w-4" /> Record payment
                </Button>
              </PermissionGate>
            </>
          }
        >
          {isLoading || !o ? (
            <OverviewSkeleton />
          ) : !o.hasStructures ? (
            <GetStarted />
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Kpi index={0} label="Billed" value={o.totals.billed} icon={FileStack} tone="slate" hint={`${o.totals.invoices.toLocaleString()} invoices`} />
                <Kpi
                  index={1}
                  label="Collected"
                  value={o.totals.collected}
                  icon={CheckCircle2}
                  tone="green"
                  progress={o.totals.collectionRate}
                  hint={`${o.totals.collectionRate}% of billed`}
                />
                <Kpi index={2} label="Outstanding" value={o.totals.outstanding} icon={Hourglass} tone="amber" hint={`${o.totals.debtors.toLocaleString()} students owing`} />
                <Kpi index={3} label="Overdue" value={o.totals.overdue} icon={AlertTriangle} tone="rose" hint={`${o.totals.overdueInvoices} invoices past due`} />
              </div>

              {(o.queues.pendingProofs > 0 || o.queues.pendingAdjustments > 0) && (
                <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="grid gap-3 sm:grid-cols-2">
                  {o.queues.pendingProofs > 0 && (
                    <QueueCard
                      href="/dashboard/school/bursary/payments?tab=review"
                      icon={Send}
                      title={`${o.queues.pendingProofs} payment proof${o.queues.pendingProofs === 1 ? '' : 's'} to review`}
                      body="Students uploaded transfer or teller receipts. Confirm to issue their receipts."
                    />
                  )}
                  {o.queues.pendingAdjustments > 0 && (
                    <QueueCard
                      href="/dashboard/school/bursary/invoices?tab=approvals"
                      icon={ClipboardList}
                      title={`${o.queues.pendingAdjustments} discount${o.queues.pendingAdjustments === 1 ? '' : 's'} awaiting approval`}
                      body="Waivers, scholarships and discounts need a second person to approve."
                    />
                  )}
                </motion.div>
              )}

              <div className="grid gap-5 lg:grid-cols-3">
                <Panel
                  className="lg:col-span-2"
                  title="Collections · last 30 days"
                  description={`${naira(o.totals.collected30d)} from ${o.totals.payments30d} payments`}
                >
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={o.series} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                        <defs>
                          <linearGradient id="collect" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#007FFF" stopOpacity={0.28} />
                            <stop offset="100%" stopColor="#007FFF" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
                        <XAxis
                          dataKey="date"
                          tickFormatter={(d) => formatDate(d, { day: 'numeric', month: 'short' })}
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          axisLine={false}
                          tickLine={false}
                          minTickGap={24}
                        />
                        <YAxis tickFormatter={(v) => naira(v, { compact: true })} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} width={56} />
                        <Tooltip
                          cursor={{ stroke: '#007FFF', strokeOpacity: 0.2 }}
                          contentStyle={{ borderRadius: 12, border: '1px solid #dde8ec', fontSize: 12, boxShadow: '0 8px 24px rgba(2,23,61,.08)' }}
                          formatter={(v: number) => [naira(v), 'Collected']}
                          labelFormatter={(d) => formatDate(d as string, { weekday: 'short', day: 'numeric', month: 'short' })}
                        />
                        <Area type="monotone" dataKey="amount" stroke="#007FFF" strokeWidth={2} fill="url(#collect)" animationDuration={900} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </Panel>

                <Panel title="How late is the money?" description="Outstanding balances by days past due">
                  <Ageing ageing={o.ageing} />
                </Panel>
              </div>

              <div className="grid gap-5 lg:grid-cols-3">
                <Panel title="Collection by class" bodyClassName="p-0">
                  {o.byClass.length === 0 ? (
                    <p className="p-4 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>No invoices yet.</p>
                  ) : (
                    <motion.ul variants={listVariants} initial="hidden" animate="show" className="divide-y divide-[var(--light-border)]">
                      {o.byClass.map((c) => (
                        <motion.li key={c.name} variants={rowVariants} className="px-4 py-2.5">
                          <div className="mb-1 flex items-baseline justify-between gap-2" style={{ fontSize: 'var(--text-small)' }}>
                            <span className="font-medium">{c.name}</span>
                            <span className="tabular-money text-[var(--light-text-muted)]">
                              {naira(c.paid, { compact: true })} / {naira(c.billed, { compact: true })}
                            </span>
                          </div>
                          <ProgressBar value={c.rate} tone={c.rate >= 75 ? 'green' : c.rate >= 40 ? 'amber' : 'rose'} />
                        </motion.li>
                      ))}
                    </motion.ul>
                  )}
                </Panel>

                <Panel
                  title="Highest balances"
                  action={
                    <TransitionLink href="/dashboard/school/bursary/invoices?status=OPEN" className="text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-small)' }}>
                      All
                    </TransitionLink>
                  }
                  bodyClassName="p-0"
                >
                  {o.topDebtors.length === 0 ? (
                    <EmptyState icon={CheckCircle2} title="Nobody owes anything" body="Every invoice is settled." className="py-8" />
                  ) : (
                    <motion.ul variants={listVariants} initial="hidden" animate="show" className="divide-y divide-[var(--light-border)]">
                      {o.topDebtors.map((d) => (
                        <motion.li key={d.studentId} variants={rowVariants}>
                          <TransitionLink
                            href={`/dashboard/school/bursary/students/${d.studentId}`}
                            className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-[var(--light-hover)]/60"
                          >
                            <Avatar name={d.name} image={d.profileImage} size={32} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-medium" style={{ fontSize: 'var(--text-body)' }}>{d.name}</span>
                              <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{d.className ?? '—'}</span>
                            </span>
                            <span className="tabular-money font-semibold text-rose-600" style={{ fontSize: 'var(--text-small)' }}>{naira(d.balance)}</span>
                          </TransitionLink>
                        </motion.li>
                      ))}
                    </motion.ul>
                  )}
                </Panel>

                <Panel
                  title="Recent payments"
                  action={
                    <TransitionLink href="/dashboard/school/bursary/payments" className="text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-small)' }}>
                      All
                    </TransitionLink>
                  }
                  bodyClassName="p-0"
                >
                  {o.recentPayments.length === 0 ? (
                    <EmptyState icon={ReceiptIcon} title="No payments yet" body="Payments you record or confirm show up here." className="py-8" />
                  ) : (
                    <motion.ul variants={listVariants} initial="hidden" animate="show" className="divide-y divide-[var(--light-border)]">
                      {o.recentPayments.map((p) => (
                        <motion.li key={p.id} variants={rowVariants}>
                          <TransitionLink
                            href={p.receipt ? `/dashboard/school/bursary/receipts/${p.receipt.id}` : '/dashboard/school/bursary/payments'}
                            className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-[var(--light-hover)]/60"
                          >
                            <Avatar name={p.student.name} image={p.student.profileImage} size={32} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-medium" style={{ fontSize: 'var(--text-body)' }}>{p.student.name}</span>
                              <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                                {p.channelLabel} · {formatDate(p.paidAt, { day: 'numeric', month: 'short' })}
                              </span>
                            </span>
                            <span className="tabular-money font-semibold text-emerald-600" style={{ fontSize: 'var(--text-small)' }}>+{naira(p.amount)}</span>
                          </TransitionLink>
                        </motion.li>
                      ))}
                    </motion.ul>
                  )}
                </Panel>
              </div>
            </div>
          )}
        </BursaryShell>
        <RecordPaymentModal isOpen={recording} onClose={() => setRecording(false)} />
      </PageTransition>
    </ProtectedRoute>
  );
}

function QueueCard({ href, icon: Icon, title, body }: { href: string; icon: typeof Send; title: string; body: string }) {
  return (
    <TransitionLink
      href={href}
      className="group flex items-center gap-3 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-white p-4 transition hover:shadow-md"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold" style={{ fontSize: 'var(--text-body)' }}>{title}</span>
        <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{body}</span>
      </span>
      <ArrowRight className="h-4 w-4 text-amber-700 transition-transform group-hover:translate-x-1" />
    </TransitionLink>
  );
}

function Ageing({ ageing }: { ageing: { current: number; d1_30: number; d31_60: number; d61_90: number; d90plus: number } }) {
  const rows = [
    { label: 'Not yet due', value: ageing.current, color: 'bg-slate-400' },
    { label: '1–30 days', value: ageing.d1_30, color: 'bg-amber-400' },
    { label: '31–60 days', value: ageing.d31_60, color: 'bg-orange-500' },
    { label: '61–90 days', value: ageing.d61_90, color: 'bg-rose-500' },
    { label: '90+ days', value: ageing.d90plus, color: 'bg-rose-700' },
  ];
  const total = rows.reduce((a, r) => a + r.value, 0);
  return (
    <div className="space-y-4">
      <div className="flex h-3 overflow-hidden rounded-full bg-[var(--light-border)]">
        {rows.map((r, i) =>
          r.value > 0 ? (
            <motion.div
              key={r.label}
              className={r.color}
              initial={{ width: 0 }}
              animate={{ width: `${(r.value / (total || 1)) * 100}%` }}
              transition={{ duration: 0.8, delay: 0.1 + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
            />
          ) : null,
        )}
      </div>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-2" style={{ fontSize: 'var(--text-small)' }}>
            <span className="flex items-center gap-2 text-[var(--light-text-muted)]">
              <span className={`h-2.5 w-2.5 rounded-sm ${r.color}`} />
              {r.label}
            </span>
            <span className="tabular-money font-medium">{naira(r.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function GetStarted() {
  const steps = [
    { icon: Layers, title: 'Check your fee list', body: 'Tuition, levies, bus, uniform… We can add common ones for you, or they’re added as you set up plans.', href: '/dashboard/school/bursary/settings', cta: 'Fee list' },
    { icon: FileStack, title: 'Set up school fees', body: 'Type your fees once — they bill every term on their own, with different prices per class if you need them.', href: '/dashboard/school/bursary/plans/new', cta: 'New fee plan' },
    { icon: CircleDollarSign, title: 'Publish and collect', body: 'Every student gets an invoice. Record payments and receipts go out automatically.', href: '/dashboard/school/bursary/payments', cta: 'Payments' },
  ];
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--light-border)] bg-gradient-to-br from-white via-[var(--light-surface)] to-[color-mix(in_srgb,var(--agora-blue)_7%,white)] p-6 sm:p-8">
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[color-mix(in_srgb,var(--agora-blue)_14%,transparent)] blur-3xl" />
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="relative max-w-xl">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 font-medium text-[var(--agora-blue)] ring-1 ring-[var(--light-border)]" style={{ fontSize: 'var(--text-tiny)' }}>
          <Wallet className="h-3.5 w-3.5" /> New in Schoolbud
        </span>
        <h2 className="mt-3 text-2xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
          Run your bursary without the spreadsheets
        </h2>
        <p className="mt-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
          Bill every student in minutes, record payments as they come in, and give students receipts they can verify — so clearance and transfers stop being a paper chase.
        </p>
      </motion.div>
      <div className="relative mt-6 grid gap-3 md:grid-cols-3">
        {steps.map((s, i) => (
          <motion.div
            key={s.title}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.15 + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
          >
            <TransitionLink href={s.href} className="group flex h-full flex-col rounded-xl border border-[var(--light-border)] bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-lg">
              <div className="flex items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-[var(--agora-blue)] text-[11px] font-bold text-white">{i + 1}</span>
                <s.icon className="h-4 w-4 text-[var(--agora-blue)]" />
              </div>
              <h3 className="mt-3 font-semibold" style={{ fontSize: 'var(--text-card-title)' }}>{s.title}</h3>
              <p className="mt-1 flex-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>{s.body}</p>
              <span className="mt-3 inline-flex items-center gap-1 font-medium text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-small)' }}>
                {s.cta} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </span>
            </TransitionLink>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-[108px] animate-pulse rounded-xl border border-[var(--light-border)] bg-[var(--light-surface)]" />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="h-72 animate-pulse rounded-xl bg-[var(--light-surface)] lg:col-span-2" />
        <div className="h-72 animate-pulse rounded-xl bg-[var(--light-surface)]" />
      </div>
      <div className="rounded-xl border border-[var(--light-border)] bg-[var(--light-surface)]">
        <SkeletonRows rows={4} />
      </div>
    </div>
  );
}
