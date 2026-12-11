'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlignLeft, CalendarDays, Clock, Loader2, MapPin, Pencil, Trash2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AcademicSession, CalendarEventType, Term } from '@/lib/store/api/schoolAdminApi';
import { type CalItem, type Day, CREATABLE, KIND, diffDays, fmt, timeLabel, tint } from './model';
import { type Anchor, EASE } from './views';

// ------------------------------------------------------------------ anchored popover

export function Popover({ at, width, onClose, children }: { at: Anchor; width: number; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; origin: string } | null>(null);

  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight ?? 300;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let x = at.x + at.w + 10;
    let origin = 'left';
    if (x + width > vw - 12) {
      x = at.x - width - 10;
      origin = 'right';
    }
    if (x < 12) {
      x = Math.min(vw - width - 12, Math.max(12, at.x + at.w / 2 - width / 2));
      origin = 'top';
    }
    let y = origin === 'top' ? at.y + at.h + 8 : at.y - 8;
    y = Math.min(vh - h - 12, Math.max(12, y));
    setPos({ x, y, origin });
  }, [at, width]);

  useEffect(() => {
    const down = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const t = setTimeout(() => document.addEventListener('mousedown', down), 0);
    document.addEventListener('keydown', key);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', down);
      document.removeEventListener('keydown', key);
    };
  }, [onClose]);

  return createPortal(
    <motion.div
      ref={ref}
      role="dialog"
      initial={{ opacity: 0, scale: 0.96, y: 4 }}
      animate={{ opacity: pos ? 1 : 0, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
      transition={{ duration: 0.22, ease: EASE }}
      className="fixed z-[60] overflow-hidden rounded-2xl border border-[var(--light-border)] bg-white shadow-[0_24px_60px_-20px_rgba(2,23,61,0.45),0_2px_6px_rgba(2,23,61,0.06)]"
      style={{ left: pos?.x ?? -9999, top: pos?.y ?? -9999, width, transformOrigin: pos?.origin === 'right' ? 'right top' : pos?.origin === 'top' ? 'center top' : 'left top' }}
    >
      {children}
    </motion.div>,
    document.body,
  );
}

function IconButton({ onClick, label, children, danger }: { onClick: () => void; label: string; children: React.ReactNode; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        'grid h-8 w-8 place-items-center rounded-full text-[var(--light-text-muted)] transition',
        danger ? 'hover:bg-rose-50 hover:text-rose-600' : 'hover:bg-[var(--light-hover)] hover:text-[var(--light-text-primary)]',
      )}
    >
      {children}
    </button>
  );
}

