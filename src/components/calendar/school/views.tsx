'use client';

import { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Flag, MapPin, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  type CalItem,
  type Day,
  type DayKind,
  KIND,
  NON_SCHOOL_BG,
  addDays,
  diffDays,
  fmt,
  fromDay,
  itemsOn,
  layoutWeek,
  monthGrid,
  sameMonth,
  timeLabel,
  tint,
  toDay,
  today,
} from './model';

export const EASE = [0.22, 1, 0.36, 1] as const;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export type Anchor = { x: number; y: number; w: number; h: number };
export const rectOf = (el: Element): Anchor => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};

type Common = {
  items: CalItem[];
  dayKind: (d: Day) => DayKind;
  onCreate: (day: Day, at: Anchor, time?: string) => void;
  onOpen: (item: CalItem, at: Anchor) => void;
};

const DAY_KIND_LABEL: Partial<Record<DayKind, string>> = {
  holiday: 'Public holiday',
  break: 'Half-term break',
  outside: 'Between terms',
  weekend: 'No school',
};

// ------------------------------------------------------------------ month

const LANE_H = 22;
const LANE_TOP = 34;
const MAX_LANES = 3;

export function MonthView({
  anchor,
  direction,
  schoolWeek,
  onMore,
  ...c
}: Common & {
  anchor: Day;
  direction: number;
  schoolWeek: (d: Day) => { term: { name: string }; week: number } | null;
  onMore: (day: Day, at: Anchor) => void;
}) {
  const weeks = useMemo(() => monthGrid(anchor), [anchor]);
  const now = today();

  return (
    <div className="flex h-full flex-col">
      <div className="grid grid-cols-[44px_repeat(7,minmax(0,1fr))] border-b border-[var(--light-border)]">
        <span />
        {WEEKDAYS.map((w) => (
          <span key={w} className="px-2 py-2 font-semibold uppercase tracking-[0.08em] text-[var(--light-text-muted)]" style={{ fontSize: '0.66rem' }}>
            {w}
          </span>
        ))}
      </div>

      <div className="relative flex-1 overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <motion.div
            key={anchor.slice(0, 7)}
            custom={direction}
            initial={{ opacity: 0, y: direction * 18 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.32, ease: EASE } }}
            exit={{ opacity: 0, y: direction * -18, transition: { duration: 0.16 } }}
            className="grid h-full"
            style={{ gridTemplateRows: `repeat(${weeks.length}, minmax(122px, 1fr))` }}
          >
            {weeks.map((week) => {
              const segs = layoutWeek(week, c.items);
              const hidden = week.map((_, col) => segs.filter((s) => s.lane >= MAX_LANES && col >= s.col && col < s.col + s.span).length);
              const sw = week.map(schoolWeek).find(Boolean);
              return (
                <div key={week[0]} className="grid grid-cols-[44px_repeat(7,minmax(0,1fr))] border-b border-[var(--light-border)] last:border-b-0">
                  <div className="flex justify-center pt-2.5" title={sw ? `${sw.term.name}, week ${sw.week}` : undefined}>
                    {sw && (
                      <span className="rounded-md px-1 py-0.5 font-semibold tabular-nums text-[var(--light-text-muted)]" style={{ fontSize: '0.62rem' }}>
                        W{sw.week}
                      </span>
                    )}
                  </div>
                  <div className="relative col-span-7 grid grid-cols-7">
                    {week.map((d, col) => {
                      const kind = c.dayKind(d);
                      const out = !sameMonth(d, anchor);
                      const isToday = d === now;
                      return (
                        <div
                          key={d}
                          role="button"
                          tabIndex={-1}
                          onClick={(e) => c.onCreate(d, rectOf(e.currentTarget))}
                          className={cn(
                            'group relative cursor-pointer border-l border-[var(--light-border)] transition-colors hover:bg-[color-mix(in_srgb,var(--agora-blue)_3%,white)]',
                            kind === 'weekend' && 'bg-slate-50/70',
                          )}
                          style={kind !== 'school' && kind !== 'weekend' ? { backgroundImage: NON_SCHOOL_BG } : undefined}
                          title={DAY_KIND_LABEL[kind]}
                        >
                          <div className="flex items-center justify-between px-2 pt-1.5">
                            <span
                              className={cn(
                                'grid h-6 min-w-6 place-items-center rounded-full px-1 font-medium tabular-nums transition-colors',
                                isToday ? 'bg-[var(--agora-blue)] text-white shadow-[0_4px_10px_-2px_rgba(36,144,253,0.6)]' : out ? 'text-slate-300' : 'text-[var(--light-text-primary)]',
                              )}
                              style={{ fontSize: '0.78rem' }}
                            >
                              {d.endsWith('-01') && !isToday ? fmt(d, { day: 'numeric', month: 'short' }) : Number(d.slice(8))}
                            </span>
                            <Plus className="h-3.5 w-3.5 text-[var(--light-text-muted)] opacity-0 transition group-hover:opacity-100" />
                          </div>
                          {hidden[col] > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onMore(d, rectOf(e.currentTarget));
                              }}
                              className="absolute bottom-1 left-1.5 rounded-md px-1.5 py-0.5 font-semibold text-[var(--light-text-secondary)] hover:bg-[var(--light-hover)]"
                              style={{ fontSize: '0.7rem' }}
                            >
                              +{hidden[col]} more
                            </button>
                          )}
                        </div>
                      );
                    })}

                    <div className="pointer-events-none absolute inset-0">
                      {segs
                        .filter((s) => s.lane < MAX_LANES)
                        .map((s) => (
                          <Bar key={s.item.id + week[0]} seg={s} onOpen={c.onOpen} />
                        ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function Bar({ seg, onOpen }: { seg: ReturnType<typeof layoutWeek>[number]; onOpen: Common['onOpen'] }) {
  const { item } = seg;
  const k = KIND[item.kind];
  const multi = item.startDay !== item.endDay || item.allDay;
  const milestone = item.kind === 'TERM_START' || item.kind === 'TERM_END';
  const style: React.CSSProperties = {
    top: LANE_TOP + seg.lane * LANE_H,
    left: `calc(${(seg.col / 7) * 100}% + 3px)`,
    width: `calc(${(seg.span / 7) * 100}% - 6px)`,
    height: LANE_H - 3,
  };
  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 3 }}
      animate={{ opacity: 1, y: 0, transition: { delay: 0.05 + seg.lane * 0.04, duration: 0.25 } }}
      whileHover={{ y: -1 }}
      onClick={(e) => {
        e.stopPropagation();
        onOpen(item, rectOf(e.currentTarget));
      }}
      className={cn(
        'pointer-events-auto absolute flex items-center gap-1.5 overflow-hidden px-1.5 text-left font-medium transition-shadow hover:shadow-[0_4px_12px_-4px_rgba(2,23,61,0.25)]',
        seg.continuesLeft ? 'rounded-l-none' : 'rounded-l-md',
        seg.continuesRight ? 'rounded-r-none' : 'rounded-r-md',
      )}
      style={{
        ...style,
        fontSize: '0.72rem',
        background: milestone ? '#0a1a3f' : multi ? tint(k.color, 16) : 'transparent',
        color: milestone ? 'white' : 'var(--light-text-primary)',
        boxShadow: multi && !milestone && !seg.continuesLeft ? `inset 3px 0 0 ${k.color}` : undefined,
      }}
    >
      {milestone ? (
        <Flag className="h-3 w-3 shrink-0 text-sky-300" />
      ) : !multi ? (
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: k.color }} />
      ) : null}
      {!multi && item.start && <span className="shrink-0 tabular-nums text-[var(--light-text-muted)]">{timeLabel(item.start)}</span>}
      <span className="truncate">{seg.continuesLeft ? `${item.title} (cont.)` : item.title}</span>
    </motion.button>
  );
}

