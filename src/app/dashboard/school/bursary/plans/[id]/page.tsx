'use client';

/**
 * One pocket: how much is in, who has paid and who hasn't.
 *
 * Built for a school-wide list (hundreds to thousands of students): class tiles give the shape at a
 * glance and filter on tap, status tabs carry live counts, search is debounced, and the roster loads
 * page by page as you scroll. Rows open the invoice; the wallet button records a payment in place.
 */

import { Segmented } from '@/components/ui/Segmented';
import { useBursaryMode } from '@/components/bursary/access';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { ArrowDownUp, Archive, BellRing, CheckCircle2, ChevronLeft, ChevronRight, Clock3, Loader2, MoreHorizontal, Pause, Pencil, Play, Repeat, Search, Wallet, X, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PageTransition, SharedElement, TransitionLink } from '@/components/ui/PageTransition';
import { BodyPortal } from '@/components/ui/BodyPortal';
import { PermissionResource, PermissionType, useCurrentAdminPermissions } from '@/hooks/usePermissions';
import { cn } from '@/lib/utils';
import {
  PocketDetail,
  PocketRoster,
  RosterQuery,
  RosterRow,
  bursaryError,
  useBillPocketMutation,
  useGetPocketUnbilledQuery,
  useGetPocketQuery,
  useGetPocketRosterQuery,
  useSetPocketStatusMutation,
} from '@/lib/store/api/bursaryApi';
import { AnimatedMoney, Avatar, BursaryShell, EmptyState, StatusPill, formatDate, naira } from '@/components/bursary/kit';
import { InvoiceDrawer } from '@/components/bursary/InvoiceDrawer';
import { RecordPaymentModal } from '@/components/bursary/RecordPaymentModal';
import { priceLabel } from '@/components/bursary/pockets';
import { PriceBanners, PriceHistoryCard } from '@/components/bursary/PlanPrices';
import { RemindSheet } from '@/components/bursary/RemindSheet';
import { RECURRENCE_LABEL, templateFor } from '@/components/bursary/feeTemplates';

type StatusFilter = NonNullable<RosterQuery['status']>;
type Sort = NonNullable<RosterQuery['sort']>;
const PAGE_SIZE = 12;
/** Rows fetched per term in one go (the server's limit). */
const FULL_ROSTER = 5000;

/** Same rules the server used: class tiles cover the whole term, status counts follow the class filter. */
function filterRoster(
  all: PocketRoster,
  f: { status: StatusFilter; classLevelId?: string; q: string; sort: Sort; page: number },
): PocketRoster {
  // "section:PRIMARY" filters a whole section; otherwise a class (or "none" for unassigned).
  const section = f.classLevelId?.startsWith('section:') ? f.classLevelId.slice(8) : null;
  const inClass = section
    ? all.rows.filter((r) => r.section === section)
    : f.classLevelId
      ? all.rows.filter((r) => (f.classLevelId === 'none' ? !r.classLevelId : r.classLevelId === f.classLevelId))
      : all.rows;
  const statusCounts = {
    ALL: inClass.length,
    PAID: inClass.filter((r) => r.status === 'PAID').length,
    PARTIAL: inClass.filter((r) => r.status === 'PARTIAL').length,
    UNPAID: inClass.filter((r) => r.status === 'UNPAID').length,
    OVERDUE: inClass.filter((r) => r.overdue).length,
  };
  let rows = inClass;
  if (f.status === 'OVERDUE') rows = rows.filter((r) => r.overdue);
  else if (f.status !== 'ALL') rows = rows.filter((r) => r.status === f.status);
  const needle = f.q.toLowerCase();
  if (needle) {
    rows = rows.filter((r) => r.name.toLowerCase().includes(needle) || r.invoiceNumber.toLowerCase().includes(needle) || (r.publicId ?? '').toLowerCase().includes(needle));
  }
  const rank = (r: RosterRow) => (r.overdue ? 0 : r.status === 'UNPAID' ? 1 : r.status === 'PARTIAL' ? 2 : 3);
  rows = [...rows].sort((a, b) =>
    f.sort === 'name'
      ? a.name.localeCompare(b.name)
      : f.sort === 'balance'
        ? b.balance - a.balance || a.name.localeCompare(b.name)
        : f.sort === 'paid'
          ? rank(b) - rank(a) || a.name.localeCompare(b.name)
          : rank(a) - rank(b) || a.name.localeCompare(b.name),
  );
  // Clamp: a filter can shrink the list below the page someone was on.
  const page = Math.min(Math.max(1, f.page), Math.max(1, Math.ceil(rows.length / PAGE_SIZE)));
  return { ...all, statusCounts, rows: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: rows.length, page, pageSize: PAGE_SIZE };
}
const EASE = [0.22, 1, 0.36, 1] as const;

