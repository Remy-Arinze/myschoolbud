'use client';

/**
 * TermPicker.tsx
 *
 * Pick a term from a school's whole history, however long it gets. Terms are grouped
 * by school year, newest first. The current year and the one before show straight away;
 * older years sit behind "Show earlier years", and a search appears once there are
 * enough years to need one. The term in use now and ended terms are marked.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronDown, Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export type TermPickerOption = {
  id: string;
  name: string;
  sessionName: string;
  number?: number;
  status?: string;
};

const RECENT_YEARS = 2;
const SEARCH_FROM_YEARS = 4;

const ended = (t: TermPickerOption) => t.status === 'COMPLETED' || t.status === 'ARCHIVED';

export function TermPicker({
  terms,
  value,
  currentTermId,
  onChange,
  className,
}: {
  /** Newest year first (as buildTermOptions returns them). */
  terms: TermPickerOption[];
  value: string;
  currentTermId?: string;
  onChange: (termId: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  const years = useMemo(() => {
    const map = new Map<string, TermPickerOption[]>();
    for (const t of terms) {
      if (!map.has(t.sessionName)) map.set(t.sessionName, []);
      map.get(t.sessionName)!.push(t);
    }
    return [...map.entries()].map(([name, list]) => ({
      name,
      terms: [...list].sort((a, b) => (a.number ?? 0) - (b.number ?? 0)),
    }));
  }, [terms]);

  const selected = terms.find((t) => t.id === value);
  const selectedYear = selected?.sessionName;
  const q = query.trim().toLowerCase();
  const visible = q
    ? years
        .map((y) => ({
          ...y,
          terms: y.name.toLowerCase().includes(q) ? y.terms : y.terms.filter((t) => t.name.toLowerCase().includes(q)),
        }))
        .filter((y) => y.terms.length > 0)
    : showAll
      ? years
      : years.filter((y, i) => i < RECENT_YEARS || y.name === selectedYear);
  const hiddenYears = years.length - visible.length;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const label = selected
    ? `${selected.sessionName} · ${selected.name}${selected.id === currentTermId ? ' (now)' : ended(selected) ? ' · ended' : ''}`
    : 'Choose a term';

  return (
    <div
      ref={rootRef}
      className={cn('relative', className)}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.preventDefault(); // close just this, not a dialog behind it
          setOpen(false);
        }
      }}
    >
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          if (!open) {
            setQuery('');
            setShowAll(false);
          }
          setOpen(!open);
        }}
        className="flex h-9 min-w-[240px] items-center gap-2 rounded-xl border border-light-border bg-white px-3 text-[13px] text-light-text-primary hover:bg-black/[0.02] dark:border-dark-border dark:bg-dark-surface dark:text-dark-text-primary"
      >
        <Calendar className="h-4 w-4 text-light-text-muted dark:text-dark-text-muted" />
        <span className="truncate">{label}</span>
        <ChevronDown className="ml-auto h-4 w-4 text-light-text-muted" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose a term"
          className="absolute right-0 top-full z-50 mt-1 w-[320px] rounded-2xl border border-light-border bg-white p-2 dark:border-dark-border dark:bg-dark-surface"
        >
          {years.length >= SEARCH_FROM_YEARS && (
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-light-text-muted" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find a year, e.g. 2023"
                aria-label="Find a year or term"
                className="h-8 w-full rounded-lg border border-light-border bg-transparent pl-8 pr-2 text-[13px] dark:border-dark-border"
              />
            </div>
          )}

          <div className="max-h-[320px] space-y-2 overflow-y-auto">
            {visible.map((y) => (
              <div key={y.name}>
                <div className="px-1.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-light-text-muted dark:text-dark-text-muted">
                  {y.name}
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {y.terms.map((t) => {
                    const isNow = t.id === currentTermId;
                    const isSel = t.id === value;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          onChange(t.id);
                          setOpen(false);
                        }}
                        className={cn(
                          'rounded-lg border px-2 py-1.5 text-left text-[13px] transition-colors',
                          isSel
                            ? 'border-blue-500 bg-blue-50/60 text-light-text-primary dark:bg-blue-900/20'
                            : 'border-transparent hover:bg-black/[0.04] dark:hover:bg-white/[0.06]',
                          ended(t) && !isSel && 'text-light-text-secondary dark:text-dark-text-secondary',
                        )}
                      >
                        <span className="block truncate">{t.name}</span>
                        <span className="block text-[11px] text-light-text-muted dark:text-dark-text-muted">
                          {isNow ? 'Now' : ended(t) ? 'Ended' : 'Upcoming'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {visible.length === 0 && (
              <p className="px-1.5 py-3 text-[13px] text-light-text-muted">No year or term matches “{query}”.</p>
            )}
          </div>

          {!q && hiddenYears > 0 && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="mt-2 w-full rounded-lg px-2 py-1.5 text-left text-[13px] text-blue-600 hover:bg-black/[0.03] dark:text-blue-400"
            >
              Show {hiddenYears} earlier year{hiddenYears === 1 ? '' : 's'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
