'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ClipboardCheck, FileText, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { RootState } from '@/lib/store/store';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import { Button } from '@/components/ui/Button';
import { PageTransition } from '@/components/ui/PageTransition';
import { cn } from '@/lib/utils';
import { bursaryError, useDecideAdjustmentMutation, useGetAdjustmentsQuery, useGetFeeStructuresQuery, useGetInvoicesQuery } from '@/lib/store/api/bursaryApi';
import { Avatar, BursaryShell, EmptyState, FilterChips, Pager, SkeletonRows, StatusPill, formatDate, listVariants, naira, rowVariants } from '@/components/bursary/kit';
import { InvoiceDrawer } from '@/components/bursary/InvoiceDrawer';

type Status = 'ALL' | 'OPEN' | 'OVERDUE' | 'PAID';

function InvoicesContent() {
  const params = useSearchParams();
  const router = useRouter();
  const tab = params.get('tab') === 'approvals' ? 'approvals' : 'invoices';
  const { data: pending } = useGetAdjustmentsQuery('PENDING');
  const pendingCount = pending?.data?.length ?? 0;

  const setTab = (t: string) => {
    const next = new URLSearchParams(params.toString());
    if (t === 'invoices') next.delete('tab');
    else next.set('tab', t);
    router.replace(`?${next.toString()}`, { scroll: false });
  };

  return (
    <BursaryShell title="Invoices" subtitle="Every bill issued to a student, and what is left to pay.">
      <FilterChips
        layoutId="invoice-tab"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'invoices', label: 'All invoices' },
          { value: 'approvals', label: 'Approvals', count: pendingCount },
        ]}
      />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
          {tab === 'invoices' ? <InvoiceList /> : <Approvals />}
        </motion.div>
      </AnimatePresence>
    </BursaryShell>
  );
}