export default function PocketPage() {
  const { id } = useParams<{ id: string }>();
  const { hasPermission } = useCurrentAdminPermissions();
  const canAdmin = hasPermission(PermissionResource.BURSARY, PermissionType.ADMIN);
  const canWrite = hasPermission(PermissionResource.BURSARY, PermissionType.WRITE);

  const { data: pocketRes, isLoading } = useGetPocketQuery(id);
  const pocket = pocketRes?.data;

  // ---- roster filters (any change starts again from page 1)
  const [cycleId, setCycleId] = useState<string | undefined>();
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [classLevelId, setClassLevelId] = useState<string | undefined>();
  const [sort, setSort] = useState<Sort>('status');
  const [query, setQuery] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(query.trim());
      setPage(1);
    }, 120);
    return () => clearTimeout(t);
  }, [query]);

  const refilter = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };

  // The whole term's roster comes down once; class, status, search, sort and paging all happen
  // here, so filters answer instantly instead of waiting on the server each time.
  const { data: rosterRes, isFetching: loadingRoster } = useGetPocketRosterQuery({ id, cycleId, pageSize: FULL_ROSTER }, { skip: !pocket });
  const roster = useMemo(
    () => (rosterRes?.data ? filterRoster(rosterRes.data, { status, classLevelId, q, sort, page }) : undefined),
    [rosterRes, status, classLevelId, q, sort, page],
  );
  const rows = roster?.rows ?? [];
  const pages = roster ? Math.max(1, Math.ceil(roster.total / PAGE_SIZE)) : 1;
  const listTop = useRef<HTMLElement>(null);
  const goTo = (p: number) => {
    setPage(p);
    // Keep the list in view when a page changes from the pager at its foot.
    const top = listTop.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) listTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // "/" jumps to search, as in most list tools.
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const [openInvoice, setOpenInvoice] = useState<string | null>(null);
  const [paying, setPaying] = useState<RosterRow | null>(null);

  if (isLoading || !pocket) {
    return (
      <ProtectedRoute roles={['SCHOOL_ADMIN']}>
        <PageTransition>
          <div className="space-y-4">
            <div className="h-56 animate-pulse rounded-3xl bg-[var(--light-card)]" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-20 animate-pulse rounded-2xl bg-[var(--light-card)]" />
              ))}
            </div>
          </div>
        </PageTransition>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PageTransition>
        <BursaryShell title={pocket.name} subtitle={pocket.description ?? undefined} back={{ href: '/dashboard/school/bursary/plans', label: 'Fee plans' }}>
          <Hero pocket={pocket} roster={roster} canAdmin={canAdmin} canRemind={canWrite} classFiltered={!!classLevelId} onBilled={() => setPage(1)} />
          <PriceBanners pocketId={pocket.id} />

          {roster && roster.cycles.length > 1 && (
            <CycleTabs cycles={roster.cycles} value={roster.cycle?.id} onChange={refilter(setCycleId)} />
          )}

          {!roster ? (
            <div className="h-40 animate-pulse rounded-2xl bg-[var(--light-card)]" />
          ) : !roster.cycle ? (
            <div className="rounded-3xl border border-dashed border-[var(--light-border)] bg-white">
              <EmptyState
                icon={Wallet}
                title="Nobody billed yet"
                body={pocket.pending ? `Bill ${pocket.pending.label} to see who has paid.` : 'When this fee plan bills, everyone who owes it shows up here.'}
              />
            </div>
          ) : (
            <LayoutGroup>
              <StatusTabs counts={roster.statusCounts} value={status} onChange={refilter(setStatus)} />

              {roster.classes.length > 1 && <ClassTiles classes={roster.classes} value={classLevelId} onChange={refilter(setClassLevelId)} />}

              <section ref={listTop} className="scroll-mt-20 overflow-hidden rounded-3xl border border-[var(--light-border)] bg-white">
                <div className="flex flex-wrap items-center gap-2 border-b border-[var(--light-border)] p-3">
                  <div className="relative min-w-[12rem] flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--light-text-muted)]" />
                    <input
                      ref={searchRef}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Find a student — name or ID   ( / )"
                      className="w-full rounded-xl bg-[var(--light-card)] py-2 pl-9 pr-8 outline-none transition focus:bg-white focus:ring-2 focus:ring-[var(--agora-blue)]"
                      style={{ fontSize: 'var(--text-small)' }}
                    />
                    {query && (
                      <button type="button" onClick={() => setQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--light-text-muted)] hover:bg-[var(--light-hover)]" aria-label="Clear search">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <label className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--light-card)] px-3 py-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                    <ArrowDownUp className="h-3.5 w-3.5" />
                    <select value={sort} onChange={(e) => refilter(setSort)(e.target.value as Sort)} className="bg-transparent text-[var(--light-text-primary)] outline-none" aria-label="Order the list">
                      <option value="status">Unpaid first</option>
                      <option value="paid">Paid first</option>
                      <option value="name">Name (A–Z)</option>
                    </select>
                  </label>
                  <span className="tabular-money ml-auto flex items-center gap-1.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                    {loadingRoster && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {roster.total.toLocaleString()} student{roster.total === 1 ? '' : 's'}
                  </span>
                </div>

                {rows.length === 0 && !loadingRoster ? (
                  <EmptyState
                    icon={status === 'PAID' ? Wallet : CheckCircle2}
                    title={q ? `No one matches “${q}”` : status === 'ALL' ? 'No students here' : status === 'PAID' ? 'Nobody has paid in full yet' : 'Everyone here is sorted'}
                    body={q ? 'Try a different spelling or their student ID.' : undefined}
                  />
                ) : (
                  <ul className="divide-y divide-[var(--light-border)]">
                    {rows.map((r, i) => (
                      <RosterItem key={r.invoiceId} row={r} index={i} canPay={canWrite} onOpen={() => setOpenInvoice(r.invoiceId)} onPay={() => setPaying(r)} />
                    ))}
                  </ul>
                )}

                {pages > 1 && <Pager page={roster.page} pages={pages} total={roster.total} onChange={goTo} />}
              </section>
            </LayoutGroup>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <Contents pocket={pocket} />
            <PriceHistoryCard pocketId={pocket.id} />
          </div>
        </BursaryShell>

        <InvoiceDrawer invoiceId={openInvoice} onClose={() => setOpenInvoice(null)} />
        <RecordPaymentModal
          isOpen={!!paying}
          onClose={() => setPaying(null)}
          invoiceId={paying?.invoiceId}
          student={paying ? { id: paying.studentId, name: paying.name, publicId: paying.publicId, profileImage: paying.profileImage, className: paying.className } : null}
        />
      </PageTransition>
    </ProtectedRoute>
  );
}

// ------------------------------------------------------------------ hero

function Hero({
  pocket,
  roster,
  canAdmin,
  canRemind,
  classFiltered,
  onBilled,
}: {
  pocket: PocketDetail;
  roster?: PocketRoster;
  canAdmin: boolean;
  canRemind: boolean;
  classFiltered: boolean;
  onBilled: () => void;
}) {
  const t = templateFor(pocket.template);
  const Icon = t.icon;
  const { full } = useBursaryMode();
  const [bill, { isLoading: billing }] = useBillPocketMutation();
  const [setStatus, { isLoading: changing }] = useSetPocketStatusMutation();
  const [reminding, setReminding] = useState(false);
  // Until the student list arrives, the plan's own figures for its latest bill fill the card (never a fake ₦0).
  const latest = pocket.cycles[0];
  const totals = roster?.totals ?? (latest ? { expected: latest.expected ?? 0, collected: latest.collected ?? 0, outstanding: latest.outstanding ?? 0 } : undefined);
  const cycleLabel = roster?.cycle?.label ?? latest?.label;
  const due = latest?.dueDate ?? pocket.dueDate;
  const { data: unbilledRes } = useGetPocketUnbilledQuery(pocket.id, { skip: !latest });
  const unbilled = unbilledRes?.data;
  const owing = roster ? roster.statusCounts.UNPAID + roster.statusCounts.PARTIAL : 0;
  const rate = totals?.expected ? totals.collected / totals.expected : 0;
  const paused = pocket.status !== 'ACTIVE';

  const doBill = async () => {
    try {
      const r = (await bill(pocket.id).unwrap()).data;
      onBilled();
      toast.success(r.created ? `${r.created.toLocaleString()} bill${r.created === 1 ? '' : 's'} sent` : 'Everyone is already billed');
    } catch (e) {
      toast.error(bursaryError(e, 'Could not bill'));
    }
  };
  const doStatus = async (s: PocketDetail['status']) => {
    try {
      await setStatus({ id: pocket.id, status: s }).unwrap();
      toast.success(s === 'ACTIVE' ? 'Resumed' : s === 'PAUSED' ? 'Paused — no new bills until you resume' : 'Archived');
    } catch (e) {
      toast.error(bursaryError(e));
    }
  };

  const overdueNow = !!due && new Date(due) < new Date() && (totals?.outstanding ?? 0) > 0;
  const paidCount = roster?.cycle ? roster.statusCounts.PAID : latest?.paid;
  const students = roster?.cycle ? roster.totals.students : latest?.students;
  const howOften =
    pocket.status === 'PAUSED'
      ? 'Paused · no new bills until you resume'
      : pocket.status === 'ARCHIVED'
      ? 'Archived · no new bills'
      : `${RECURRENCE_LABEL[pocket.recurrence]}${pocket.recurrence !== 'ONE_OFF' ? (pocket.autoBill ? ' · bills itself' : ' · you send each bill') : ''}`;

  return (
    <section className="rounded-2xl border border-[var(--light-border)] bg-[var(--light-surface)] p-4 shadow-[0_1px_2px_rgba(2,23,61,0.04)] sm:p-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        {/* The plan, as a card */}
        <SharedElement name={`pocket-face-${pocket.id}`}>
          <div
            className={cn(
              'relative flex min-h-[210px] flex-col justify-between overflow-hidden rounded-2xl p-5 text-white shadow-[0_12px_30px_-12px_rgba(2,23,61,0.55)] transition-[filter]',
              paused && 'grayscale-[0.7]',
            )}
            style={{
              background:
                'repeating-linear-gradient(135deg, rgba(255,255,255,0.035) 0 2px, transparent 2px 14px), linear-gradient(140deg, #0a1a3f 0%, #10306f 55%, var(--agora-blue) 130%)',
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <p className="truncate font-semibold uppercase tracking-[0.14em] opacity-90" style={{ fontSize: 'var(--text-tiny)' }}>
                {cycleLabel ?? 'Not billed yet'}
              </p>
              <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br ring-1 ring-white/25', t.tone)}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <div>
              <p className="opacity-60" style={{ fontSize: '0.65rem', letterSpacing: '0.12em' }}>
                COLLECTED
              </p>
              <p className="tabular-money text-3xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
                <AnimatedMoney value={totals?.collected ?? 0} />
              </p>
            </div>
            <div>
              <div className="relative h-1.5 overflow-hidden rounded-full bg-white/15">
                <motion.div
                  className="absolute inset-y-0 left-0 rounded-full bg-emerald-400"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, rate * 100)}%` }}
                  transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
              <p className="tabular-money mt-2 flex justify-between opacity-75" style={{ fontSize: 'var(--text-tiny)' }}>
                <span>of {naira(totals?.expected ?? 0)} billed</span>
                <span className="font-semibold">{Math.round(rate * 100)}%</span>
              </p>
            </div>
          </div>
        </SharedElement>

        {/* Where it stands, and what to do */}
        <div className="flex min-w-0 flex-col gap-4">
          <div className="grid grid-cols-3 divide-x divide-[var(--light-border)] rounded-xl border border-[var(--light-border)]">
            <PlanFigure label="Still owed" value={totals ? naira(totals.outstanding) : '—'} tone={totals?.outstanding ? 'text-[var(--light-text-primary)]' : 'text-emerald-600'} />
            <PlanFigure label="Paid in full" value={paidCount !== undefined ? paidCount.toLocaleString() : '—'} of={students} />
            <PlanFigure
              label="Due"
              value={due ? shortDate(due) : '—'}
              sub={due ? fromToday(due) : undefined}
              tone={overdueNow ? 'text-rose-600' : undefined}
            />
          </div>

          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[auto_minmax(0,1fr)]" style={{ fontSize: 'var(--text-small)' }}>
            <dt className="text-[var(--light-text-muted)]">Charged</dt>
            <dd className="flex items-center gap-1.5 font-medium">
              {paused ? <Pause className="h-3.5 w-3.5 text-amber-600" /> : <Repeat className="h-3.5 w-3.5 text-[var(--light-text-muted)]" />}
              {howOften}
            </dd>
            <dt className="text-[var(--light-text-muted)]">Per student</dt>
            <dd>
              {priceLabel(pocket.priceRange)}
              {pocket.priceRange.optional > 0 && <span className="text-[var(--light-text-muted)]"> · +{naira(pocket.priceRange.optional)} optional</span>}
            </dd>
            <dt className="text-[var(--light-text-muted)]">Last bill</dt>
            <dd>{latest?.publishedAt ? `Sent ${shortDate(latest.publishedAt)} (${fromToday(latest.publishedAt)})` : 'Not sent yet'}</dd>
          </dl>

          {pocket.pending && !paused && canAdmin && full && (
            <motion.button
              type="button"
              onClick={doBill}
              disabled={billing}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center justify-between gap-3 rounded-xl bg-[color-mix(in_srgb,var(--agora-blue)_8%,white)] px-3.5 py-2.5 text-left transition hover:bg-[color-mix(in_srgb,var(--agora-blue)_13%,white)] disabled:opacity-70"
            >
              <span style={{ fontSize: 'var(--text-small)' }}>
                <span className="block font-semibold text-[var(--agora-blue)]">{pocket.pending.label} is ready to bill</span>
                <span className="text-[var(--light-text-muted)]">
                  Send this plan&rsquo;s bills for the new period now.
                  {pocket.waiting?.length ? ` ${pocket.waiting.join(' and ')} bill${pocket.waiting.length === 1 ? 's' : ''} when ${pocket.waiting.length === 1 ? 'its' : 'their'} term starts.` : ''}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--agora-blue)] px-3.5 py-1.5 font-semibold text-white" style={{ fontSize: 'var(--text-small)' }}>
                {billing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />} Bill now
              </span>
            </motion.button>
          )}

          {full && !pocket.pending && !paused && !!pocket.waiting?.length && pocket.recurrence !== 'ONE_OFF' && (
            <p className="flex items-center gap-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
              <Clock3 className="h-4 w-4 shrink-0" />
              {pocket.waiting.join(' and ')} {pocket.waiting.length === 1 ? 'has' : 'have'} no {pocket.recurrence === 'PER_SESSION' ? 'session' : 'term'} running yet.
              {' '}{pocket.waiting.length === 1 ? 'Its' : 'Their'} bills go out {pocket.autoBill ? 'automatically ' : ''}once it starts.
            </p>
          )}

          {full && !!unbilled?.count && !pocket.pending && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5"
            >
              <span className="min-w-0" style={{ fontSize: 'var(--text-small)' }}>
                <span className="block font-semibold text-amber-900">
                  {unbilled.count.toLocaleString()} student{unbilled.count === 1 ? '' : 's'} on this plan {unbilled.count === 1 ? 'hasn’t' : 'haven’t'} been billed
                </span>
                <span className="block truncate text-amber-800">
                  {unbilled.classes.map((c) => `${c.name} (${c.count})`).join(', ')}
                  {pocket.autoBill && !paused ? ' · billed automatically each morning, or now' : ''}
                </span>
              </span>
              {canAdmin && !paused && (
                <button
                  type="button"
                  onClick={doBill}
                  disabled={billing}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amber-600 px-3.5 py-1.5 font-semibold text-white transition hover:bg-amber-700 disabled:opacity-70"
                  style={{ fontSize: 'var(--text-small)' }}
                >
                  {billing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />} Bill them now
                </button>
              )}
            </motion.div>
          )}

          {(canAdmin || canRemind) && (
            <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-[var(--light-border)] pt-3">
              {canAdmin && full && pocket.status !== 'ARCHIVED' && (
                <TransitionLink href={`/dashboard/school/bursary/plans/${pocket.id}/edit`}>
                  <PlanAction primary>
                    <Pencil className="h-4 w-4" /> Edit plan
                  </PlanAction>
                </TransitionLink>
              )}
              <div className="ml-auto">
                <PlanMenu
                  light
                  items={[
                    canRemind && full && roster?.cycle
                      ? {
                          key: 'remind',
                          icon: BellRing,
                          label: 'Send a reminder now',
                          hint: owing > 0 || classFiltered ? `To everyone who still owes${classFiltered ? ' in this class' : ''}` : 'Everyone has paid',
                          disabled: !(owing > 0 || classFiltered),
                          onSelect: () => setReminding(true),
                        }
                      : null,
                    canAdmin && full
                      ? pocket.status === 'ACTIVE'
                        ? { key: 'pause', icon: Pause, label: 'Pause', hint: 'No new bills until you resume', disabled: changing, onSelect: () => doStatus('PAUSED') }
                        : { key: 'resume', icon: Play, label: pocket.status === 'ARCHIVED' ? 'Restore' : 'Resume', disabled: changing, onSelect: () => doStatus('ACTIVE') }
                      : null,
                    canAdmin && pocket.status !== 'ARCHIVED'
                      ? { key: 'archive', icon: Archive, label: 'Archive', hint: 'Stop billing and hide it. Bills already sent stay.', danger: true, confirm: 'Archive this plan?', disabled: changing, onSelect: () => doStatus('ARCHIVED') }
                      : null,
                  ]}
                />
              </div>
            </div>
          )}
        </div>
      </div>
      <RemindSheet open={reminding} onClose={() => setReminding(false)} pocket={pocket} counts={classFiltered ? null : roster?.statusCounts ?? null} />
    </section>
  );
}

function PlanFigure({ label, value, of, sub, tone }: { label: string; value: string; of?: number; sub?: string; tone?: string }) {
  return (
    <div className="min-w-0 px-3 py-2.5">
      <p className="truncate text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
        {label}
      </p>
      <p className={cn('tabular-money truncate font-semibold', tone)} style={{ fontSize: 'var(--text-body)' }}>
        {value}
        {of !== undefined && value !== '—' && <span className="font-normal text-[var(--light-text-muted)]"> / {of.toLocaleString()}</span>}
      </p>
      {sub && (
        <p className={cn('truncate', tone ?? 'text-[var(--light-text-muted)]')} style={{ fontSize: '0.7rem' }}>
          {sub}
        </p>
      )}
    </div>
  );
}

function PlanAction({ children, onClick, disabled, title, primary }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean; title?: string; primary?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium transition disabled:opacity-60',
        primary
          ? 'bg-[var(--agora-blue)] text-white hover:brightness-110'
          : 'border border-[var(--light-border)] text-[var(--light-text-secondary)] hover:border-slate-300 hover:text-[var(--light-text-primary)]',
      )}
      style={{ fontSize: 'var(--text-small)' }}
    >
      {children}
    </button>
  );
}

type MenuItem = {
  key: string;
  icon: typeof Pause;
  label: string;
  hint?: string;
  disabled?: boolean;
  danger?: boolean;
  /** Ask once more inside the menu before acting. */
  confirm?: string;
  onSelect: () => void;
};

/** The plan's "…" menu: less frequent actions, kept out of the header. Rendered on the body so the card can't clip it. */
function PlanMenu({ items, light }: { items: Array<MenuItem | null | false>; light?: boolean }) {
  const list = items.filter((x): x is MenuItem => !!x);
  const btn = useRef<HTMLButtonElement>(null);
  const [at, setAt] = useState<{ top: number; right: number } | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  useEffect(() => {
    if (!at) return;
    const close = () => {
      setAt(null);
      setConfirming(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [at]);

  if (!list.length) return null;
  const open = () => {
    const r = btn.current!.getBoundingClientRect();
    setAt({ top: r.bottom + 8, right: window.innerWidth - r.right });
  };

  return (
    <>
      <button
        ref={btn}
        type="button"
        onClick={() => (at ? setAt(null) : open())}
        aria-label="More actions"
        aria-haspopup="menu"
        aria-expanded={!!at}
        className={cn('grid h-9 w-9 place-items-center rounded-full transition', light ? (at ? 'bg-slate-200 text-[var(--light-text-primary)]' : 'text-[var(--light-text-secondary)] hover:bg-slate-100') : at ? 'bg-white/30 backdrop-blur' : 'bg-white/15 backdrop-blur hover:bg-white/25')}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      <BodyPortal>
        <AnimatePresence>
          {at && (
            <>
              <div className="fixed inset-0 z-[60]" onClick={() => (setAt(null), setConfirming(null))} />
              <motion.div
                role="menu"
                initial={{ opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.14 }}
                style={{ top: at.top, right: at.right, transformOrigin: 'top right' }}
                className="fixed z-[61] w-72 overflow-hidden rounded-2xl border border-[var(--light-border)] bg-white p-1.5 text-[var(--light-text-primary)] shadow-[0_16px_40px_rgba(2,23,61,0.16)]"
              >
                {list.map((it) => {
                  const Icon = it.icon;
                  const asking = confirming === it.key;
                  return (
                    <button
                      key={it.key}
                      type="button"
                      role="menuitem"
                      disabled={it.disabled}
                      onClick={() => {
                        if (it.confirm && !asking) return setConfirming(it.key);
                        setAt(null);
                        setConfirming(null);
                        it.onSelect();
                      }}
                      className={cn(
                        'flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-50',
                        asking ? 'bg-rose-600 text-white' : it.danger ? 'hover:bg-rose-50' : 'hover:bg-slate-50',
                      )}
                    >
                      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', asking ? 'text-white' : it.danger ? 'text-rose-600' : 'text-[var(--light-text-muted)]')} />
                      <span className="min-w-0">
                        <span className={cn('block font-medium', !asking && it.danger && 'text-rose-700')} style={{ fontSize: 'var(--text-small)' }}>
                          {asking ? `${it.confirm} Click again` : it.label}
                        </span>
                        {it.hint && (
                          <span className={cn('block', asking ? 'text-white/80' : 'text-[var(--light-text-muted)]')} style={{ fontSize: 'var(--text-tiny)' }}>
                            {it.hint}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </BodyPortal>
    </>
  );
}


function shortDate(d: string) {
  return new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
}

function fromToday(d: string) {
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
  if (days === 0) return 'today';
  if (days > 0) return `in ${days} day${days === 1 ? '' : 's'}`;
  return `${-days} day${days === -1 ? '' : 's'} ago`;
}


// ------------------------------------------------------------------ filters

function CycleTabs({ cycles, value, onChange }: { cycles: PocketRoster['cycles']; value?: string; onChange: (id: string) => void }) {
  return (
    <Segmented
      aria-label="Billing cycle"
      className="max-w-full overflow-x-auto"
      value={value ?? ''}
      onChange={onChange}
      options={cycles.map((c) => ({ value: c.id, label: c.label }))}
    />
  );
}

const STATUS_TABS: Array<{ value: StatusFilter; label: string; dot: string }> = [
  { value: 'ALL', label: 'Everyone', dot: 'bg-slate-400' },
  { value: 'UNPAID', label: 'Not paid', dot: 'bg-slate-500' },
  { value: 'PARTIAL', label: 'Part paid', dot: 'bg-amber-500' },
  { value: 'OVERDUE', label: 'Overdue', dot: 'bg-rose-500' },
  { value: 'PAID', label: 'Paid', dot: 'bg-emerald-500' },
];

function StatusTabs({ counts, value, onChange }: { counts: PocketRoster['statusCounts']; value: StatusFilter; onChange: (s: StatusFilter) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {STATUS_TABS.map((s) => {
        const on = s.value === value;
        return (
          <button key={s.value} type="button" onClick={() => onChange(s.value)} className={cn('relative rounded-2xl border p-3 text-left transition-colors', on ? 'border-transparent' : 'border-[var(--light-border)] bg-white hover:border-slate-300')}>
            {on && <motion.span layoutId="status-tab" className="absolute inset-0 rounded-2xl bg-[var(--light-text-primary)]" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
            <span className={cn('relative flex items-center gap-1.5', on ? 'text-white/80' : 'text-[var(--light-text-muted)]')} style={{ fontSize: 'var(--text-tiny)' }}>
              <span className={cn('h-2 w-2 rounded-full', s.dot)} /> {s.label}
            </span>
            <span className={cn('tabular-money relative block text-2xl font-semibold', on && 'text-white')} style={{ fontFamily: 'var(--font-heading)' }}>
              <AnimatedCount value={counts[s.value]} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Class tiles, tinted from red to green by how much of the class has paid. Tap one to filter. */
function ClassTiles({ classes, value, onChange }: { classes: PocketRoster['classes']; value?: string; onChange: (id: string | undefined) => void }) {
  const sorted = useMemo(() => [...classes].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })), [classes]);
  const [open, setOpen] = useState(false);
  const chosenSection = value?.startsWith('section:') ? value.slice(8) : null;
  const chosen = value && !chosenSection ? sorted.find((c) => c.classLevelId === value) : undefined;
  // Schools with more than one section: tiles grouped under each, and a section can be picked whole.
  const sections = useMemo(() => {
    const m = new Map<string, typeof sorted>();
    for (const c of sorted) m.set(c.section ?? '', [...(m.get(c.section ?? '') ?? []), c]);
    const order = ['PRIMARY', 'SECONDARY', 'TERTIARY'];
    const rank = (k: string) => (order.includes(k) ? order.indexOf(k) : order.length);
    return [...m.entries()].sort(([a], [b]) => rank(a) - rank(b));
  }, [sorted]);
  // Collapsed summary: the class furthest behind, so the useful fact shows without opening.
  const behind = useMemo(
    () => [...sorted].filter((c) => c.expected > 0).sort((a, b) => a.collected / a.expected - b.collected / b.expected)[0],
    [sorted],
  );
  return (
    <div className="rounded-2xl border border-[var(--light-border)] bg-white">
      <div className="flex items-center justify-between gap-3 px-4 py-2.5">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <motion.span animate={{ rotate: open ? 90 : 0 }} transition={{ duration: 0.18 }} className="text-[var(--light-text-muted)]">
            <ChevronRight className="h-4 w-4" />
          </motion.span>
          <span className="font-semibold" style={{ fontSize: 'var(--text-small)' }}>
            By class
          </span>
          <span className="truncate text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            {chosenSection
              ? `Showing all ${sectionLabel(chosenSection).toLowerCase()}`
              : chosen
              ? `Showing ${chosen.name}`
              : `${sorted.length} classes${behind ? ` · furthest behind: ${behind.name} (${Math.round((behind.collected / behind.expected) * 100)}%)` : ''}`}
          </span>
        </button>
        <AnimatePresence>
          {value && (
            <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} type="button" onClick={() => onChange(undefined)} className="inline-flex items-center gap-1 text-[var(--agora-blue)] hover:underline" style={{ fontSize: 'var(--text-tiny)' }}>
              <X className="h-3 w-3" /> All classes
            </motion.button>
          )}
        </AnimatePresence>
      </div>
      <AnimatePresence initial={false}>
        {open && (
      <motion.div
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: 'auto', opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        transition={{ duration: 0.22, ease: EASE }}
        className="overflow-hidden"
      >
      {sections.map(([section, list], si) => (
      <div key={section || 'none'} className={cn('px-3 pb-3', si > 0 && 'pt-1')}>
        {sections.length > 1 && (
          <button
            type="button"
            onClick={() => onChange(value === `section:${section}` ? undefined : `section:${section}`)}
            className={cn(
              'mb-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold uppercase tracking-wide transition',
              value === `section:${section}` ? 'bg-[var(--agora-blue)] text-white' : 'text-[var(--light-text-muted)] hover:bg-[var(--light-hover)]',
            )}
            style={{ fontSize: '0.68rem' }}
          >
            {section ? sectionLabel(section) : 'Other'} · {list.reduce((a, c) => a + c.students, 0)} students
          </button>
        )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {list.map((c, i) => {
          const pct = c.expected ? c.collected / c.expected : 0;
          const hue = Math.round(pct * 140);
          const on = c.classLevelId === value;
          const dim = value && !on && value !== `section:${section}`;
          return (
            <motion.button
              key={c.classLevelId ?? 'none'}
              type="button"
              onClick={() => onChange(on ? undefined : (c.classLevelId ?? undefined))}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: dim ? 0.45 : 1, y: 0, transition: { delay: i * 0.02 } }}
              whileHover={{ y: -2 }}
              className={cn('relative overflow-hidden rounded-2xl border p-3 text-left transition-shadow', on ? 'shadow-md ring-2 ring-[var(--agora-blue)]' : 'border-transparent')}
              style={{ background: `hsl(${hue} 70% 96%)`, borderColor: `hsl(${hue} 50% 88%)` }}
            >
              <span className="block truncate font-semibold" style={{ fontSize: 'var(--text-small)' }}>{c.name}</span>
              <span className="tabular-money block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                {c.paid}/{c.students} paid
              </span>
              <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-white/80">
                <motion.span className="block h-full rounded-full" style={{ background: `hsl(${hue} 65% 42%)` }} initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} transition={{ duration: 0.8, ease: EASE }} />
              </span>
              <span className="tabular-money mt-1 block font-medium" style={{ fontSize: 'var(--text-tiny)', color: `hsl(${hue} 65% 30%)` }}>
                {Math.round(pct * 100)}% · {naira(c.expected - c.collected, { compact: true })} owed
              </span>
            </motion.button>
          );
        })}
      </div>
      </div>
      ))}
      </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ------------------------------------------------------------------ roster

const sectionLabel = (t: string) => ({ PRIMARY: 'Primary', SECONDARY: 'Secondary', TERTIARY: 'Tertiary' })[t] ?? t.charAt(0) + t.slice(1).toLowerCase();

function Pager({ page, pages, total, onChange }: { page: number; pages: number; total: number; onChange: (p: number) => void }) {
  // First, last, and the pages around the current one; gaps become "…".
  const nums = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const from = (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);
  const btn = 'grid h-8 min-w-8 place-items-center rounded-lg px-2 font-medium transition disabled:opacity-40';
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--light-border)] px-4 py-2.5" style={{ fontSize: 'var(--text-small)' }}>
      <span className="tabular-money text-[var(--light-text-muted)]">
        {from}–{to} of {total.toLocaleString()}
      </span>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => onChange(page - 1)} disabled={page <= 1} className={cn(btn, 'hover:bg-[var(--light-hover)]')} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </button>
        {nums.map((n, i) => (
          <span key={n} className="flex items-center gap-1">
            {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-[var(--light-text-muted)]">…</span>}
            <button
              type="button"
              onClick={() => onChange(n)}
              aria-current={n === page ? 'page' : undefined}
              className={cn(btn, 'tabular-money', n === page ? 'bg-[var(--agora-blue)] text-white' : 'hover:bg-[var(--light-hover)]')}
            >
              {n}
            </button>
          </span>
        ))}
        <button type="button" onClick={() => onChange(page + 1)} disabled={page >= pages} className={cn(btn, 'hover:bg-[var(--light-hover)]')} aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function RosterItem({ row, index, canPay, onOpen, onPay }: { row: RosterRow; index: number; canPay: boolean; onOpen: () => void; onPay: () => void }) {
  const pct = row.billed ? row.paid / row.billed : 0;
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0, transition: { delay: Math.min(index, 15) * 0.015, duration: 0.25 } }}
      className="group flex items-center gap-3 px-4 py-2 transition-colors hover:bg-[var(--light-hover)]"
    >
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <Avatar name={row.name} image={row.profileImage} size={32} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium" style={{ fontSize: 'var(--text-small)' }}>{row.name}</span>
          <span className="block truncate text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            {[row.className, row.publicId].filter(Boolean).join(' · ')}
          </span>
        </span>
        <span className="hidden w-40 sm:block">
          <span className="flex justify-between text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            <span className="tabular-money">{naira(row.paid, { compact: true })}</span>
            <span className="tabular-money">{naira(row.billed, { compact: true })}</span>
          </span>
          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--light-border)]">
            <span className={cn('block h-full rounded-full', pct >= 1 ? 'bg-emerald-500' : row.overdue ? 'bg-rose-500' : 'bg-amber-500')} style={{ width: `${pct * 100}%` }} />
          </span>
        </span>
        <span className="w-24 text-right sm:w-28">
          <span className={cn('tabular-money block font-semibold', row.balance > 0 ? 'text-[var(--light-text-primary)]' : 'text-emerald-600')} style={{ fontSize: 'var(--text-small)' }}>
            {row.balance > 0 ? naira(row.balance) : 'Cleared'}
          </span>
          <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            {row.balance > 0 ? (row.overdue ? `was due ${formatDate(row.dueDate, { day: 'numeric', month: 'short' })}` : `due ${formatDate(row.dueDate, { day: 'numeric', month: 'short' })}`) : 'paid in full'}
          </span>
        </span>
        <StatusPill status={row.status === 'PAID' ? 'PAID' : row.status === 'PARTIAL' ? 'PARTIALLY_PAID' : 'ISSUED'} overdue={row.overdue && row.balance > 0} className="hidden md:inline-flex" />
      </button>
      {canPay && row.balance > 0 && (
        <button type="button" onClick={onPay} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[var(--light-text-muted)] opacity-60 transition hover:bg-[color-mix(in_srgb,var(--agora-blue)_10%,white)] hover:text-[var(--agora-blue)] group-hover:opacity-100" aria-label={`Record a payment from ${row.name}`} title="Record a payment">
          <Wallet className="h-4 w-4" />
        </button>
      )}
    </motion.li>
  );
}

function AnimatedCount({ value }: { value: number }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span key={value} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }} transition={{ duration: 0.2 }} className="inline-block">
        {value.toLocaleString()}
      </motion.span>
    </AnimatePresence>
  );
}

// ------------------------------------------------------------------ contents

function Contents({ pocket }: { pocket: PocketDetail }) {
  return (
    <section className="self-start rounded-3xl border border-[var(--light-border)] bg-white p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-semibold" style={{ fontSize: 'var(--text-card-title)', fontFamily: 'var(--font-heading)' }}>What’s in it</h2>
        <span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          {pocket.recurrence === 'ONE_OFF' ? `Due ${formatDate(pocket.dueDate)}` : `Due ${pocket.dueOffsetDays ? `${pocket.dueOffsetDays} days after` : 'on'} the start of each ${pocket.recurrence === 'PER_TERM' ? 'term' : 'session'}`}
        </span>
      </div>
      <ul className="divide-y divide-[var(--light-border)]">
        {pocket.lines.map((l) => (
          <li key={l.categoryId} className="py-2.5">
            <div className="flex items-center justify-between gap-3" style={{ fontSize: 'var(--text-body)' }}>
              <span>
                {l.name}
                {l.isOptional && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-amber-800" style={{ fontSize: 'var(--text-tiny)' }}>optional</span>}
              </span>
              <span className="tabular-money font-medium">{l.rates.length ? (l.amount ? `${naira(l.amount)} default` : 'by class') : naira(l.amount)}</span>
            </div>
            {l.rates.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {l.rates.map((r) => (
                  <span key={r.classLevelId} className="rounded-full bg-[var(--light-card)] px-2.5 py-0.5" style={{ fontSize: 'var(--text-tiny)' }}>
                    {r.name} <b className="tabular-money">{naira(r.amount, { compact: true })}</b>
                  </span>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
      {pocket.cycles.length > 0 && (
        <p className="mt-3 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          Billed {pocket.cycles.length} time{pocket.cycles.length === 1 ? '' : 's'} so far. New prices start from the next bill unless you choose otherwise.
        </p>
      )}
    </section>
  );
}
