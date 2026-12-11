'use client';

import { motion } from 'framer-motion';
import { CircleDashed, Pause, Repeat, Zap } from 'lucide-react';
import { SharedElement, TransitionLink } from '@/components/ui/PageTransition';
import { cn } from '@/lib/utils';
import type { PocketSummary } from '@/lib/store/api/bursaryApi';
import { naira } from './kit';
import { RECURRENCE_LABEL, templateFor } from './feeTemplates';

/** Collected-vs-expected ring. Animates from empty on mount and between values. */
export function ProgressRing({ value, size = 64, stroke = 6, light, children }: { value: number; size?: number; stroke?: number; light?: boolean; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.min(1, Math.max(0, value));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={light ? 'stroke-white/25' : 'stroke-[var(--light-border)]'} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
          className={light ? 'stroke-white' : pct >= 1 ? 'stroke-emerald-500' : 'stroke-[var(--agora-blue)]'}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

export function priceLabel(p: { min: number; max: number }) {
  if (!p.max) return '—';
  return p.min === p.max ? naira(p.max) : `${naira(p.min, { compact: true })} – ${naira(p.max, { compact: true })}`;
}

/** A fee plan as a bank-app card: gradient face, collection ring, and a nudge when a new period needs billing. */
export function PocketCard({ p, onBill, billing, collecting }: { p: PocketSummary; onBill?: () => void; billing?: boolean; collecting?: boolean }) {
  const t = templateFor(p.template);
  const Icon = t.icon;
  const cur = p.current;
  const rate = cur?.expected ? (cur.collected ?? 0) / cur.expected : 0;
  const paused = p.status !== 'ACTIVE';
  // Free plan after a downgrade: the plan no longer bills; it collects what's owed, then it's done.
  const closed = collecting && (!cur || (cur.outstanding ?? 0) <= 0);

  return (
    <div className={cn('group relative flex h-full flex-col overflow-hidden rounded-3xl border border-[var(--light-border)] bg-white shadow-[0_1px_2px_rgba(2,23,61,0.04)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(2,23,61,0.12)]', (paused || closed) && 'opacity-75')}>
      <TransitionLink href={`/dashboard/school/bursary/plans/${p.id}`} className="absolute inset-0 z-10 rounded-3xl" aria-label={`Open ${p.name}`} />

      <SharedElement name={`pocket-face-${p.id}`}>
        <div className={cn('relative overflow-hidden bg-gradient-to-br p-5 text-white', paused || closed ? 'from-slate-500 to-slate-400' : t.tone)}>
          <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10 transition-transform duration-500 group-hover:scale-125" />
          <div className="relative flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/20 backdrop-blur">
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="truncate font-semibold" style={{ fontSize: 'var(--text-card-title)', fontFamily: 'var(--font-heading)' }}>
                  {p.name}
                </h3>
                <p className="flex items-center gap-1 opacity-85" style={{ fontSize: 'var(--text-tiny)' }}>
                  {paused || collecting ? <Pause className="h-3 w-3" /> : <Repeat className="h-3 w-3" />}
                  {p.status === 'ARCHIVED'
                    ? 'Archived'
                    : collecting
                      ? closed
                        ? 'Finished · all paid'
                        : 'Collecting only · no new bills'
                      : p.status === 'PAUSED'
                        ? 'Paused'
                        : RECURRENCE_LABEL[p.recurrence]}
                  {!paused && !collecting && p.recurrence !== 'ONE_OFF' && p.autoBill && ' · auto'}
                </p>
              </div>
            </div>
            <ProgressRing value={rate} size={48} stroke={5} light>
              <span className="tabular-money font-semibold" style={{ fontSize: 11 }}>
                {Math.round(rate * 100)}%
              </span>
            </ProgressRing>
          </div>
          <p className="relative mt-4 opacity-80" style={{ fontSize: 'var(--text-tiny)' }}>
            {cur ? `Collected · ${cur.label}` : 'Per student'}
          </p>
          <p className="tabular-money relative text-2xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
            {cur ? naira(cur.collected ?? 0) : priceLabel(p.priceRange)}
          </p>
          {cur && (
            <p className="tabular-money relative opacity-80" style={{ fontSize: 'var(--text-tiny)' }}>
              of {naira(cur.expected ?? 0)}
            </p>
          )}
        </div>
      </SharedElement>

      <div className="flex flex-1 flex-col gap-3 p-4">
        {cur ? (
          <div className="flex items-center gap-2" style={{ fontSize: 'var(--text-small)' }}>
            <PaidDots paid={cur.paid ?? 0} total={cur.students ?? 0} />
            <span className="text-[var(--light-text-muted)]">
              <b className="tabular-money text-[var(--light-text-primary)]">{(cur.paid ?? 0).toLocaleString()}</b> of {(cur.students ?? 0).toLocaleString()} paid
            </span>
          </div>
        ) : (
          <p className="flex items-center gap-1.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
            <CircleDashed className="h-4 w-4" /> Not billed yet
          </p>
        )}
        <div className="mt-auto flex items-center justify-between gap-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          <span>
            {priceLabel(p.priceRange)} each · {p.lineCount} item{p.lineCount === 1 ? '' : 's'}
          </span>
          {p.pending && !paused && !collecting && onBill && (
            <button
              type="button"
              onClick={onBill}
              disabled={billing}
              className="relative z-20 inline-flex items-center gap-1 rounded-full bg-[var(--agora-blue)] px-2.5 py-1 font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60"
            >
              <Zap className="h-3 w-3" /> Bill {p.pending.label}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Ten dots, filled in proportion to who has paid — readable at a glance from across the room. */
function PaidDots({ paid, total }: { paid: number; total: number }) {
  const filled = total ? Math.round((paid / total) * 10) : 0;
  return (
    <span className="flex gap-0.5" aria-hidden>
      {Array.from({ length: 10 }).map((_, i) => (
        <motion.span key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2 + i * 0.03 }} className={cn('h-2 w-2 rounded-full', i < filled ? 'bg-emerald-500' : 'bg-[var(--light-border)]')} />
      ))}
    </span>
  );
}
