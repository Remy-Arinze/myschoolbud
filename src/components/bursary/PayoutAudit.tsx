'use client';

import { Segmented } from '@/components/ui/Segmented';
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Banknote, Building2, ChevronDown, Clock, Pause, Play, Receipt, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TransitionLink } from '@/components/ui/PageTransition';
import { bursaryError, useGetPayoutAuditQuery, useGetPayoutQuery, type PayoutAudit as Audit, type PayoutAccountSnap } from '@/lib/store/api/bursaryApi';
import { Drawer } from './Drawer';
import { EmptyState, naira } from './kit';

const day = new Intl.DateTimeFormat('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const stamp = new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const fmtDay = (d: string | null) => (d ? day.format(new Date(d)) : '—');

/**
 * The payout audit: every payout Paystack made into the school's bank account, the student
 * payments inside each, what has been paid but not paid out yet, and every change to the account.
 */
export function PayoutAuditDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<'payouts' | 'account'>('payouts');
  const { data, isLoading, isError, error } = useGetPayoutAuditQuery(undefined, { skip: !open });
  const a = data?.data;

  return (
    <Drawer open={open} onClose={onClose} width={560} title="Payout audit">
      <div className="space-y-4 p-5">
        {isLoading ? (
          <div className="space-y-3">
            <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
            <div className="h-40 animate-pulse rounded-xl bg-slate-100" />
          </div>
        ) : isError || !a ? (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700" style={{ fontSize: 'var(--text-small)' }}>
            {bursaryError(error)}
          </p>
        ) : (
          <>
            <Summary a={a} />

            <Segmented
              aria-label="Show"
              value={tab}
              onChange={setTab}
              className="w-full [&>button]:flex-1"
              options={[
                { value: 'payouts', label: 'Payouts' },
                { value: 'account', label: 'Account changes' },
              ]}
            />

            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16 }}>
                {tab === 'payouts' ? <Payouts a={a} /> : <AccountChanges history={a.history} />}
              </motion.div>
            </AnimatePresence>
          </>
        )}
      </div>
    </Drawer>
  );
}

