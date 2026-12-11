'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CalendarRange, ChevronDown, History, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { bursaryError, useDecidePriceChangeMutation, useGetPocketPricesQuery, type FeeChange, type PriceChangeEntry } from '@/lib/store/api/bursaryApi';
import { formatDate, naira } from './kit';

/**
 * Price changes on the fee plan page: a banner for a change waiting for approval or scheduled for
 * next session, and the plan's price history. Both read one cached request.
 */
export function PriceBanners({ pocketId }: { pocketId: string }) {
  const { data } = useGetPocketPricesQuery(pocketId);
  const [decide, { isLoading, originalArgs }] = useDecidePriceChangeMutation();
  const h = data?.data;
  const pending = h?.changes.find((c) => c.status === 'PENDING');
  const scheduled = h?.changes.find((c) => c.status === 'SCHEDULED');

  const act = async (c: PriceChangeEntry, action: 'approve' | 'reject' | 'cancel') => {
    try {
      const r = (await decide({ changeId: c.id, pocketId, action }).unwrap()).data;
      toast.success(
        action === 'approve' ? `${(r.billsChanged ?? 0).toLocaleString()} bill${r.billsChanged === 1 ? '' : 's'} updated` : action === 'reject' ? 'Price change rejected' : 'Price change cancelled',
      );
    } catch (e) {
      toast.error(bursaryError(e));
    }
  };
  const busy = (c: PriceChangeEntry, a: string) => isLoading && originalArgs?.changeId === c.id && originalArgs?.action === a;

  return (
    <AnimatePresence initial={false}>
      {pending && (
        <Banner key={pending.id} tone="amber" icon={ShieldCheck}>
          <div className="min-w-0 flex-1">
            <p className="font-semibold" style={{ fontSize: 'var(--text-small)' }}>
              Price change waiting for approval
            </p>
            <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
              {pending.requestedByMe ? 'You' : pending.requestedBy} asked to change {pending.startsLabel.replace(/ too$/, '')}: {summarize(pending.fees)}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            {h?.canApprove && !pending.requestedByMe ? (
              <>
                <Button size="sm" variant="ghost" onClick={() => act(pending, 'reject')} isLoading={busy(pending, 'reject')}>
                  Reject
                </Button>
                <Button size="sm" variant="primary" onClick={() => act(pending, 'approve')} isLoading={busy(pending, 'approve')}>
                  Approve
                </Button>
              </>
            ) : h?.canApprove || pending.requestedByMe ? (
              <>
                {h?.canApprove && (
                  <Button size="sm" variant="primary" onClick={() => act(pending, 'approve')} isLoading={busy(pending, 'approve')}>
                    Apply now
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => act(pending, 'cancel')} isLoading={busy(pending, 'cancel')}>
                  Cancel
                </Button>
              </>
            ) : null}
          </div>
        </Banner>
      )}
      {scheduled && (
        <Banner key={scheduled.id} tone="blue" icon={CalendarRange}>
          <div className="min-w-0 flex-1">
            <p className="font-semibold" style={{ fontSize: 'var(--text-small)' }}>
              New prices from {scheduled.startsLabel}
            </p>
            <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
              {summarize(scheduled.fees)}. They take over when the plan bills that session.
            </p>
          </div>
          {(h?.canApprove || scheduled.requestedByMe) && (
            <Button size="sm" variant="ghost" onClick={() => act(scheduled, 'cancel')} isLoading={busy(scheduled, 'cancel')}>
              Cancel
            </Button>
          )}
        </Banner>
      )}
    </AnimatePresence>
  );
}

export function PriceHistoryCard({ pocketId }: { pocketId: string }) {
  const { data, isLoading } = useGetPocketPricesQuery(pocketId);
  const [all, setAll] = useState(false);
  const changes = data?.data.changes ?? [];
  const shown = all ? changes : changes.slice(0, 3);

  return (
    <section className="rounded-3xl border border-[var(--light-border)] bg-white p-5">
      <div className="mb-3 flex items-center gap-2">
        <History className="h-4 w-4 text-[var(--light-text-muted)]" />
        <h2 className="font-semibold" style={{ fontSize: 'var(--text-card-title)', fontFamily: 'var(--font-heading)' }}>
          Price history
        </h2>
      </div>
      {isLoading ? (
        <div className="space-y-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-xl bg-[var(--light-card)]" />
          ))}
        </div>
      ) : !changes.length ? (
        <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
          No price changes yet. When you change a price, who did it, what changed and from when shows here.
        </p>
      ) : (
        <>
          <ol className="relative space-y-4 pl-5 before:absolute before:bottom-1 before:left-[5px] before:top-1 before:w-px before:bg-[var(--light-border)]">
            <AnimatePresence initial={false}>
              {shown.map((c) => (
                <motion.li key={c.id} layout initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="relative">
                  <span className={cn('absolute -left-5 top-1.5 h-[11px] w-[11px] rounded-full ring-4 ring-white', DOT[c.status])} />
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <p className="font-medium" style={{ fontSize: 'var(--text-small)' }}>
                      From {c.startsLabel.replace(/ too$/, ' (bills already sent)')}
                    </p>
                    <span className={cn('rounded-full px-2 py-0.5', PILL[c.status].cls)} style={{ fontSize: 'var(--text-tiny)' }}>
                      {PILL[c.status].text}
                    </span>
                  </div>
                  <ul className="mt-1 space-y-0.5">
                    {c.fees.map((f) => (
                      <li key={f.categoryId} className="flex flex-wrap items-center gap-1.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                        <span className="font-medium text-[var(--light-text-primary)]">{f.name}</span>
                        {f.kind === 'ADDED' ? <span>added</span> : f.kind === 'REMOVED' ? <span>removed</span> : null}
                        {f.bands.map((b, i) => (
                          <span key={i} className="inline-flex items-center gap-1">
                            {f.bands.length > 1 || b.classLevelIds ? <span>· {b.label}</span> : null}
                            {b.from > 0 && b.to > 0 && (
                              <>
                                <span className="tabular-nums">{naira(b.from, { compact: true })}</span>
                                <ArrowRight className="h-3 w-3" />
                              </>
                            )}
                            {b.to > 0 && <span className="tabular-nums font-medium text-[var(--light-text-primary)]">{naira(b.to, { compact: true })}</span>}
                          </span>
                        ))}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                    {formatDate(c.createdAt)} · {c.requestedBy}
                    {c.decidedBy && c.decidedBy !== c.requestedBy && c.status !== 'CANCELLED' ? ` · ${c.status === 'REJECTED' ? 'rejected' : 'approved'} by ${c.decidedBy}` : ''}
                    {c.effective === 'NOW' && c.status === 'APPLIED'
                      ? ` · ${c.billsChanged.toLocaleString()} bill${c.billsChanged === 1 ? '' : 's'} ${c.netChange >= 0 ? `+${naira(c.netChange)}` : `−${naira(-c.netChange)}`}`
                      : ''}
                    {c.reason ? ` · “${c.reason}”` : ''}
                  </p>
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
          {changes.length > 3 && (
            <button type="button" onClick={() => setAll((v) => !v)} className="mt-3 inline-flex items-center gap-1 font-medium text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-small)' }}>
              {all ? 'Show less' : `Show all ${changes.length}`}
              <ChevronDown className={cn('h-4 w-4 transition-transform', all && 'rotate-180')} />
            </button>
          )}
        </>
      )}
    </section>
  );
}

function Banner({ tone, icon: Icon, children }: { tone: 'amber' | 'blue'; icon: typeof History; children: React.ReactNode }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.22 }}
      className="overflow-hidden"
    >
      <div className={cn('flex flex-wrap items-center gap-3 rounded-2xl border p-3', tone === 'amber' ? 'border-amber-200 bg-amber-50/70' : 'border-blue-200 bg-blue-50/60')}>
        <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl', tone === 'amber' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700')}>
          <Icon className="h-4 w-4" />
        </span>
        {children}
      </div>
    </motion.div>
  );
}

