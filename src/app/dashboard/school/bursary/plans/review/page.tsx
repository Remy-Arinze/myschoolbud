'use client';

/**
 * Yearly price review: every recurring fee plan on one page, fees down the side and the plan's
 * classes across, every price editable in place. Saving schedules the new prices from next session
 * (nothing changes until then). Quick adjustments raise everything by a percentage, rounded.
 */
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarRange, Check, Columns3, Mail, RotateCcw, Rows3 } from 'lucide-react';
import toast from 'react-hot-toast';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Button } from '@/components/ui/Button';
import { PageTransition } from '@/components/ui/PageTransition';
import { cn } from '@/lib/utils';
import { PermissionResource, PermissionType, useCurrentAdminPermissions } from '@/hooks/usePermissions';
import { bursaryError, useGetPriceReviewQuery, useSavePriceReviewMutation, type PriceReview, type ReviewLine } from '@/lib/store/api/bursaryApi';
import { BursaryShell, EmptyState, naira } from '@/components/bursary/kit';
import { Toggle } from '@/components/bursary/StructureBuilder';
import { RECURRENCE_LABEL, templateFor } from '@/components/bursary/feeTemplates';

type Plan = PriceReview['plans'][number];
/** planId → categoryId → classId ('*' when a plan reaches no class) → price */
type Grid = Record<string, Record<string, Record<string, number>>>;

const EVERYONE = '*';
const STEPS = [100, 500, 1000];

const priceFor = (l: ReviewLine | undefined, cls: string) => {
  if (!l) return 0;
  const r = cls !== EVERYONE ? l.rates[cls] : undefined;
  return r && r > 0 ? r : l.amount > 0 ? l.amount : 0;
};
const cols = (p: Plan) => (p.classLevelIds.length ? p.classLevelIds : [EVERYONE]);
const gridOf = (p: Plan, lines: ReviewLine[]) => Object.fromEntries(lines.map((l) => [l.categoryId, Object.fromEntries(cols(p).map((c) => [c, priceFor(l, c)]))]));

/** A row of class prices → a setup line: the most common price is the default, the rest are per-class. */
function toLine(l: ReviewLine, row: Record<string, number>) {
  const entries = Object.entries(row);
  if (entries.length === 1 && entries[0][0] === EVERYONE) return { categoryId: l.categoryId, isOptional: l.isOptional, amount: entries[0][1] };
  // A class at ₦0 isn't charged, which only per-class prices can say.
  if (entries.some(([, v]) => v <= 0)) {
    return { categoryId: l.categoryId, isOptional: l.isOptional, amount: 0, rates: Object.fromEntries(entries.filter(([, v]) => v > 0)) };
  }
  const counts = new Map<number, number>();
  for (const [, v] of entries) counts.set(v, (counts.get(v) ?? 0) + 1);
  const mode = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
  const rates = Object.fromEntries(entries.filter(([, v]) => v !== mode));
  return { categoryId: l.categoryId, isOptional: l.isOptional, amount: mode, ...(Object.keys(rates).length ? { rates } : {}) };
}