function Summary({ a }: { a: Audit }) {
  const cells = [
    { label: 'Paid out', value: naira(a.totals.paidOut), hint: 'into your bank' },
    { label: 'Paid online', value: naira(a.totals.received), hint: 'by families' },
    { label: 'On its way', value: naira(a.waiting.amount), hint: a.waiting.count ? `${a.waiting.count} payment${a.waiting.count === 1 ? '' : 's'}` : 'nothing waiting' },
  ];
  return (
    <div>
      <div className="grid grid-cols-3 divide-x divide-[var(--light-border)] rounded-xl border border-[var(--light-border)]">
        {cells.map((c) => (
          <div key={c.label} className="min-w-0 px-3 py-2.5">
            <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{c.label}</p>
            <p className="truncate font-semibold tabular-nums" style={{ fontSize: 'var(--text-body)' }}>{c.value}</p>
            <p className="truncate text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{c.hint}</p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
        Last 90 days. Paystack pays each day’s online fees into your account, usually the next business day — Schoolbud never holds the money.
      </p>
    </div>
  );
}

function Payouts({ a }: { a: Audit }) {
  const [openId, setOpenId] = useState<string | null>(null);

  if (!a.connected) {
    return <EmptyState icon={Building2} title="No bank account connected" body="Connect the school’s bank account to take fees online. Payouts will show here." className="py-8" />;
  }
  if (!a.payouts.length && !a.waiting.count) {
    return <EmptyState icon={Banknote} title="No payouts yet" body="When families pay online, each payout into your bank account shows here with the payments inside it." className="py-8" />;
  }

  return (
    <div className="space-y-2">
      {a.waiting.count > 0 && (
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-amber-300 bg-amber-50/60 px-3 py-2.5">
          <Clock className="h-4 w-4 shrink-0 text-amber-600" />
          <div className="min-w-0 flex-1">
            <p className="font-medium" style={{ fontSize: 'var(--text-small)' }}>Waiting for the next payout</p>
            <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
              {a.waiting.count} payment{a.waiting.count === 1 ? '' : 's'} from the last few days
            </p>
          </div>
          <span className="font-semibold tabular-nums" style={{ fontSize: 'var(--text-small)' }}>{naira(a.waiting.amount)}</span>
        </div>
      )}

      {a.payouts.map((p) => {
        const isOpen = openId === p.id;
        return (
          <div key={p.id} className="overflow-hidden rounded-xl border border-[var(--light-border)]">
            <button
              type="button"
              onClick={() => setOpenId(isOpen ? null : p.id)}
              aria-expanded={isOpen}
              className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-slate-50"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium" style={{ fontSize: 'var(--text-small)' }}>{fmtDay(p.date)}</p>
                <StatusPill status={p.status} />
              </div>
              <span className="font-semibold tabular-nums" style={{ fontSize: 'var(--text-body)' }}>{naira(p.amount)}</span>
              <ChevronDown className={cn('h-4 w-4 shrink-0 text-[var(--light-text-muted)] transition-transform', isOpen && 'rotate-180')} />
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="border-t border-[var(--light-border)] bg-slate-50/60"
                >
                  <PayoutLines id={p.id} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}

function StatusPill({ status }: { status: 'PAID' | 'ON_THE_WAY' | 'FAILED' }) {
  const s = {
    PAID: { label: 'Paid into your bank', cls: 'text-emerald-700', dot: 'bg-emerald-500' },
    ON_THE_WAY: { label: 'On its way', cls: 'text-amber-700', dot: 'bg-amber-500' },
    FAILED: { label: 'Failed — Paystack will retry', cls: 'text-red-700', dot: 'bg-red-500' },
  }[status];
  return (
    <span className={cn('inline-flex items-center gap-1.5', s.cls)} style={{ fontSize: 'var(--text-tiny)' }}>
      <span className={cn('h-1.5 w-1.5 rounded-full', s.dot)} />
      {s.label}
    </span>
  );
}

function PayoutLines({ id }: { id: string }) {
  const { data, isLoading, isError, error } = useGetPayoutQuery(id);
  const lines = data?.data ?? [];

  if (isLoading) {
    return (
      <div className="space-y-2 p-3">
        {[0, 1].map((i) => (
          <div key={i} className="h-9 animate-pulse rounded-lg bg-slate-200/60" />
        ))}
      </div>
    );
  }
  if (isError) {
    return <p className="p-3 text-red-700" style={{ fontSize: 'var(--text-small)' }}>{bursaryError(error)}</p>;
  }
  if (!lines.length) {
    return <p className="p-3 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>Paystack didn’t list any payments for this payout.</p>;
  }
  return (
    <ul className="divide-y divide-[var(--light-border)]">
      {lines.map((l) => (
        <li key={l.reference} className="flex items-center gap-3 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium" style={{ fontSize: 'var(--text-small)' }}>{l.student}</p>
            <p className="truncate text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
              {l.paidAt ? stamp.format(new Date(l.paidAt)) : '—'}
              {l.studentId ? ` · ${l.studentId}` : ''}
            </p>
          </div>
          <span className="tabular-nums" style={{ fontSize: 'var(--text-small)' }}>{naira(l.amount)}</span>
          {l.receipt ? (
            <TransitionLink
              href={`/dashboard/school/bursary/receipts/${l.receipt.id}`}
              className="rounded-md p-1 text-[var(--agora-blue)] hover:bg-[var(--agora-blue)]/10"
              aria-label={`Receipt ${l.receipt.number}`}
              title={`Receipt ${l.receipt.number}`}
            >
              <Receipt className="h-4 w-4" />
            </TransitionLink>
          ) : (
            <span className="w-6" />
          )}
        </li>
      ))}
    </ul>
  );
}

const acct = (s: PayoutAccountSnap | null) => (s ? `${s.bankName ?? 'Bank'} •••• ${s.accountLast4 ?? ''}` : '—');

function AccountChanges({ history }: { history: Audit['history'] }) {
  if (!history.length) {
    return <EmptyState icon={Building2} title="No changes yet" body="Every time someone connects, changes or pauses the payout account, it’s recorded here." className="py-8" />;
  }
  return (
    <ol className="relative space-y-4 pl-6 before:absolute before:bottom-2 before:left-[9px] before:top-2 before:w-px before:bg-[var(--light-border)]">
      {history.map((h) => {
        const changed = h.action === 'PAYOUT_ACCOUNT_CHANGED';
        const Icon = h.action === 'ONLINE_PAYMENTS_PAUSED' ? Pause : h.action === 'ONLINE_PAYMENTS_RESUMED' ? Play : changed ? TriangleAlert : Building2;
        const verb = {
          PAYOUT_ACCOUNT_CONNECTED: 'connected the payout account',
          PAYOUT_ACCOUNT_CHANGED: 'changed the payout account',
          ONLINE_PAYMENTS_PAUSED: 'paused online payments',
          ONLINE_PAYMENTS_RESUMED: 'turned online payments back on',
        }[h.action] ?? h.action.toLowerCase().replace(/_/g, ' ');
        return (
          <li key={h.id} className="relative">
            <span
              className={cn(
                'absolute -left-6 top-0.5 grid h-[18px] w-[18px] place-items-center rounded-full ring-4 ring-white',
                changed ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600',
              )}
            >
              <Icon className="h-2.5 w-2.5" />
            </span>
            <p style={{ fontSize: 'var(--text-small)' }}>
              <span className="font-semibold">{h.by}</span> {verb}
            </p>
            {(h.before || h.after) && (
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                {h.before && (
                  <>
                    <span className="line-through decoration-slate-300">{acct(h.before)}</span>
                    <ArrowRight className="h-3 w-3" />
                  </>
                )}
                <span className="font-medium text-[var(--light-text-primary)]">{acct(h.after)}</span>
                {h.after?.accountName && <span>· {h.after.accountName}</span>}
              </p>
            )}
            <p className="mt-0.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{stamp.format(new Date(h.at))}</p>
          </li>
        );
      })}
    </ol>
  );
}