function InvoiceList() {
  const params = useSearchParams();
  const [status, setStatus] = useState<Status>(params.get('status') === 'OPEN' ? 'OPEN' : 'ALL');
  const [structureId, setStructureId] = useState(params.get('structureId') ?? '');
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const { data: structures } = useGetFeeStructuresQuery();

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data, isFetching, isLoading } = useGetInvoicesQuery({
    page,
    pageSize: 20,
    q: debounced || undefined,
    structureId: structureId || undefined,
    status: status === 'OPEN' ? 'OPEN' : status === 'PAID' ? 'PAID' : undefined,
    overdue: status === 'OVERDUE',
  });
  const res = data?.data;

  return (
    <div className="mt-4 space-y-4">
      {res && (
        <div className="grid grid-cols-3 gap-3">
          <MiniStat label="Billed" value={res.totals.billed} />
          <MiniStat label="Paid" value={res.totals.paid} tone="text-emerald-600" />
          <MiniStat label="Outstanding" value={res.totals.outstanding} tone="text-rose-600" />
        </div>
      )}

      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <FilterChips
          layoutId="invoice-status"
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={[
            { value: 'ALL', label: 'All' },
            { value: 'OPEN', label: 'Unpaid' },
            { value: 'OVERDUE', label: 'Overdue' },
            { value: 'PAID', label: 'Paid' },
          ]}
        />
        <div className="flex gap-2">
          <select
            value={structureId}
            onChange={(e) => {
              setStructureId(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[var(--light-border)] bg-white px-2.5 py-2"
            style={{ fontSize: 'var(--text-small)' }}
          >
            <option value="">All fee structures</option>
            {(structures?.data ?? [])
              .filter((s) => s.status !== 'DRAFT')
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--light-text-muted)]" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Student or invoice no."
              className="w-56 rounded-lg border border-[var(--light-border)] bg-white py-2 pl-8 pr-3 outline-none focus:border-[var(--agora-blue)]"
              style={{ fontSize: 'var(--text-small)' }}
            />
          </div>
        </div>
      </div>

      <div className={cn('overflow-hidden rounded-xl border border-[var(--light-border)] bg-[var(--light-surface)] transition-opacity', isFetching && !isLoading && 'opacity-70')}>
        {isLoading ? (
          <SkeletonRows rows={8} />
        ) : !res || res.items.length === 0 ? (
          <EmptyState icon={FileText} title={debounced ? 'No matches' : 'No invoices here'} body={debounced ? 'Try another name or invoice number.' : 'Publish a fee structure to bill students.'} />
        ) : (
          <>
            <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_110px_120px_120px_110px] gap-3 border-b border-[var(--light-border)] px-4 py-2 text-[var(--light-text-muted)] md:grid" style={{ fontSize: 'var(--text-tiny)' }}>
              <span>Student</span>
              <span>Invoice</span>
              <span>Due</span>
              <span className="text-right">Total</span>
              <span className="text-right">Balance</span>
              <span className="text-right">Status</span>
            </div>
            <motion.ul key={`${page}-${status}-${debounced}-${structureId}`} variants={listVariants} initial="hidden" animate="show" className="divide-y divide-[var(--light-border)]">
              {res.items.map((inv) => (
                <motion.li key={inv.id} variants={rowVariants}>
                  <button
                    type="button"
                    onClick={() => setOpenId(inv.id)}
                    className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-white md:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_110px_120px_120px_110px]"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <Avatar name={inv.student.name} image={inv.student.profileImage} size={32} />
                      <span className="min-w-0">
                        <span className="block truncate font-medium" style={{ fontSize: 'var(--text-body)' }}>{inv.student.name}</span>
                        <span className="block truncate text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{inv.student.className ?? inv.student.publicId}</span>
                      </span>
                    </span>
                    <span className="hidden min-w-0 md:block">
                      <span className="block truncate" style={{ fontSize: 'var(--text-small)' }}>{inv.title}</span>
                      <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{inv.number}</span>
                    </span>
                    <span className={cn('hidden md:block', inv.overdue && 'text-rose-600')} style={{ fontSize: 'var(--text-small)' }}>{formatDate(inv.dueDate, { day: 'numeric', month: 'short' })}</span>
                    <span className="tabular-money hidden text-right md:block" style={{ fontSize: 'var(--text-small)' }}>{naira(inv.total)}</span>
                    <span className="tabular-money hidden text-right font-semibold md:block" style={{ fontSize: 'var(--text-small)' }}>{naira(inv.balance)}</span>
                    <span className="flex flex-col items-end gap-1">
                      <StatusPill status={inv.status} overdue={inv.overdue} />
                      <span className="tabular-money font-semibold md:hidden" style={{ fontSize: 'var(--text-small)' }}>{naira(inv.balance)}</span>
                    </span>
                  </button>
                </motion.li>
              ))}
            </motion.ul>
          </>
        )}
      </div>
      {res && <Pager page={page} total={res.total} pageSize={res.pageSize} onChange={setPage} />}
      <InvoiceDrawer invoiceId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

function Approvals() {
  const { data, isLoading } = useGetAdjustmentsQuery();
  const [decide] = useDecideAdjustmentMutation();
  const [busy, setBusy] = useState<string | null>(null);
  const me = useSelector((s: RootState) => s.auth.user?.id);
  const rows = data?.data ?? [];
  const pending = rows.filter((r) => r.status === 'PENDING');
  const decided = rows.filter((r) => r.status !== 'PENDING').slice(0, 20);

  const act = async (id: string, approve: boolean) => {
    setBusy(id);
    try {
      await decide({ id, approve }).unwrap();
      toast.success(approve ? 'Approved — balance updated' : 'Rejected');
    } catch (e) {
      toast.error(bursaryError(e));
    } finally {
      setBusy(null);
    }
  };

  if (isLoading) return <div className="mt-4 rounded-xl border border-[var(--light-border)]"><SkeletonRows rows={4} /></div>;

  return (
    <div className="mt-4 space-y-6">
      {pending.length === 0 ? (
        <div className="rounded-xl border border-[var(--light-border)] bg-[var(--light-surface)]">
          <EmptyState icon={ClipboardCheck} title="Nothing waiting for approval" body="Discounts, waivers and scholarships requested on invoices appear here for a second person to approve." />
        </div>
      ) : (
        <motion.ul layout className="space-y-3">
          <AnimatePresence initial={false}>
            {pending.map((a) => {
              const mine = a.requestedById === me;
              return (
                <motion.li
                  key={a.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 40, transition: { duration: 0.2 } }}
                  className="flex flex-col gap-3 rounded-xl border border-[var(--light-border)] bg-white p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold" style={{ fontSize: 'var(--text-body)' }}>
                      <span className={a.type === 'PENALTY' ? 'text-rose-600' : 'text-emerald-600'}>
                        {a.type === 'PENALTY' ? '+' : '−'}
                        {naira(a.amount)}
                      </span>{' '}
                      {a.type.replace('_', ' ').toLowerCase()} for {a.invoice.studentName}
                    </p>
                    <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>“{a.reason}”</p>
                    <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                      {a.invoice.number} · balance {naira(a.invoice.balance)} · requested by {a.requestedBy ?? 'someone'} {formatDate(a.createdAt)}
                    </p>
                  </div>
                  <PermissionGate
                    resource={PermissionResource.BURSARY}
                    type={PermissionType.ADMIN}
                    fallback={<span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>Needs Bursary full control</span>}
                  >
                    <div className="flex items-center gap-2">
                      {mine && <span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>You requested this</span>}
                      <Button size="sm" variant="ghost" isLoading={busy === a.id} onClick={() => act(a.id, false)}>
                        <X className="mr-1 h-4 w-4" /> Reject
                      </Button>
                      <Button size="sm" variant="primary" isLoading={busy === a.id} onClick={() => act(a.id, true)}>
                        <Check className="mr-1 h-4 w-4" /> Approve
                      </Button>
                    </div>
                  </PermissionGate>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </motion.ul>
      )}

      {decided.length > 0 && (
        <section>
          <h3 className="mb-2 font-semibold text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>Recently decided</h3>
          <ul className="divide-y divide-[var(--light-border)] rounded-xl border border-[var(--light-border)] bg-[var(--light-surface)]">
            {decided.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-2.5" style={{ fontSize: 'var(--text-small)' }}>
                <span className="min-w-0 truncate">
                  {a.invoice.studentName} · {a.type.replace('_', ' ').toLowerCase()} · <span className="tabular-money">{naira(a.amount)}</span>
                </span>
                <span className="flex items-center gap-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                  {a.decidedBy} · {formatDate(a.decidedAt)}
                  <StatusPill status={a.status} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-xl border border-[var(--light-border)] bg-[var(--light-surface)] px-4 py-3">
      <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{label}</p>
      <p className={cn('tabular-money font-semibold', tone)} style={{ fontSize: 'var(--text-card-title)' }}>{naira(value)}</p>
    </div>
  );
}

export default function InvoicesPage() {
  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PageTransition>
        <Suspense fallback={null}>
          <InvoicesContent />
        </Suspense>
      </PageTransition>
    </ProtectedRoute>
  );
}
