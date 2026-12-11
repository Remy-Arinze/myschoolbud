'use client';

import { Segmented } from '@/components/ui/Segmented';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { StaticElement, TransitionLink } from '@/components/ui/PageTransition';
import type { InvoiceStatus, PaymentStatus, StructureStatus } from '@/lib/store/api/bursaryApi';
import { useGetBursaryPaymentsQuery, useGetInsightsAccessQuery } from '@/lib/store/api/bursaryApi';
import { CollectingBanner } from './access';

// ------------------------------------------------------------------ money

const NGN = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

export function naira(n: number | null | undefined, opts: { compact?: boolean } = {}) {
  const v = Number(n ?? 0);
  if (opts.compact && Math.abs(v) >= 1000) {
    const units: Array<[number, string]> = [
      [1e9, 'bn'],
      [1e6, 'm'],
      [1e3, 'k'],
    ];
    for (const [size, suffix] of units) {
      if (Math.abs(v) >= size) return `₦${(v / size).toFixed(v / size >= 100 ? 0 : 1).replace(/\.0$/, '')}${suffix}`;
    }
  }
  return NGN.format(v).replace('NGN', '₦').replace(/\s/g, '');
}

/** A figure that counts up to its value — once on mount, then smoothly on change. */
export function AnimatedMoney({ value, compact, className }: { value: number; compact?: boolean; className?: string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  const from = useRef(reduce ? value : 0);
  useEffect(() => {
    if (reduce) {
      setShown(value);
      return;
    }
    const controls = animate(from.current, value, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setShown(v),
    });
    from.current = value;
    return () => controls.stop();
  }, [value, reduce]);
  return <span className={cn('tabular-money', className)}>{naira(Math.round(shown * 100) / 100, { compact })}</span>;
}

export function formatDate(
  d: string | Date | null | undefined,
  opts: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  },
) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-NG', opts);
}