/** "Tuition ₦120k → ₦135k, Sports levy added" */
function summarize(fees: FeeChange[]) {
  const parts = fees.slice(0, 3).map((f) => {
    if (f.kind === 'ADDED') return `${f.name} added`;
    if (f.kind === 'REMOVED') return `${f.name} removed`;
    const b = f.bands[0];
    if (!b) return `${f.name} changed`;
    const where = f.bands.length > 1 ? ' (by class)' : b.classLevelIds ? ` (${b.label})` : '';
    return `${f.name}${where} ${naira(b.from, { compact: true })} → ${naira(b.to, { compact: true })}`;
  });
  return parts.join(', ') + (fees.length > 3 ? ` and ${fees.length - 3} more` : '');
}

const DOT: Record<PriceChangeEntry['status'], string> = {
  APPLIED: 'bg-emerald-500',
  SCHEDULED: 'bg-blue-500',
  PENDING: 'bg-amber-500',
  REJECTED: 'bg-slate-300',
  CANCELLED: 'bg-slate-300',
};

const PILL: Record<PriceChangeEntry['status'], { text: string; cls: string }> = {
  APPLIED: { text: 'Applied', cls: 'bg-emerald-50 text-emerald-700' },
  SCHEDULED: { text: 'Scheduled', cls: 'bg-blue-50 text-blue-700' },
  PENDING: { text: 'Waiting for approval', cls: 'bg-amber-50 text-amber-700' },
  REJECTED: { text: 'Rejected', cls: 'bg-slate-100 text-slate-600' },
  CANCELLED: { text: 'Cancelled', cls: 'bg-slate-100 text-slate-600' },
};
