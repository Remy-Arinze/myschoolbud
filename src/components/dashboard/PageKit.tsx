'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * The building blocks the school admin pages use (Classes, class detail), shared so the
 * teacher and student pages look the same: a heading-font title, a joined figure strip,
 * and white rounded panels.
 */

export function PageHeader({
  title,
  meta,
  actions,
  back,
  badge,
}: {
  title: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  back?: { href?: string; onClick?: () => void; label: string };
  badge?: ReactNode;
}) {
  const backCls =
    'mb-3 inline-flex items-center gap-2 text-[var(--light-text-secondary)] transition-colors hover:text-[var(--light-text-primary)] dark:text-dark-text-secondary dark:hover:text-white';
  return (
    <div className="mb-6">
      {back &&
        (back.href ? (
          <Link href={back.href} className={backCls} style={{ fontSize: 'var(--text-body)' }}>
            <ArrowLeft className="h-4 w-4" />
            {back.label}
          </Link>
        ) : (
          <button type="button" onClick={back.onClick} className={backCls} style={{ fontSize: 'var(--text-body)' }}>
            <ArrowLeft className="h-4 w-4" />
            {back.label}
          </button>
        ))}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1
              className="text-3xl font-semibold tracking-tight text-[var(--light-text-primary)] dark:text-white"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              {title}
            </h1>
            {badge}
          </div>
          {meta && (
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
              {meta}
            </p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

/** A row of figures sharing one rounded border, split by hairlines. */
export function FigureStrip({ children, cols = 3, className }: { children: ReactNode; cols?: 2 | 3 | 4; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'grid gap-px overflow-hidden rounded-3xl border border-[var(--light-border)] bg-[var(--light-border)] dark:border-dark-border dark:bg-dark-border',
        cols === 2 && 'sm:grid-cols-2',
        cols === 3 && 'sm:grid-cols-3',
        cols === 4 && 'grid-cols-2 lg:grid-cols-4',
        className,
      )}
    >
      {children}
    </motion.div>
  );
}

export function Figure({
  label,
  value,
  note,
  progress,
  tone,
  onClick,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  progress?: number;
  tone?: 'amber' | 'green' | 'blue';
  onClick?: () => void;
}) {
  const toneCls = tone === 'amber' ? 'text-amber-600' : tone === 'green' ? 'text-green-600' : tone === 'blue' ? 'text-[var(--agora-blue)]' : '';
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick } : {})}
      className={cn('flex flex-col justify-start bg-white px-5 py-4 text-left dark:bg-dark-card', onClick && 'transition-colors hover:bg-[var(--light-surface)] dark:hover:bg-dark-bg')}
    >
      <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
        {label}
      </p>
      <p className={cn('mt-0.5 text-2xl font-semibold tabular-nums tracking-tight', toneCls)} style={{ fontFamily: 'var(--font-heading)' }}>
        {value}
      </p>
      {progress !== undefined && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--light-card)] dark:bg-dark-bg">
          <motion.div
            className={cn('h-full rounded-full', progress >= 1 ? 'bg-green-600' : 'bg-[var(--agora-blue)]')}
            initial={{ width: 0 }}
            animate={{ width: `${Math.round(Math.min(1, progress) * 100)}%` }}
          />
        </div>
      )}
      {note && (
        <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          {note}
        </p>
      )}
    </Tag>
  );
}

/** A white rounded panel, optionally with a title row. */
export function Panel({
  title,
  note,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  note?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn('overflow-hidden rounded-3xl border border-[var(--light-border)] bg-white dark:border-dark-border dark:bg-dark-card', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 border-b border-[var(--light-border)] px-5 py-3.5 dark:border-dark-border">
          <div className="min-w-0">
            {title && (
              <h2 className="font-semibold text-[var(--light-text-primary)] dark:text-white" style={{ fontSize: 'var(--text-card-title)' }}>
                {title}
              </h2>
            )}
            {note && (
              <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                {note}
              </p>
            )}
          </div>
          {action}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

/** Small caps label above a group, as on the admin class page. */
export function SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <p className="font-medium uppercase tracking-wider text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
        {children}
      </p>
      {action}
    </div>
  );
}

/** A pill: the blue "Form class" tag and friends. */
export function Tag({ children, tone = 'blue' }: { children: ReactNode; tone?: 'blue' | 'green' | 'amber' | 'grey' }) {
  const cls = {
    blue: 'bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
    green: 'bg-green-50 text-green-700 dark:bg-green-900/40 dark:text-green-300',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
    grey: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
  }[tone];
  return <span className={cn('inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium', cls)}>{children}</span>;
}