/** YYYY-MM-DD in the user's own timezone (toISOString would give the UTC day). */
export function localDay(d: Date = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** When a payment dated `day` happened: now if it is today (noon could still be ahead), else midday. */
export function paidAtIso(day: string) {
  return day === localDay() ? new Date().toISOString() : new Date(`${day}T12:00:00`).toISOString();
}

export function relativeDays(d: string | Date) {
  const days = Math.round((new Date(d).getTime() - Date.now()) / 86_400_000);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}

// ------------------------------------------------------------------ shell & navigation

const TABS = [
  { href: '/dashboard/school/bursary', label: 'Overview', exact: true },
  { href: '/dashboard/school/bursary/plans', label: 'Fee plans' },
  { href: '/dashboard/school/bursary/invoices', label: 'Invoices' },
  { href: '/dashboard/school/bursary/payments', label: 'Payments' },
  {
    href: '/dashboard/school/bursary/insights',
    label: 'Insights',
    private: true,
  },
  { href: '/dashboard/school/bursary/settings', label: 'Settings' },
];

export function BursaryShell({
  title,
  subtitle,
  actions,
  children,
  back,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  back?: { href: string; label: string };
}) {
  const pathname = usePathname() ?? '';
  // Insights are the owner's unless shared: only show the tab to people who can open it.
  const { data: insightsAccess } = useGetInsightsAccessQuery();
  // Proofs waiting for the bursary: shown on the Payments tab so they never sit unseen.
  // Same arguments as the Payments page, so the two share one cached request.
  const { data: pendingRes } = useGetBursaryPaymentsQuery({ status: 'PENDING', pageSize: 50 });
  const toReview = pendingRes?.data?.pendingCount ?? 0;
  const tabs = TABS.filter((t) => !('private' in t) || insightsAccess?.data?.canView);
  const routeIndex = tabs.findIndex((t) => ('exact' in t && t.exact ? pathname === t.href : pathname.startsWith(t.href)));
  // Move the underline the moment a tab is pressed, not when the next page has loaded.
  const [pressed, setPressed] = useState<string | null>(null);
  useEffect(() => setPressed(null), [pathname]);
  const pressedIndex = pressed ? tabs.findIndex((t) => t.href === pressed) : -1;
  const activeIndex = pressedIndex >= 0 ? pressedIndex : routeIndex;

  return (
    <div className="space-y-5 pb-10">
      <div className="no-print">
        {back && (
          <TransitionLink
            href={back.href}
            direction="back"
            className="mb-2 inline-flex items-center gap-1 text-[var(--light-text-muted)] hover:text-[var(--agora-blue)] transition-colors"
            style={{ fontSize: 'var(--text-small)' }}
          >
            <span aria-hidden>←</span> {back.label}
          </TransitionLink>
        )}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1
              className="font-semibold tracking-tight text-[var(--light-text-primary)]"
              style={{
                fontSize: 'var(--text-page-title)',
                fontFamily: 'var(--font-heading)',
              }}
            >
              {title}
            </h1>
            {subtitle && (
              <p className="mt-0.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-page-subtitle)' }}>
                {subtitle}
              </p>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>

        {!back && (
          <StaticElement name="bursary-tabs">
            <nav className="relative mt-4 inline-flex max-w-full items-center overflow-x-auto rounded-xl bg-black/[0.04] p-1 scrollbar-none dark:bg-white/[0.06]" aria-label="Bursary">
              {tabs.map((t, i) => {
                const active = i === activeIndex;
                return (
                  <TransitionLink
                    key={t.href}
                    href={t.href}
                    direction="tab"
                    prefetch
                    onClick={() => i !== routeIndex && setPressed(t.href)}
                    className={cn(
                      'relative inline-flex h-8 items-center whitespace-nowrap rounded-lg px-3 text-[13px] font-medium transition-colors',
                      active ? 'text-[var(--light-text-primary)]' : 'text-[var(--light-text-muted)] hover:text-[var(--light-text-primary)]',
                    )}
                    aria-current={active ? 'page' : undefined}
                  >
                    <span className="relative z-[1]">{t.label}</span>
                    {t.href.endsWith('/payments') && toReview > 0 && (
                      <span
                        className="relative z-[1] ml-1.5 inline-grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[var(--agora-blue)] px-1 align-[1px] font-semibold text-white"
                        style={{ fontSize: '0.66rem' }}
                        title={`${toReview} payment${toReview === 1 ? '' : 's'} to review`}
                      >
                        {toReview}
                      </span>
                    )}
                    {active && (
                      <motion.span
                        layoutId="bursary-tab-pill"
                        className="absolute inset-0 rounded-lg border border-black/[0.06] bg-white dark:border-white/10 dark:bg-white/[0.12]"
                        transition={{
                          type: 'spring',
                          stiffness: 500,
                          damping: 40,
                        }}
                      />
                    )}
                  </TransitionLink>
                );
              })}
            </nav>
          </StaticElement>
        )}
      </div>
      <CollectingBanner />
      {children}
    </div>
  );
}

// ------------------------------------------------------------------ surfaces

export function Panel({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn('rounded-xl border border-[var(--light-border)] bg-[var(--light-surface)] shadow-[0_1px_2px_rgba(2,23,61,0.04)]', className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-3 border-b border-[var(--light-border)] px-4 py-3">
          <div className="min-w-0">
            {title && (
              <h2 className="font-semibold text-[var(--light-text-primary)]" style={{ fontSize: 'var(--text-section-title)' }}>
                {title}
              </h2>
            )}
            {description && (
              <p className="mt-0.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                {description}
              </p>
            )}
          </div>
          {action}
        </header>
      )}
      <div className={cn('p-4', bodyClassName)}>{children}</div>
    </section>
  );
}

const TONES = {
  blue: {
    icon: 'text-[var(--agora-blue)] bg-[color-mix(in_srgb,var(--agora-blue)_12%,white)]',
    bar: 'bg-[var(--agora-blue)]',
  },
  green: { icon: 'text-emerald-600 bg-emerald-50', bar: 'bg-emerald-500' },
  amber: { icon: 'text-amber-600 bg-amber-50', bar: 'bg-amber-500' },
  rose: { icon: 'text-rose-600 bg-rose-50', bar: 'bg-rose-500' },
  slate: { icon: 'text-slate-600 bg-slate-100', bar: 'bg-slate-500' },
};
export type Tone = keyof typeof TONES;

export function Kpi({
  label,
  value,
  icon: Icon,
  tone = 'blue',
  hint,
  money = true,
  progress,
  index = 0,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  tone?: Tone;
  hint?: ReactNode;
  money?: boolean;
  progress?: number;
  index?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.45,
        delay: index * 0.06,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="group relative overflow-hidden rounded-xl border border-[var(--light-border)] bg-[var(--light-surface)] p-4 shadow-[0_1px_2px_rgba(2,23,61,0.04)] transition-shadow hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="font-medium text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
          {label}
        </p>
        <span className={cn('grid h-8 w-8 place-items-center rounded-lg transition-transform group-hover:scale-105', TONES[tone].icon)}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-1 font-semibold tracking-tight text-[var(--light-text-primary)]" style={{ fontSize: '1.35rem', fontFamily: 'var(--font-heading)' }}>
        {money ? <AnimatedMoney value={value} compact={value >= 10_000_000} /> : <span className="tabular-money">{value.toLocaleString()}</span>}
      </p>
      {typeof progress === 'number' && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--light-border)]">
          <motion.div
            className={cn('h-full rounded-full', TONES[tone].bar)}
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            transition={{
              duration: 1,
              delay: 0.2 + index * 0.06,
              ease: [0.22, 1, 0.36, 1],
            }}
          />
        </div>
      )}
      {hint && (
        <p className="mt-1.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          {hint}
        </p>
      )}
    </motion.div>
  );
}