export default function PriceReviewPage() {
  const router = useRouter();
  const { hasPermission } = useCurrentAdminPermissions();
  const canEdit = hasPermission(PermissionResource.BURSARY, PermissionType.ADMIN);
  const { data, isLoading } = useGetPriceReviewQuery();
  const [save, { isLoading: saving }] = useSavePriceReviewMutation();
  const review = data?.data;

  const [grid, setGrid] = useState<Grid>({});
  const [byClass, setByClass] = useState<Record<string, boolean>>({});
  const [notify, setNotify] = useState(false);
  const [step, setStep] = useState(500);
  const [custom, setCustom] = useState('');

  /** Live prices: what "changed" is measured against. */
  const live = useMemo<Grid>(() => Object.fromEntries((review?.plans ?? []).map((p) => [p.id, gridOf(p, p.lines)])), [review]);

  // Start from any prices already scheduled, so a second pass edits the first.
  useEffect(() => {
    if (!review) return;
    setGrid(Object.fromEntries(review.plans.map((p) => [p.id, gridOf(p, p.scheduled?.lines ?? p.lines)])));
    setByClass(Object.fromEntries(review.plans.map((p) => [p.id, [...p.lines, ...(p.scheduled?.lines ?? [])].some((l) => Object.keys(l.rates).length > 0)])));
  }, [review]);

  const changedPlans = useMemo(
    () => (review?.plans ?? []).filter((p) => JSON.stringify(grid[p.id]) !== JSON.stringify(live[p.id]) || (p.scheduled && JSON.stringify(grid[p.id]) !== JSON.stringify(gridOf(p, p.scheduled.lines)))),
    [review, grid, live],
  );
  const dirtyCount = useMemo(() => (review?.plans ?? []).filter((p) => JSON.stringify(grid[p.id]) !== JSON.stringify(live[p.id])).length, [review, grid, live]);

  // Don't lose an afternoon's work to a stray tab close.
  useEffect(() => {
    if (!changedPlans.length) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changedPlans.length]);

  const setCell = (planId: string, cat: string, cls: string | null, v: number) =>
    setGrid((g) => {
      const row = { ...g[planId][cat] };
      if (cls) row[cls] = v;
      else for (const k of Object.keys(row)) row[k] = v;
      return { ...g, [planId]: { ...g[planId], [cat]: row } };
    });

  const adjustAll = (pct: number) => {
    const f = 1 + pct / 100;
    setGrid((g) =>
      Object.fromEntries(
        Object.entries(g).map(([pid, rows]) => [
          pid,
          Object.fromEntries(Object.entries(rows).map(([cat, row]) => [cat, Object.fromEntries(Object.entries(row).map(([c, v]) => [c, v > 0 ? Math.max(step, Math.round((v * f) / step) * step) : 0]))])),
        ]),
      ),
    );
    toast.success(`${pct > 0 ? '+' : ''}${pct}% on every price, rounded to ${naira(step)}`);
  };

  const reset = () => review && setGrid(Object.fromEntries(review.plans.map((p) => [p.id, gridOf(p, p.lines)])));

  const submit = async () => {
    if (!review) return;
    try {
      const r = (
        await save({
          notify,
          plans: changedPlans.map((p) => ({ id: p.id, lines: p.lines.map((l) => toLine(l, grid[p.id][l.categoryId])) })),
        }).unwrap()
      ).data;
      if (r.failed.length) toast.error(`${r.failed[0].name}: ${r.failed[0].error}`);
      if (r.scheduled || r.cleared) {
        toast.success(r.scheduled ? `New prices scheduled for ${r.scheduled} plan${r.scheduled === 1 ? '' : 's'} from ${review.nextSessionLabel}` : 'Scheduled prices cleared');
        router.push('/dashboard/school/bursary/plans', { transitionTypes: ['nav-back'] } as never);
      }
    } catch (e) {
      toast.error(bursaryError(e, 'Could not save the review'));
    }
  };

  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PageTransition>
        <BursaryShell
          title="Price review"
          subtitle={review ? `Set ${review.nextSessionLabel} prices for every fee plan in one place. Nothing changes until that session’s first bill.` : 'Set next session’s prices in one place.'}
          back={{ href: '/dashboard/school/bursary/plans', label: 'Fee plans' }}
        >
          {isLoading || !review ? (
            <div className="space-y-4">
              <div className="h-16 animate-pulse rounded-2xl bg-[var(--light-card)]" />
              {[0, 1].map((i) => (
                <div key={i} className="h-56 animate-pulse rounded-3xl bg-[var(--light-card)]" />
              ))}
            </div>
          ) : !review.plans.length ? (
            <div className="rounded-3xl border border-dashed border-[var(--light-border)] bg-[var(--light-surface)]">
              <EmptyState icon={CalendarRange} title="No recurring fee plans" body="Plans that bill every term or session show here for review. One-off plans don’t need it." />
            </div>
          ) : (
            <>
              {/* Toolbar */}
              <div className="sticky top-2 z-20 flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--light-border)] bg-white/95 p-2.5 shadow-sm backdrop-blur">
                <span className="px-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                  Adjust all
                </span>
                {[5, 10].map((p) => (
                  <button key={p} type="button" disabled={!canEdit} onClick={() => adjustAll(p)} className="rounded-lg border border-[var(--light-border)] px-2.5 py-1 font-medium hover:bg-slate-50 disabled:opacity-50" style={{ fontSize: 'var(--text-small)' }}>
                    +{p}%
                  </button>
                ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const n = Number(custom);
                    if (Number.isFinite(n) && n !== 0 && n > -90 && n < 500) {
                      adjustAll(n);
                      setCustom('');
                    }
                  }}
                  className="flex items-center rounded-lg border border-[var(--light-border)] pr-1"
                >
                  <input value={custom} onChange={(e) => setCustom(e.target.value.replace(/[^\d.-]/g, ''))} placeholder="%" aria-label="Custom percentage" className="w-14 bg-transparent px-2 py-1 outline-none" style={{ fontSize: 'var(--text-small)' }} />
                  <button type="submit" disabled={!custom || !canEdit} className="rounded-md px-1.5 py-0.5 font-medium text-[var(--agora-blue)] disabled:opacity-40" style={{ fontSize: 'var(--text-tiny)' }}>
                    Apply
                  </button>
                </form>
                <label className="flex items-center gap-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                  round to
                  <select value={step} onChange={(e) => setStep(Number(e.target.value))} className="rounded-md border border-[var(--light-border)] bg-white px-1.5 py-1">
                    {STEPS.map((s) => (
                      <option key={s} value={s}>
                        {naira(s)}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" onClick={reset} disabled={!dirtyCount} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[var(--light-text-muted)] hover:bg-slate-50 disabled:opacity-40" style={{ fontSize: 'var(--text-small)' }}>
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
                <div className="ml-auto flex items-center gap-3">
                  <label className="flex items-center gap-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }} title="Students on each plan (and guardians, by email) see their new prices and when they start">
                    <Mail className="h-4 w-4" /> Tell families <Toggle on={notify} onChange={setNotify} />
                  </label>
                  <Button variant="primary" size="sm" onClick={submit} isLoading={saving} disabled={!changedPlans.length || !canEdit}>
                    <Check className="mr-1 h-4 w-4" />
                    {dirtyCount ? `Schedule ${dirtyCount} plan${dirtyCount === 1 ? '' : 's'} for ${review.nextSessionLabel}` : changedPlans.length ? 'Clear scheduled prices' : 'No changes yet'}
                  </Button>
                </div>
              </div>

              <div className="space-y-4">
                {review.plans.map((p, i) => (
                  <PlanGrid
                    key={p.id}
                    index={i}
                    plan={p}
                    classes={review.classes}
                    grid={grid[p.id] ?? {}}
                    live={live[p.id] ?? {}}
                    byClass={!!byClass[p.id]}
                    setByClass={(v) => setByClass((b) => ({ ...b, [p.id]: v }))}
                    onCell={(cat, cls, v) => setCell(p.id, cat, cls, v)}
                    canEdit={canEdit}
                  />
                ))}
              </div>
            </>
          )}
        </BursaryShell>
      </PageTransition>
    </ProtectedRoute>
  );
}

function PlanGrid({
  index,
  plan,
  classes,
  grid,
  live,
  byClass,
  setByClass,
  onCell,
  canEdit,
}: {
  index: number;
  plan: Plan;
  classes: PriceReview['classes'];
  grid: Record<string, Record<string, number>>;
  live: Record<string, Record<string, number>>;
  byClass: boolean;
  setByClass: (v: boolean) => void;
  onCell: (cat: string, cls: string | null, v: number) => void;
  canEdit: boolean;
}) {
  const t = templateFor(plan.template);
  const Icon = t.icon;
  const name = new Map(classes.map((c) => [c.id, c.name]));
  const columns = cols(plan);
  const perClass = byClass && columns.length > 1;
  // A row that differs between classes can't be shown as one price.
  const mixed = plan.lines.some((l) => new Set(Object.values(grid[l.categoryId] ?? {})).size > 1);
  const changed = plan.lines.filter((l) => JSON.stringify(grid[l.categoryId]) !== JSON.stringify(live[l.categoryId])).length;

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.3), duration: 0.3 }}
      className="overflow-hidden rounded-3xl border border-[var(--light-border)] bg-white"
    >
      <header className="flex flex-wrap items-center gap-3 border-b border-[var(--light-border)] px-4 py-3">
        <span className={cn('grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br text-white', t.tone)}>
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold" style={{ fontSize: 'var(--text-body)' }}>
            {plan.name}
          </p>
          <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            {RECURRENCE_LABEL[plan.recurrence]}
            {plan.status === 'PAUSED' ? ' · paused' : ''}
            {plan.scheduled ? ' · new prices already scheduled' : ''}
            {changed ? ` · ${changed} fee${changed === 1 ? '' : 's'} changed` : ''}
          </p>
        </div>
        {columns.length > 1 && (
          <button
            type="button"
            onClick={() => setByClass(!perClass)}
            disabled={perClass && mixed}
            title={perClass && mixed ? 'Some fees differ between classes' : undefined}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--light-border)] px-2.5 py-1 font-medium hover:bg-slate-50 disabled:opacity-50"
            style={{ fontSize: 'var(--text-small)' }}
          >
            {perClass ? <Rows3 className="h-3.5 w-3.5" /> : <Columns3 className="h-3.5 w-3.5" />}
            {perClass ? 'One price for all' : 'Price by class'}
          </button>
        )}
      </header>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse" style={{ fontSize: 'var(--text-small)' }}>
          <thead>
            <tr className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
              <th className="sticky left-0 z-10 bg-white px-4 py-2 text-left font-medium">Fee</th>
              {perClass ? (
                columns.map((c) => (
                  <th key={c} className="min-w-[7.5rem] px-2 py-2 text-left font-medium">
                    {name.get(c) ?? 'Everyone'}
                  </th>
                ))
              ) : (
                <th className="min-w-[9rem] px-2 py-2 text-left font-medium">{columns[0] === EVERYONE ? 'Everyone' : 'All classes'}</th>
              )}
            </tr>
          </thead>
          <tbody>
            {plan.lines.map((l) => {
              const row = grid[l.categoryId] ?? {};
              const was = live[l.categoryId] ?? {};
              return (
                <tr key={l.categoryId} className="border-t border-[var(--light-border)]">
                  <td className="sticky left-0 z-10 bg-white px-4 py-2">
                    <span className="font-medium">{l.name}</span>
                    {l.isOptional && (
                      <span className="ml-2 rounded-full bg-violet-50 px-2 py-0.5 text-violet-700" style={{ fontSize: 'var(--text-tiny)' }}>
                        optional
                      </span>
                    )}
                  </td>
                  {perClass ? (
                    columns.map((c) => <Cell key={c} value={row[c] ?? 0} was={was[c] ?? 0} onChange={(v) => onCell(l.categoryId, c, v)} disabled={!canEdit} />)
                  ) : (
                    <Cell
                      value={row[columns[0]] ?? 0}
                      was={was[columns[0]] ?? 0}
                      mixed={new Set(Object.values(row)).size > 1}
                      onChange={(v) => onCell(l.categoryId, null, v)}
                      disabled={!canEdit}
                    />
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </motion.section>
  );
}

function Cell({ value, was, mixed, onChange, disabled }: { value: number; was: number; mixed?: boolean; onChange: (v: number) => void; disabled?: boolean }) {
  const [text, setText] = useState(value ? value.toLocaleString('en-NG') : '');
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    if (!focus) setText(value ? value.toLocaleString('en-NG') : '');
  }, [value, focus]);
  const changed = value !== was;
  return (
    <td className="px-2 py-1.5 align-top">
      <div className={cn('rounded-lg border transition-colors', changed ? 'border-amber-300 bg-amber-50/60' : 'border-[var(--light-border)]', focus && 'border-[var(--agora-blue)] ring-2 ring-[var(--agora-blue)]/15')}>
        <div className="flex items-center px-2">
          <span className="text-[var(--light-text-muted)]">₦</span>
          <input
            inputMode="numeric"
            disabled={disabled}
            value={mixed && !focus ? 'Varies' : text}
            onFocus={() => setFocus(true)}
            onBlur={() => setFocus(false)}
            onChange={(e) => {
              const digits = e.target.value.replace(/[^\d]/g, '');
              setText(digits ? Number(digits).toLocaleString('en-NG') : '');
              onChange(digits ? Number(digits) : 0);
            }}
            className="w-full min-w-0 bg-transparent py-1.5 pl-1 tabular-nums outline-none"
            aria-label="Price"
          />
        </div>
      </div>
      <AnimatePresence initial={false}>
        {changed && (
          <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-0.5 px-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            now {was ? naira(was) : 'not charged'}
          </motion.p>
        )}
      </AnimatePresence>
    </td>
  );
}
