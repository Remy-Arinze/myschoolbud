'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { FileText, Inbox, Search, Wallet, AlertTriangle } from 'lucide-react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import { Button } from '@/components/ui/Button';
import { PageTransition } from '@/components/ui/PageTransition';
import { cn } from '@/lib/utils';
import { PaymentChannel, useGetBursaryPaymentsQuery } from '@/lib/store/api/bursaryApi';
import { Avatar, BursaryShell, EmptyState, FilterChips, Pager, SkeletonRows, StatusPill, formatDate, listVariants, naira, relativeDays, rowVariants } from '@/components/bursary/kit';
import { RecordPaymentModal } from '@/components/bursary/RecordPaymentModal';
import { PaymentDrawer } from '@/components/bursary/PaymentDrawer';

const CHANNEL_FILTERS: Array<{ value: '' | PaymentChannel; label: string }> = [
  { value: '', label: 'All methods' },
  { value: 'BANK_TRANSFER', label: 'Bank transfer' },
  { value: 'CASH', label: 'Cash' },
  { value: 'POS', label: 'POS' },
  { value: 'REMITA', label: 'Remita' },
  { value: 'PAYSTACK', label: 'Online' },
  { value: 'OTHER', label: 'Other' },
];

function PaymentsContent() {
  const params = useSearchParams();
  const router = useRouter();
  const tab = params.get('tab') === 'review' ? 'review' : 'all';
  const [recording, setRecording] = useState(false);
  // A notification can open one payment straight away (?payment=<id>)
  const [openId, setOpenId] = useState<string | null>(() => params.get('payment'));
  const { data: pendingData } = useGetBursaryPaymentsQuery({ status: 'PENDING', pageSize: 50 });
  const pendingCount = pendingData?.data?.pendingCount ?? 0;

  const setTab = (t: string) => {
    const next = new URLSearchParams(params.toString());
    if (t === 'all') next.delete('tab');
    else next.set('tab', t);
    router.replace(`?${next.toString()}`, { scroll: false });
  };

  return (
    <BursaryShell
      title="Payments"
      subtitle="Money received, and proofs students have sent in."
      actions={
        <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.WRITE}>
          <Button variant="primary" size="sm" onClick={() => setRecording(true)}>
            <Wallet className="mr-1 h-4 w-4" /> Record payment
          </Button>
        </PermissionGate>
      }
    >
      <FilterChips
        layoutId="payments-tab"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'all', label: 'All payments' },
          { value: 'review', label: 'To review', count: pendingCount },
        ]}
      />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
          {tab === 'all' ? <AllPayments onOpen={setOpenId} /> : <ReviewQueue items={pendingData?.data?.items ?? []} loading={!pendingData} onOpen={setOpenId} />}
        </motion.div>
      </AnimatePresence>
      <RecordPaymentModal isOpen={recording} onClose={() => setRecording(false)} />
      <PaymentDrawer paymentId={openId} onClose={() => setOpenId(null)} />
    </BursaryShell>
  );
}