export function ProgressBar({ value, tone = 'blue', className }: { value: number; tone?: Tone; className?: string }) {
  return (
    <div className={cn('h-1.5 overflow-hidden rounded-full bg-[var(--light-border)]', className)}>
      <motion.div
        className={cn('h-full rounded-full', TONES[tone].bar)}
        initial={{ width: 0 }}
        animate={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}

// ------------------------------------------------------------------ status

type AnyStatus = InvoiceStatus | PaymentStatus | StructureStatus | 'OVERDUE' | 'PENDING' | 'APPROVED' | 'REJECTED';
const STATUS: Record<string, { label: string; cls: string; dot: string }> = {
  ISSUED: {
    label: 'Unpaid',
    cls: 'bg-slate-100 text-slate-700 ring-slate-200',
    dot: 'bg-slate-400',
  },
  PARTIALLY_PAID: {
    label: 'Part paid',
    cls: 'bg-amber-50 text-amber-800 ring-amber-200',
    dot: 'bg-amber-500',
  },
  PAID: {
    label: 'Paid',
    cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    dot: 'bg-emerald-500',
  },
  WAIVED: {
    label: 'Waived',
    cls: 'bg-violet-50 text-violet-700 ring-violet-200',
    dot: 'bg-violet-500',
  },
  VOID: {
    label: 'Void',
    cls: 'bg-slate-100 text-slate-500 ring-slate-200 line-through',
    dot: 'bg-slate-300',
  },
  OVERDUE: {
    label: 'Overdue',
    cls: 'bg-rose-50 text-rose-700 ring-rose-200',
    dot: 'bg-rose-500',
  },
  PENDING: {
    label: 'Awaiting review',
    cls: 'bg-amber-50 text-amber-800 ring-amber-200',
    dot: 'bg-amber-500',
  },
  CONFIRMED: {
    label: 'Confirmed',
    cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    dot: 'bg-emerald-500',
  },
  SETTLED: {
    label: 'Settled',
    cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    dot: 'bg-emerald-500',
  },
  REJECTED: {
    label: 'Rejected',
    cls: 'bg-rose-50 text-rose-700 ring-rose-200',
    dot: 'bg-rose-500',
  },
  REVERSED: {
    label: 'Reversed',
    cls: 'bg-slate-100 text-slate-600 ring-slate-200',
    dot: 'bg-slate-400',
  },
  DISPUTED: {
    label: 'Disputed',
    cls: 'bg-rose-50 text-rose-700 ring-rose-200',
    dot: 'bg-rose-500',
  },
  DRAFT: {
    label: 'Draft',
    cls: 'bg-slate-100 text-slate-700 ring-slate-200',
    dot: 'bg-slate-400',
  },
  PUBLISHED: {
    label: 'Published',
    cls: 'bg-blue-50 text-blue-700 ring-blue-200',
    dot: 'bg-[var(--agora-blue)]',
  },
  ARCHIVED: {
    label: 'Archived',
    cls: 'bg-slate-100 text-slate-500 ring-slate-200',
    dot: 'bg-slate-300',
  },
  APPROVED: {
    label: 'Approved',
    cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    dot: 'bg-emerald-500',
  },
};

export function StatusPill({ status, overdue, className }: { status: AnyStatus; overdue?: boolean; className?: string }) {
  const s = STATUS[overdue ? 'OVERDUE' : status] ?? STATUS.ISSUED;
  return (
    <span
      className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 font-medium ring-1 ring-inset', s.cls, className)}
      style={{ fontSize: 'var(--text-tiny)' }}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', s.dot)} />
      {s.label}
    </span>
  );
}

// ------------------------------------------------------------------ people & empty states

export function Avatar({ name, image, size = 36 }: { name: string; image?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
  if (image && !broken) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={image} alt="" onError={() => setBroken(true)} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full font-semibold text-white"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `linear-gradient(135deg, hsl(${hue} 70% 52%), hsl(${(hue + 40) % 360} 70% 42%))`,
      }}
    >
      {initials || '?'}
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  body?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className={cn('flex flex-col items-center justify-center px-6 py-12 text-center', className)}
    >
      <div className="relative mb-4">
        <div className="absolute inset-0 -z-0 scale-150 rounded-full bg-[color-mix(in_srgb,var(--agora-blue)_10%,transparent)] blur-xl" />
        <span className="relative grid h-14 w-14 place-items-center rounded-2xl bg-white text-[var(--agora-blue)] shadow-sm ring-1 ring-[var(--light-border)]">
          <Icon className="h-6 w-6" />
        </span>
      </div>
      <h3 className="font-semibold text-[var(--light-text-primary)]" style={{ fontSize: 'var(--text-card-title)' }}>
        {title}
      </h3>
      {body && (
        <p className="mt-1 max-w-sm text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
          {body}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </motion.div>
  );
}

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[var(--light-border)]">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <div className="h-9 w-9 animate-pulse rounded-full bg-slate-200" />
          <div className="flex-1 space-y-1.5">
            <div className="h-3 w-1/3 animate-pulse rounded bg-slate-200" />
            <div className="h-2.5 w-1/5 animate-pulse rounded bg-slate-100" />
          </div>
          <div className="h-3 w-20 animate-pulse rounded bg-slate-200" />
        </div>
      ))}
    </div>
  );
}

