'use client';

import { useBursaryMode } from '@/components/bursary/access';
import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CalendarRange, FileStack, Plus, Tags, Wallet } from 'lucide-react';
import toast from 'react-hot-toast';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import { Button } from '@/components/ui/Button';
import { PageTransition, TransitionLink } from '@/components/ui/PageTransition';
import { bursaryError, useBillPocketMutation, useGetFeeStructuresQuery, useGetPriceReviewStatusQuery, useListPocketsQuery } from '@/lib/store/api/bursaryApi';
import { AnimatedMoney, BursaryShell, EmptyState, FilterChips, listVariants, naira, rowVariants } from '@/components/bursary/kit';
import { PocketCard, ProgressRing } from '@/components/bursary/pockets';

type Filter = 'ACTIVE' | 'PAUSED' | 'ARCHIVED';

export default function PocketsPage() {
  const { data, isLoading } = useListPocketsQuery();
  const { full, collecting } = useBursaryMode();
  const { data: structuresRes } = useGetFeeStructuresQuery();
  const { data: reviewRes } = useGetPriceReviewStatusQuery();
  const review = reviewRes?.data;
  const [bill] = useBillPocketMutation();
  const [billingId, setBillingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('ACTIVE');

  const all = useMemo(() => data?.data ?? [], [data]);
  const items = all.filter((p) => p.status === filter);
  const legacy = (structuresRes?.data ?? []).filter((s) => !s.pocketId).length;
  const due = all.filter((p) => p.status === 'ACTIVE' && p.pending);

  const totals = useMemo(() => {
    const live = all.filter((p) => p.status !== 'ARCHIVED' && p.current);
    const expected = live.reduce((a, p) => a + (p.current?.expected ?? 0), 0);
    const collected = live.reduce((a, p) => a + (p.current?.collected ?? 0), 0);
    return { expected, collected, outstanding: Math.max(0, expected - collected) };
  }, [all]);

  const doBill = async (id: string) => {
    setBillingId(id);
    try {
      const r = (await bill(id).unwrap()).data;
      toast.success(r.created ? `${r.created.toLocaleString()} bill${r.created === 1 ? '' : 's'} sent` : 'Everyone is already billed');
    } catch (e) {
      toast.error(bursaryError(e, 'Could not bill'));
    } finally {
      setBillingId(null);
    }
  };

  const newButton = (
    <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.ADMIN}>
      <div className="flex items-center gap-2">
        {(review?.plans ?? 0) > 0 && (
          <TransitionLink href="/dashboard/school/bursary/plans/review">
            <Button variant="ghost" size="sm">
              <Tags className="mr-1 h-4 w-4" /> Review prices
            </Button>
          </TransitionLink>
        )}
        <TransitionLink href="/dashboard/school/bursary/plans/new">
          <Button variant="primary" size="sm">
            <Plus className="mr-1 h-4 w-4" /> New fee plan
          </Button>
        </TransitionLink>
      </div>
    </PermissionGate>
  );

  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PageTransition>
        <BursaryShell title="Fee plans" subtitle="Fees grouped into plans that bill themselves — every term, every session, or once." actions={full ? newButton : undefined}>
          {isLoading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-64 animate-pulse rounded-3xl bg-[var(--light-card)]" />
              ))}
            </div>
          ) : all.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[var(--light-border)] bg-[var(--light-surface)]">
              <EmptyState
                icon={Wallet}
                title="Set up your first fee plan"
                body="Start with school fees: type the amounts once and every student is billed each term — new students too, the day they join."
                action={
                  <TransitionLink href="/dashboard/school/bursary/plans/new">
                    <Button variant="primary">
                      <Plus className="mr-1 h-4 w-4" /> Create a fee plan
                    </Button>
                  </TransitionLink>
                }
              />
            </div>
          ) : (
            <>
              {totals.expected > 0 && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center gap-5 rounded-3xl border border-[var(--light-border)] bg-white p-5">
                  <ProgressRing value={totals.collected / totals.expected} size={72} stroke={7}>
                    <span className="tabular-money font-semibold" style={{ fontSize: 'var(--text-small)' }}>
                      {Math.round((totals.collected / totals.expected) * 100)}%
                    </span>
                  </ProgressRing>
                  <div className="min-w-0 flex-1">
                    <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>COLLECTED THIS PERIOD, ALL FEE PLANS</p>
                    <p className="tabular-money text-3xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
                      <AnimatedMoney value={totals.collected} />
                    </p>
                    <p className="tabular-money text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                      of {naira(totals.expected)} · <span className="text-rose-600">{naira(totals.outstanding)} still owed</span>
                    </p>
                  </div>
                </motion.div>
              )}

              <AnimatePresence>
                {due.length > 0 && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[color-mix(in_srgb,var(--agora-blue)_8%,white)] px-4 py-3" style={{ fontSize: 'var(--text-small)' }}>
                      <span className="flex-1 text-[var(--agora-blue)]">
                        <b>{due.length}</b> fee plan{due.length === 1 ? ' is' : 's are'} ready for {due[0].pending!.label}. Auto-billing runs each morning — or bill them now.
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {review?.due && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                    <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.ADMIN}>
                      <TransitionLink
                        href="/dashboard/school/bursary/plans/review"
                        className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 transition hover:border-amber-300"
                        style={{ fontSize: 'var(--text-small)' }}
                      >
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
                          <CalendarRange className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <b>
                            {review.sessionName}{' '}
                            {(review.daysLeft ?? 0) > 0 ? `ends in ${review.daysLeft} day${review.daysLeft === 1 ? '' : 's'}` : 'has ended'}
                          </b>
                          <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                            {review.scheduled > 0
                              ? `${review.scheduled} of ${review.plans} plan${review.plans === 1 ? '' : 's'} already have new prices for next session. Review the rest in one place.`
                              : 'Set next session’s prices for every plan in one place — they start on the first bill of the new session.'}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-amber-800">
                          Review prices <ArrowRight className="h-4 w-4" />
                        </span>
                      </TransitionLink>
                    </PermissionGate>
                  </motion.div>
                )}
              </AnimatePresence>

              <FilterChips
                layoutId="pocket-filter"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'ACTIVE', label: 'Active', count: all.filter((p) => p.status === 'ACTIVE').length },
                  { value: 'PAUSED', label: 'Paused', count: all.filter((p) => p.status === 'PAUSED').length },
                  { value: 'ARCHIVED', label: 'Archived' },
                ]}
              />

              <motion.div key={filter} variants={listVariants} initial="hidden" animate="show" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {items.map((p) => (
                  <motion.div key={p.id} variants={rowVariants}>
                    <PocketCard p={p} onBill={full ? () => doBill(p.id) : undefined} billing={billingId === p.id} collecting={collecting} />
                  </motion.div>
                ))}
                {filter === 'ACTIVE' && full && (
                  <motion.div variants={rowVariants}>
                    <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.ADMIN}>
                      <TransitionLink
                        href="/dashboard/school/bursary/plans/new"
                        className="flex h-full min-h-56 flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-[var(--light-border)] text-[var(--light-text-muted)] transition hover:border-[var(--agora-blue)] hover:text-[var(--agora-blue)]"
                      >
                        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--light-card)]">
                          <Plus className="h-6 w-6" />
                        </span>
                        <span className="font-medium" style={{ fontSize: 'var(--text-body)' }}>New fee plan</span>
                        <span style={{ fontSize: 'var(--text-tiny)' }}>Bus, hostel, a trip…</span>
                      </TransitionLink>
                    </PermissionGate>
                  </motion.div>
                )}
              </motion.div>
              {items.length === 0 && filter !== 'ACTIVE' && (
                <p className="py-6 text-center text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                  No {filter.toLowerCase()} fee plans.
                </p>
              )}
            </>
          )}

          {legacy > 0 && (
            <TransitionLink href="/dashboard/school/bursary/structures" className="flex items-center gap-3 rounded-2xl border border-[var(--light-border)] bg-white px-4 py-3 transition hover:border-slate-300" style={{ fontSize: 'var(--text-small)' }}>
              <FileStack className="h-4 w-4 text-[var(--light-text-muted)]" />
              <span className="flex-1">
                {legacy} older fee structure{legacy === 1 ? '' : 's'} <span className="text-[var(--light-text-muted)]">— bills made before fee plans</span>
              </span>
              <ArrowRight className="h-4 w-4 text-[var(--light-text-muted)]" />
            </TransitionLink>
          )}
        </BursaryShell>
      </PageTransition>
    </ProtectedRoute>
  );
}