function AllPayments({ onOpen }: { onOpen: (id: string) => void }) {
  const [channel, setChannel] = useState<'' | PaymentChannel>('');
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data, isLoading, isFetching } = useGetBursaryPaymentsQuery({ page, pageSize: 20, channel: channel || undefined, q: debounced || undefined });
  const res = data?.data;

  return (
    <div className="mt-4 space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
          {res ? (
            <>
              <strong className="tabular-money text-[var(--light-text-primary)]">{naira(res.sum)}</strong> confirmed across {res.total.toLocaleString()} payments
            </>
          ) : (
            ' '
          )}
        </p>
        <div className="flex gap-2">
          <select
            value={channel}
            onChange={(e) => {
              setChannel(e.target.value as '' | PaymentChannel);
              setPage(1);
            }}
            className="rounded-lg border border-[var(--light-border)] bg-white px-2.5 py-2"
            style={{ fontSize: 'var(--text-small)' }}
          >
            {CHANNEL_FILTERS.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--light-text-muted)]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Student, reference, receipt" className="w-60 rounded-lg border border-[var(--light-border)] bg-white py-2 pl-8 pr-3 outline-none focus:border-[var(--agora-blue)]" style={{ fontSize: 'var(--text-small)' }} />
          </div>
        </div>
      </div>

      <div className={cn('overflow-hidden rounded-xl border border-[var(--light-border)] bg-[var(--light-surface)] transition-opacity', isFetching && !isLoading && 'opacity-70')}>
        {isLoading ? (
          <SkeletonRows rows={8} />
        ) : !res || res.items.length === 0 ? (
          <EmptyState icon={Wallet} title={debounced ? 'No matches' : 'No payments yet'} body={debounced ? 'Try a different name or reference.' : 'Record cash, transfers and teller payments as they come in.'} />
        ) : (
          <motion.ul key={`${page}-${channel}-${debounced}`} variants={listVariants} initial="hidden" animate="show" className="divide-y divide-[var(--light-border)]">
            {res.items.map((p) => (
              <motion.li key={p.id} variants={rowVariants}>
                <button type="button" onClick={() => onOpen(p.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-white">
                  <Avatar name={p.student.name} image={p.student.profileImage} size={34} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium" style={{ fontSize: 'var(--text-body)' }}>{p.student.name}</span>
                    <span className="block truncate text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                      {p.channelLabel}
                      {p.reference && ` · ${p.reference}`}
                      {p.receipt && ` · ${p.receipt.number}`}
                    </span>
                  </span>
                  <span className="hidden text-[var(--light-text-muted)] sm:block" style={{ fontSize: 'var(--text-small)' }}>{formatDate(p.paidAt, { day: 'numeric', month: 'short' })}</span>
                  <span className="flex w-32 flex-col items-end gap-1">
                    <span className={cn('tabular-money font-semibold', p.status === 'REVERSED' || p.status === 'REJECTED' ? 'text-slate-400 line-through' : 'text-[var(--light-text-primary)]')} style={{ fontSize: 'var(--text-small)' }}>
                      {naira(p.amount)}
                    </span>
                    <StatusPill status={p.status} />
                  </span>
                </button>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </div>
      {res && <Pager page={page} total={res.total} pageSize={res.pageSize} onChange={setPage} />}
    </div>
  );
}

function ReviewQueue({ items, loading, onOpen }: { items: Array<import('@/lib/store/api/bursaryApi').PaymentRow>; loading: boolean; onOpen: (id: string) => void }) {
  if (loading) return <div className="mt-4 grid gap-4 md:grid-cols-2">{[0, 1].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-[var(--light-surface)]" />)}</div>;
  if (items.length === 0) {
    return (
      <div className="mt-4 rounded-xl border border-[var(--light-border)] bg-[var(--light-surface)]">
        <EmptyState icon={Inbox} title="All caught up" body="When students upload proof of a transfer or teller payment, it lands here for you to confirm." />
      </div>
    );
  }
  return (
    <motion.div variants={listVariants} initial="hidden" animate="show" className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {items.map((p) => (
        <motion.button key={p.id} variants={rowVariants} type="button" onClick={() => onOpen(p.id)} className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--light-border)] bg-white text-left transition hover:-translate-y-0.5 hover:shadow-lg">
          <div className="grid h-40 place-items-center overflow-hidden bg-slate-50">
            {p.proofUrl && !/\.pdf($|\?)/i.test(p.proofUrl) && !p.proofUrl.includes('/raw/') ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.proofUrl} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
            ) : (
              <span className="flex flex-col items-center gap-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                <FileText className="h-8 w-8 text-rose-400" /> PDF proof
              </span>
            )}
          </div>
          <div className="flex flex-1 flex-col gap-2 p-4">
            <div className="flex items-center gap-2">
              <Avatar name={p.student.name} image={p.student.profileImage} size={28} />
              <span className="min-w-0 flex-1 truncate font-medium" style={{ fontSize: 'var(--text-body)' }}>{p.student.name}</span>
              <span className="tabular-money font-semibold" style={{ fontSize: 'var(--text-body)' }}>{naira(p.amount)}</span>
            </div>
            <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
              {p.channelLabel}
              {p.reference && ` · ${p.reference}`} · paid {formatDate(p.paidAt, { day: 'numeric', month: 'short' })} · sent {relativeDays(p.createdAt)}
            </p>
            {p.twoPersonCheck && (
              <span className="inline-flex w-fit items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 font-medium text-sky-800" style={{ fontSize: 'var(--text-tiny)' }}>
                {p.firstCheck ? `Checked by ${p.firstCheck.name} · needs a second person` : 'Needs two people'}
              </span>
            )}
            {p.possibleDuplicate && (
              <span className="inline-flex w-fit items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800" style={{ fontSize: 'var(--text-tiny)' }}>
                <AlertTriangle className="h-3 w-3" /> Possible duplicate
              </span>
            )}
            <span className="mt-auto text-[var(--agora-blue)] opacity-0 transition group-hover:opacity-100" style={{ fontSize: 'var(--text-small)' }}>Review →</span>
          </div>
        </motion.button>
      ))}
    </motion.div>
  );
}

export default function PaymentsPage() {
  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PageTransition>
        <Suspense fallback={null}>
          <PaymentsContent />
        </Suspense>
      </PageTransition>
    </ProtectedRoute>
  );
}