/** Staggered list rows. */
export const listVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.035 } },
};
export const rowVariants = {
  hidden: { opacity: 0, y: 6 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] },
  },
};

/** Bursary's tabs and status filters: the shared Segmented look. A count shows as a badge (needs attention). */
export function FilterChips<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string; count?: number }>;
  /** Kept for callers; Segmented manages its own animation id. */
  layoutId?: string;
}) {
  return (
    <Segmented<T>
      value={value}
      onChange={onChange}
      className="max-w-full overflow-x-auto"
      options={options.map((o) => ({
        value: o.value,
        label: (
          <>
            {o.label}
            {typeof o.count === 'number' && o.count > 0 && (
              <span className="rounded-full bg-[var(--agora-blue)] px-1.5 text-[10px] leading-4 text-white">{o.count}</span>
            )}
          </>
        ),
      }))}
    />
  );
}

export function Pager({ page, total, pageSize, onChange }: { page: number; total: number; pageSize: number; onChange: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const btn =
    'rounded-lg border border-[var(--light-border)] bg-white px-3 py-1.5 font-medium transition hover:border-slate-300 disabled:opacity-40 disabled:hover:border-[var(--light-border)]';
  return (
    <div className="flex items-center justify-between gap-3" style={{ fontSize: 'var(--text-small)' }}>
      <span className="tabular-money text-[var(--light-text-muted)]">
        {from.toLocaleString()}–{to.toLocaleString()} of {total.toLocaleString()}
      </span>
      <div className="flex gap-2">
        <button type="button" className={btn} disabled={page <= 1} onClick={() => onChange(page - 1)}>
          Previous
        </button>
        <button type="button" className={btn} disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}