// ------------------------------------------------------------------ week

const HOUR_H = 52;

export function WeekView({ anchor, direction, ...c }: Common & { anchor: Day; direction: number }) {
  const start = useMemo(() => {
    const d = fromDay(anchor);
    return addDays(anchor, -((d.getDay() + 6) % 7));
  }, [anchor]);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(start, i)), [start]);
  const allDay = c.items.filter((i) => i.allDay || i.startDay !== i.endDay);
  const timed = c.items.filter((i) => !i.allDay && i.startDay === i.endDay && i.start && i.end);
  const segs = layoutWeek(days, allDay);
  const lanes = Math.max(1, ...segs.map((s) => s.lane + 1));
  const hours = useMemo(() => {
    let lo = 7;
    let hi = 17;
    for (const t of timed) {
      lo = Math.min(lo, t.start!.getHours());
      hi = Math.max(hi, t.end!.getHours() + (t.end!.getMinutes() ? 1 : 0));
    }
    return { lo, hi: Math.min(24, Math.max(hi, lo + 8)) };
  }, [timed]);
  const now = new Date();
  const nowDay = toDay(now);

  return (
    <AnimatePresence mode="popLayout" initial={false} custom={direction}>
      <motion.div
        key={start}
        initial={{ opacity: 0, x: direction * 24 }}
        animate={{ opacity: 1, x: 0, transition: { duration: 0.3, ease: EASE } }}
        exit={{ opacity: 0, x: direction * -24, transition: { duration: 0.15 } }}
        className="flex h-full flex-col"
      >
        {/* Day heads */}
        <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-[var(--light-border)]">
          <span />
          {days.map((d) => {
            const isToday = d === nowDay;
            return (
              <div key={d} className="flex flex-col items-center gap-0.5 py-2">
                <span className={cn('font-semibold uppercase tracking-[0.08em]', isToday ? 'text-[var(--agora-blue)]' : 'text-[var(--light-text-muted)]')} style={{ fontSize: '0.66rem' }}>
                  {fmt(d, { weekday: 'short' })}
                </span>
                <span
                  className={cn('grid h-8 w-8 place-items-center rounded-full font-semibold tabular-nums', isToday ? 'bg-[var(--agora-blue)] text-white' : 'text-[var(--light-text-primary)]')}
                  style={{ fontSize: '1rem', fontFamily: 'var(--font-heading)' }}
                >
                  {Number(d.slice(8))}
                </span>
              </div>
            );
          })}
        </div>

        {/* All-day lane */}
        <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-[var(--light-border)]">
          <span className="self-center pr-2 text-right text-[var(--light-text-muted)]" style={{ fontSize: '0.62rem' }}>
            all-day
          </span>
          <div className="relative col-span-7 grid grid-cols-7" style={{ height: lanes * LANE_H + 8 }}>
            {days.map((d) => (
              <div key={d} className="cursor-pointer border-l border-[var(--light-border)] hover:bg-[var(--light-hover)]" onClick={(e) => c.onCreate(d, rectOf(e.currentTarget))} />
            ))}
            <div className="pointer-events-none absolute inset-0 -top-[30px]">
              {segs.map((s) => (
                <Bar key={s.item.id} seg={s} onOpen={c.onOpen} />
              ))}
            </div>
          </div>
        </div>

        {/* Time grid */}
        <div className="relative flex-1 overflow-y-auto">
          <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))]" style={{ height: (hours.hi - hours.lo) * HOUR_H }}>
            <div className="relative">
              {Array.from({ length: hours.hi - hours.lo }, (_, i) => (
                <span key={i} className="absolute right-2 -translate-y-1/2 text-[var(--light-text-muted)] tabular-nums" style={{ top: i * HOUR_H, fontSize: '0.64rem' }}>
                  {i === 0 ? '' : timeLabel(new Date(2000, 0, 1, hours.lo + i))}
                </span>
              ))}
            </div>
            {days.map((d) => {
              const kind = c.dayKind(d);
              const dayItems = timed.filter((t) => t.startDay === d);
              const placed = placeOverlaps(dayItems);
              return (
                <div
                  key={d}
                  className={cn('relative cursor-pointer border-l border-[var(--light-border)]', kind === 'weekend' && 'bg-slate-50/70')}
                  style={kind !== 'school' && kind !== 'weekend' ? { backgroundImage: NON_SCHOOL_BG } : undefined}
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    const mins = Math.round((((e.clientY - r.top) / HOUR_H) * 60) / 30) * 30;
                    const h = hours.lo + Math.floor(mins / 60);
                    const m = mins % 60;
                    c.onCreate(d, { x: e.clientX, y: e.clientY, w: 1, h: 1 }, `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
                  }}
                >
                  {Array.from({ length: hours.hi - hours.lo }, (_, i) => (
                    <div key={i} className="border-t border-[var(--light-border)]" style={{ height: HOUR_H }} />
                  ))}
                  {placed.map(({ item, col, cols }) => {
                    const top = ((item.start!.getHours() - hours.lo) * 60 + item.start!.getMinutes()) * (HOUR_H / 60);
                    const height = Math.max(20, ((item.end!.getTime() - item.start!.getTime()) / 60000) * (HOUR_H / 60) - 2);
                    const k = KIND[item.kind];
                    return (
                      <motion.button
                        key={item.id}
                        type="button"
                        initial={{ opacity: 0, scale: 0.97 }}
                        animate={{ opacity: 1, scale: 1 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          c.onOpen(item, rectOf(e.currentTarget));
                        }}
                        className="absolute overflow-hidden rounded-lg px-2 py-1 text-left transition-shadow hover:z-10 hover:shadow-[0_8px_20px_-8px_rgba(2,23,61,0.35)]"
                        style={{
                          top,
                          height,
                          left: `calc(${(col / cols) * 100}% + 2px)`,
                          width: `calc(${100 / cols}% - 4px)`,
                          background: tint(k.color, 16),
                          boxShadow: `inset 3px 0 0 ${k.color}`,
                        }}
                      >
                        <span className="block truncate font-semibold text-[var(--light-text-primary)]" style={{ fontSize: '0.72rem' }}>{item.title}</span>
                        {height > 34 && (
                          <span className="block truncate text-[var(--light-text-secondary)]" style={{ fontSize: '0.66rem' }}>
                            {timeLabel(item.start!)} – {timeLabel(item.end!)}
                            {item.location ? ` · ${item.location}` : ''}
                          </span>
                        )}
                      </motion.button>
                    );
                  })}
                  {d === nowDay && now.getHours() >= hours.lo && now.getHours() < hours.hi && (
                    <div className="pointer-events-none absolute inset-x-0 z-10" style={{ top: ((now.getHours() - hours.lo) * 60 + now.getMinutes()) * (HOUR_H / 60) }}>
                      <span className="absolute -left-1 -top-1 h-2.5 w-2.5 rounded-full bg-rose-500" />
                      <span className="block h-0.5 bg-rose-500" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

/** Side-by-side columns for events that overlap in time. */
function placeOverlaps(items: CalItem[]) {
  const sorted = [...items].sort((a, b) => a.start!.getTime() - b.start!.getTime());
  const out: { item: CalItem; col: number; cols: number }[] = [];
  let group: { item: CalItem; col: number }[] = [];
  let groupEnd = 0;
  const flush = () => {
    const cols = Math.max(1, ...group.map((g) => g.col + 1));
    group.forEach((g) => out.push({ ...g, cols }));
    group = [];
  };
  for (const item of sorted) {
    if (group.length && item.start!.getTime() >= groupEnd) flush();
    const used = new Set(group.filter((g) => g.item.end!.getTime() > item.start!.getTime()).map((g) => g.col));
    let col = 0;
    while (used.has(col)) col++;
    group.push({ item, col });
    groupEnd = Math.max(groupEnd, item.end!.getTime());
  }
  flush();
  return out;
}

// ------------------------------------------------------------------ schedule

export function ScheduleView({
  anchor,
  schoolWeek,
  onNew,
  ...c
}: Common & {
  anchor: Day;
  schoolWeek: (d: Day) => { term: { name: string }; week: number } | null;
  onNew: () => void;
}) {
  const a = fromDay(anchor);
  const first = toDay(new Date(a.getFullYear(), a.getMonth(), 1));
  const last = toDay(new Date(a.getFullYear(), a.getMonth() + 1, 0));
  const now = today();
  const rows = useMemo(() => {
    const out: { day: Day; items: CalItem[] }[] = [];
    for (let d = first; d <= last; d = addDays(d, 1)) {
      const items = c.items.filter((i) => i.startDay === d || (d === first && i.startDay < first && i.endDay >= first));
      if (items.length || d === now) out.push({ day: d, items: items.sort((x, y) => (x.allDay === y.allDay ? (x.start?.getTime() ?? 0) - (y.start?.getTime() ?? 0) : x.allDay ? -1 : 1)) });
    }
    return out;
  }, [c.items, first, last, now]);

  if (!rows.some((r) => r.items.length)) {
    return (
      <div className="grid h-full place-items-center py-20 text-center">
        <div>
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[color-mix(in_srgb,var(--agora-blue)_10%,white)] text-[var(--agora-blue)]">
            <Plus className="h-6 w-6" />
          </div>
          <p className="mt-4 font-semibold" style={{ fontFamily: 'var(--font-heading)', fontSize: '1.15rem' }}>Nothing planned in {fmt(anchor, { month: 'long' })}</p>
          <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>Add sports day, a PTA meeting or a holiday.</p>
          <button type="button" onClick={onNew} className="mt-4 rounded-full bg-[var(--agora-blue)] px-4 py-2 font-semibold text-white" style={{ fontSize: 'var(--text-small)' }}>
            New event
          </button>
        </div>
      </div>
    );
  }

  let lastWeek = '';
  return (
    <div className="h-full overflow-y-auto px-2 pb-6 sm:px-4">
      {rows.map(({ day: d, items }, i) => {
        const sw = schoolWeek(d);
        const wkKey = sw ? `${sw.term.name}-${sw.week}` : '';
        const showWeek = sw && wkKey !== lastWeek;
        lastWeek = wkKey || lastWeek;
        const isToday = d === now;
        return (
          <div key={d}>
            {showWeek && (
              <p className="mb-1 mt-4 flex items-center gap-2 px-2 font-semibold uppercase tracking-[0.1em] text-[var(--light-text-muted)]" style={{ fontSize: '0.62rem' }}>
                {sw!.term.name} · Week {sw!.week}
                <span className="h-px flex-1 bg-[var(--light-border)]" />
              </p>
            )}
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 12) * 0.025 } }}
              className={cn('flex gap-4 rounded-2xl px-2 py-2.5', isToday && 'bg-[color-mix(in_srgb,var(--agora-blue)_5%,white)]')}
            >
              <button type="button" onClick={(e) => c.onCreate(d, rectOf(e.currentTarget))} className="w-14 shrink-0 text-center">
                <span className={cn('block font-semibold uppercase tracking-[0.08em]', isToday ? 'text-[var(--agora-blue)]' : 'text-[var(--light-text-muted)]')} style={{ fontSize: '0.62rem' }}>
                  {fmt(d, { weekday: 'short' })}
                </span>
                <span
                  className={cn('mx-auto mt-0.5 grid h-9 w-9 place-items-center rounded-full font-semibold tabular-nums', isToday ? 'bg-[var(--agora-blue)] text-white' : 'text-[var(--light-text-primary)]')}
                  style={{ fontFamily: 'var(--font-heading)', fontSize: '1.05rem' }}
                >
                  {Number(d.slice(8))}
                </span>
              </button>
              <div className="min-w-0 flex-1 space-y-1.5 pt-0.5">
                {items.length === 0 && (
                  <p className="pt-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>Nothing on today</p>
                )}
                {items.map((item) => {
                  const k = KIND[item.kind];
                  const span = diffDays(item.startDay, item.endDay) + 1;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={(e) => c.onOpen(item, rectOf(e.currentTarget))}
                      className="group flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2 text-left transition hover:border-[var(--light-border)] hover:bg-white hover:shadow-[0_6px_16px_-10px_rgba(2,23,61,0.3)]"
                    >
                      <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: k.color }} />
                      <span className="w-24 shrink-0 tabular-nums text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
                        {item.allDay || !item.start ? (span > 1 ? `${span} days` : 'All day') : `${timeLabel(item.start)} – ${timeLabel(item.end!)}`}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium" style={{ fontSize: 'var(--text-body)' }}>{item.title}</span>
                        <span className="flex items-center gap-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                          {k.label}
                          {span > 1 && <span>· until {fmt(item.endDay, { weekday: 'short', day: 'numeric', month: 'short' })}</span>}
                          {item.location && (
                            <span className="inline-flex items-center gap-0.5">
                              · <MapPin className="h-3 w-3" /> {item.location}
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------ mini month

export function MiniMonth({
  month,
  onMonth,
  selected,
  marks,
  dayKind,
  onPick,
}: {
  month: Day;
  onMonth: (d: Day) => void;
  selected: Day;
  marks: Set<Day>;
  dayKind: (d: Day) => DayKind;
  onPick: (d: Day) => void;
}) {
  const weeks = monthGrid(month);
  const now = today();
  const shift = (n: number) => {
    const m = fromDay(month);
    onMonth(toDay(new Date(m.getFullYear(), m.getMonth() + n, 1)));
  };
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="font-semibold" style={{ fontSize: 'var(--text-small)' }}>{fmt(month, { month: 'long', year: 'numeric' })}</p>
        <div className="flex">
          <button type="button" onClick={() => shift(-1)} className="grid h-7 w-7 place-items-center rounded-full text-[var(--light-text-muted)] hover:bg-[var(--light-hover)]" aria-label="Previous month">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => shift(1)} className="grid h-7 w-7 place-items-center rounded-full text-[var(--light-text-muted)] hover:bg-[var(--light-hover)]" aria-label="Next month">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center">
        {WEEKDAYS.map((w) => (
          <span key={w} className="pb-1 font-semibold text-[var(--light-text-muted)]" style={{ fontSize: '0.6rem' }}>
            {w[0]}
          </span>
        ))}
        {weeks.flat().map((d) => {
          const out = !sameMonth(d, month);
          const isToday = d === now;
          const isSel = d === selected;
          const off = dayKind(d) !== 'school';
          return (
            <button
              key={d}
              type="button"
              onClick={() => onPick(d)}
              className="relative grid h-8 place-items-center"
              aria-label={fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}
            >
              <span
                className={cn(
                  'grid h-7 w-7 place-items-center rounded-full tabular-nums transition-colors',
                  isToday ? 'bg-[var(--agora-blue)] font-semibold text-white' : isSel ? 'bg-[color-mix(in_srgb,var(--agora-blue)_14%,white)] font-semibold text-[var(--agora-blue)]' : 'hover:bg-[var(--light-hover)]',
                  !isToday && !isSel && (out ? 'text-slate-300' : off ? 'text-[var(--light-text-muted)]' : 'text-[var(--light-text-primary)]'),
                )}
                style={{ fontSize: '0.72rem' }}
              >
                {Number(d.slice(8))}
              </span>
              {marks.has(d) && !isToday && <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-[var(--agora-blue)]" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export { itemsOn };