export function whenText(item: CalItem) {
  const span = diffDays(item.startDay, item.endDay) + 1;
  if (!item.allDay && item.start && item.end && span === 1) {
    return `${fmt(item.startDay, { weekday: 'long', day: 'numeric', month: 'long' })} · ${timeLabel(item.start)} – ${timeLabel(item.end)}`;
  }
  if (span === 1) return fmt(item.startDay, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return `${fmt(item.startDay, { weekday: 'short', day: 'numeric', month: 'short' })} – ${fmt(item.endDay, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · ${span} days`;
}

// ------------------------------------------------------------------ an item

export function ItemCard({
  item,
  canEdit,
  onClose,
  onEdit,
  onDelete,
  onEditTerm,
}: {
  item: CalItem;
  canEdit: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => Promise<void>;
  onEditTerm: (term: Term, session: AcademicSession) => void;
}) {
  const k = KIND[item.kind];
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const isEvent = item.source.type === 'event';
  return (
    <div>
      <div className="h-1.5" style={{ background: k.color }} />
      <div className="flex items-center justify-end gap-0.5 px-2 pt-2">
        {canEdit && isEvent && (
          <>
            <IconButton onClick={onEdit} label="Edit">
              <Pencil className="h-4 w-4" />
            </IconButton>
            <IconButton onClick={() => setConfirm(true)} label="Delete" danger>
              <Trash2 className="h-4 w-4" />
            </IconButton>
          </>
        )}
        <IconButton onClick={onClose} label="Close">
          <X className="h-4 w-4" />
        </IconButton>
      </div>
      <div className="space-y-3 px-5 pb-5">
        <div className="flex gap-3">
          <span className="mt-1.5 h-3.5 w-3.5 shrink-0 rounded" style={{ background: k.color }} />
          <div className="min-w-0">
            <h3 className="font-semibold leading-snug tracking-tight" style={{ fontFamily: 'var(--font-heading)', fontSize: '1.2rem' }}>{item.title}</h3>
            <p className="mt-0.5 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>{whenText(item)}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 pl-[26px]">
          <span className="rounded-full px-2 py-0.5 font-medium" style={{ background: tint(k.color, 14), color: 'var(--light-text-primary)', fontSize: 'var(--text-tiny)' }}>
            {k.label}
          </span>
          {item.source.type === 'term' && (
            <span className="rounded-full bg-[var(--light-card)] px-2 py-0.5 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-tiny)' }}>
              {item.source.term.name} · {item.source.session.name}
            </span>
          )}
        </div>
        {item.location && (
          <p className="flex items-center gap-2.5 pl-[2px] text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
            <MapPin className="h-4 w-4 shrink-0 text-[var(--light-text-muted)]" /> {item.location}
          </p>
        )}
        {item.description && (
          <p className="flex gap-2.5 pl-[2px] text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
            <AlignLeft className="mt-0.5 h-4 w-4 shrink-0 text-[var(--light-text-muted)]" />
            <span className="whitespace-pre-line">{item.description}</span>
          </p>
        )}
        {item.source.type === 'term' && canEdit && (
          <button
            type="button"
            onClick={() => item.source.type === 'term' && onEditTerm(item.source.term, item.source.session)}
            className="ml-[26px] inline-flex items-center gap-1.5 rounded-full border border-[var(--light-border)] px-3 py-1.5 font-medium transition hover:border-[var(--agora-blue)] hover:text-[var(--agora-blue)]"
            style={{ fontSize: 'var(--text-small)' }}
          >
            <CalendarDays className="h-3.5 w-3.5" /> Edit {item.source.term.name} dates
          </button>
        )}
        <AnimatePresence>
          {confirm && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="mt-1 rounded-xl bg-rose-50 p-3">
                <p className="text-rose-800" style={{ fontSize: 'var(--text-small)' }}>Delete this from the school calendar? Everyone stops seeing it.</p>
                <div className="mt-2 flex justify-end gap-2">
                  <button type="button" onClick={() => setConfirm(false)} className="rounded-full px-3 py-1 font-medium text-rose-800 hover:bg-rose-100" style={{ fontSize: 'var(--text-small)' }}>
                    Keep
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await onDelete();
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                    style={{ fontSize: 'var(--text-small)' }}
                  >
                    {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Delete
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ create / edit

export type Draft = {
  title: string;
  type: CalendarEventType;
  allDay: boolean;
  startDay: Day;
  endDay: Day;
  startTime: string;
  endTime: string;
  location: string;
  description: string;
};

const inputCls =
  'w-full rounded-lg border border-transparent bg-[var(--light-card)] px-2.5 py-1.5 outline-none transition focus:border-[var(--agora-blue)] focus:bg-white';

export function EventEditor({
  initial,
  mode,
  rooms,
  onSave,
  onCancel,
}: {
  initial: Draft;
  mode: 'create' | 'edit';
  rooms: string[];
  onSave: (d: Draft) => Promise<void>;
  onCancel: () => void;
}) {
  const [d, setD] = useState<Draft>(initial);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const problem = !d.title.trim()
    ? 'Add a title'
    : d.endDay < d.startDay
      ? 'Ends before it starts'
      : !d.allDay && d.startDay === d.endDay && d.endTime <= d.startTime
        ? 'Ends before it starts'
        : null;
  const color = KIND[d.type].color;

  const save = async () => {
    if (problem || busy) return;
    setBusy(true);
    try {
      await onSave(d);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void save();
      }}
    >
      <motion.div className="h-1.5" animate={{ background: color }} />
      <div className="space-y-4 p-5">
        <input
          autoFocus
          value={d.title}
          onChange={(e) => set('title', e.target.value)}
          placeholder={mode === 'create' ? 'Add a title' : 'Title'}
          className="w-full border-b-2 border-[var(--light-border)] bg-transparent pb-1.5 font-semibold tracking-tight outline-none transition placeholder:text-slate-300 focus:border-[var(--agora-blue)]"
          style={{ fontFamily: 'var(--font-heading)', fontSize: '1.3rem' }}
        />

        <div className="flex flex-wrap gap-1.5">
          {CREATABLE.map((t) => {
            const on = d.type === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => set('type', t)}
                className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium transition', on ? 'text-[var(--light-text-primary)]' : 'border-[var(--light-border)] text-[var(--light-text-secondary)] hover:border-slate-300')}
                style={{ fontSize: 'var(--text-tiny)', ...(on ? { background: tint(KIND[t].color, 14), borderColor: KIND[t].color } : {}) }}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: KIND[t].color }} />
                {KIND[t].label}
              </button>
            );
          })}
        </div>

        <div className="flex gap-3">
          <Clock className="mt-2 h-4 w-4 shrink-0 text-[var(--light-text-muted)]" />
          <div className="min-w-0 flex-1 space-y-2" style={{ fontSize: 'var(--text-small)' }}>
            <div className="flex flex-wrap items-center gap-2">
              <input type="date" value={d.startDay} onChange={(e) => setD((x) => ({ ...x, startDay: e.target.value, endDay: x.endDay < e.target.value ? e.target.value : x.endDay }))} className={cn(inputCls, 'w-auto')} />
              {!d.allDay && (
                <>
                  <input type="time" value={d.startTime} step={900} onChange={(e) => set('startTime', e.target.value)} className={cn(inputCls, 'w-auto')} />
                  <span className="text-[var(--light-text-muted)]">–</span>
                  <input type="time" value={d.endTime} step={900} onChange={(e) => set('endTime', e.target.value)} className={cn(inputCls, 'w-auto')} />
                </>
              )}
              {d.allDay && (
                <>
                  <span className="text-[var(--light-text-muted)]">to</span>
                  <input type="date" value={d.endDay} min={d.startDay} onChange={(e) => set('endDay', e.target.value)} className={cn(inputCls, 'w-auto')} />
                </>
              )}
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-[var(--light-text-secondary)]">
              <span className={cn('relative h-5 w-9 rounded-full transition-colors', d.allDay ? 'bg-[var(--agora-blue)]' : 'bg-slate-200')}>
                <motion.span layout className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow', d.allDay ? 'right-0.5' : 'left-0.5')} />
              </span>
              <input type="checkbox" className="sr-only" checked={d.allDay} onChange={(e) => setD((x) => ({ ...x, allDay: e.target.checked, endDay: e.target.checked ? x.endDay : x.startDay }))} />
              All day
            </label>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <MapPin className="h-4 w-4 shrink-0 text-[var(--light-text-muted)]" />
          <input value={d.location} onChange={(e) => set('location', e.target.value)} placeholder="Add a place or room" list="calendar-rooms" className={inputCls} style={{ fontSize: 'var(--text-small)' }} />
          <datalist id="calendar-rooms">
            {rooms.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </div>

        <div className="flex gap-3">
          <AlignLeft className="mt-2 h-4 w-4 shrink-0 text-[var(--light-text-muted)]" />
          <textarea value={d.description} onChange={(e) => set('description', e.target.value)} rows={2} placeholder="Add details for staff and students" className={cn(inputCls, 'resize-none')} style={{ fontSize: 'var(--text-small)' }} />
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-[var(--light-border)] bg-[var(--light-card)]/50 px-5 py-3">
        <span className="text-[var(--light-text-muted)]" style={{ fontSize: '0.68rem' }}>
          {problem && d.title ? problem : 'Ctrl + Enter to save'}
        </span>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="rounded-full px-3 py-1.5 font-medium text-[var(--light-text-secondary)] hover:bg-[var(--light-hover)]" style={{ fontSize: 'var(--text-small)' }}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={!!problem || busy}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--agora-blue)] px-4 py-1.5 font-semibold text-white shadow-[0_6px_14px_-6px_rgba(36,144,253,0.8)] transition hover:brightness-105 disabled:opacity-50 disabled:shadow-none"
            style={{ fontSize: 'var(--text-small)' }}
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {mode === 'create' ? 'Save' : 'Save changes'}
          </button>
        </div>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ a full day

export function DayList({ day, items, onOpen, onClose }: { day: Day; items: CalItem[]; onOpen: (i: CalItem, el: HTMLElement) => void; onClose: () => void }) {
  return (
    <div className="p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="font-semibold uppercase tracking-[0.08em] text-[var(--light-text-muted)]" style={{ fontSize: '0.64rem' }}>{fmt(day, { weekday: 'long' })}</p>
          <p className="font-semibold" style={{ fontFamily: 'var(--font-heading)', fontSize: '1.4rem' }}>{fmt(day, { day: 'numeric', month: 'long' })}</p>
        </div>
        <IconButton onClick={onClose} label="Close">
          <X className="h-4 w-4" />
        </IconButton>
      </div>
      <div className="space-y-1">
        {items.map((i) => {
          const k = KIND[i.kind];
          return (
            <button
              key={i.id}
              type="button"
              onClick={(e) => onOpen(i, e.currentTarget)}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left font-medium transition hover:brightness-95"
              style={{ background: tint(k.color, 14), boxShadow: `inset 3px 0 0 ${k.color}`, fontSize: '0.78rem' }}
            >
              {!i.allDay && i.start && <span className="tabular-nums text-[var(--light-text-muted)]">{timeLabel(i.start)}</span>}
              <span className="truncate">{i.title}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
