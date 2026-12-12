'use client';

import { cn } from '@/lib/utils';
import type { ClassStatus, SheetStatus } from '@/lib/store/api/resultsApi';

/** Pull the server's message out of an RTK Query error. */
export function errMsg(e: unknown, fallback = 'Something went wrong') {
  const d = (e as { data?: { message?: string | string[] } })?.data;
  const m = d?.message;
  return Array.isArray(m) ? m.join('. ') : m || fallback;
}

const SHEET: Record<SheetStatus, { label: string; cls: string }> = {
  OPEN: { label: 'Not submitted', cls: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300' },
  SUBMITTED: { label: 'Submitted', cls: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300' },
  RETURNED: { label: 'Returned', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
};

const CLASS: Record<ClassStatus, { label: string; cls: string }> = {
  OPEN: { label: 'In progress', cls: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300' },
  CHECKED: { label: 'Checked', cls: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300' },
  RELEASED: { label: 'Released', cls: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300' },
};

export function SheetChip({ status, className }: { status: SheetStatus; className?: string }) {
  const s = SHEET[status];
  return <span className={cn('inline-flex rounded-full px-2 py-0.5 text-xs font-medium', s.cls, className)}>{s.label}</span>;
}

export function ClassChip({ status, className }: { status: ClassStatus; className?: string }) {
  const s = CLASS[status];
  return <span className={cn('inline-flex rounded-full px-2 py-0.5 text-xs font-medium', s.cls, className)}>{s.label}</span>;
}

export function ordinal(n: number | null | undefined) {
  if (!n) return '–';
  const v = n % 100;
  const suf = v >= 11 && v <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${suf}`;
}

export const num = (n: number | null | undefined, dp = 1) =>
  n == null ? '–' : Number.isInteger(n) ? String(n) : n.toFixed(dp);

/** A quiet notice line: info, warn or error. */
export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'error'; children: React.ReactNode }) {
  const cls = {
    info: 'border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200',
    warn: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200',
    error: 'border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200',
  }[tone];
  return <div className={cn('rounded-lg border px-3 py-2 text-sm', cls)}>{children}</div>;
}

export const card = 'rounded-xl border border-light-border bg-light-card dark:border-dark-border dark:bg-dark-card';
export const muted = 'text-light-text-muted dark:text-dark-text-muted';
