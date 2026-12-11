'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight, Download, Loader2, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';
import { EditTermDatesModal } from '@/components/modals';
import { PermissionResource, PermissionType, useCurrentAdminPermissions } from '@/hooks/usePermissions';
import { useSchoolType } from '@/hooks/useSchoolType';
import { useWorkingDays } from '@/hooks/useRuntimePolicies';
import {
  schoolAdminApi,
  useCreateEventMutation,
  useDeleteEventMutation,
  useGetEventsQuery,
  useGetRoomsQuery,
  useGetSessionsQuery,
  useGetUpcomingEventsQuery,
  useImportNigerianHolidaysMutation,
  useUpdateEventMutation,
  type AcademicSession,
  type CalendarEvent,
  type Term,
} from '@/lib/store/api/schoolAdminApi';
import {
  type CalItem,
  type Day,
  KIND,
  LAYERS,
  type Layer,
  addDays,
  diffDays,
  eventToItem,
  fmt,
  fromDay,
  itemsOn,
  makeDayKind,
  makeSchoolWeek,
  mondayOf,
  monthGrid,
  termItems,
  toDay,
  today,
} from './model';
import { type Anchor, EASE, MiniMonth, MonthView, ScheduleView, WeekView, rectOf } from './views';
import { DayList, type Draft, EventEditor, ItemCard, Popover } from './popovers';

type View = 'month' | 'week' | 'schedule';
const VIEWS: { id: View; label: string; key: string }[] = [
  { id: 'month', label: 'Month', key: 'M' },
  { id: 'week', label: 'Week', key: 'W' },
  { id: 'schedule', label: 'Schedule', key: 'S' },
];

type Pop =
  | { kind: 'item'; item: CalItem; at: Anchor }
  | { kind: 'create'; draft: Draft; at: Anchor }
  | { kind: 'edit'; item: CalItem; draft: Draft; at: Anchor }
  | { kind: 'day'; day: Day; at: Anchor }
  | null;

const errText = (e: unknown, fallback: string) => {
  const m = (e as { data?: { message?: string | string[] } })?.data?.message;
  return Array.isArray(m) ? m[0] : m || fallback;
};

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const plusHour = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${String(Math.min(23, h + 1)).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

function usePersisted<T>(key: string, initial: T, encode: (v: T) => string, decode: (s: string) => T) {
  const [v, setV] = useState<T>(initial);
  useEffect(() => {
    const raw = localStorage.getItem(key);
    if (raw) {
      try {
        setV(decode(raw));
      } catch {
        /* ignore */
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = useCallback(
    (next: T) => {
      setV(next);
      localStorage.setItem(key, encode(next));
    },
    [key, encode],
  );
  return [v, set] as const;
}

const encodeView = (v: View) => v;
const decodeView = (s: string) => (['month', 'week', 'schedule'].includes(s) ? (s as View) : 'month');
const encodeLayers = (v: Set<Layer>) => JSON.stringify([...v]);
const decodeLayers = (s: string) => new Set<Layer>(JSON.parse(s));

export function SchoolCalendar({ schoolId, jump }: { schoolId: string; jump?: { day: Day; n: number } }) {
  const params = useSearchParams();
  const { currentType } = useSchoolType();
  const schoolType = currentType || undefined;
  const workingDays = useWorkingDays();
  const { hasPermission } = useCurrentAdminPermissions();
  const canEdit = hasPermission(PermissionResource.CALENDAR, PermissionType.WRITE);
  const canEditTerms = hasPermission(PermissionResource.SESSIONS, PermissionType.WRITE);

  const [view, setView] = usePersisted<View>('schoolbud.calendar.view', 'month', encodeView, decodeView);
  const [hidden, setHidden] = usePersisted<Set<Layer>>('schoolbud.calendar.hidden', new Set(), encodeLayers, decodeLayers);
  const [anchor, setAnchor] = useState<Day>(today());
  const [railMonth, setRailMonth] = useState<Day>(today());
  const [direction, setDirection] = useState(1);
  const [pop, setPop] = useState<Pop>(null);
  const [editTerm, setEditTerm] = useState<{ term: Term; session: AcademicSession } | null>(null);

  useEffect(() => {
    if (!jump) return;
    setDirection(jump.day >= anchor ? 1 : -1);
    setAnchor(jump.day);
    setRailMonth(jump.day);
    if (view === 'schedule') return;
    setView('month');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jump?.n]);

  // ---------------------------------------------------------------- data
  const range = useMemo(() => {
    if (view === 'week') {
      const s = mondayOf(anchor);
      return { from: s, to: addDays(s, 6) };
    }
    const grid = monthGrid(anchor);
    return { from: grid[0][0], to: grid[grid.length - 1][6] };
  }, [anchor, view]);
  const rangeArgs = (from: Day, to: Day) => ({
    schoolId,
    startDate: fromDay(from).toISOString(),
    endDate: new Date(fromDay(to).getTime() + 86_399_999).toISOString(),
    schoolType,
  });

  const { data: sessionsRes } = useGetSessionsQuery({ schoolId, schoolType });
  const sessions = useMemo(() => sessionsRes?.data ?? [], [sessionsRes]);
  const { data: eventsRes, isFetching } = useGetEventsQuery(rangeArgs(range.from, range.to));
  const { data: upcomingRes } = useGetUpcomingEventsQuery({ schoolId, days: 60, schoolType });
  const editing = pop?.kind === 'create' || pop?.kind === 'edit';
  const { data: roomsRes } = useGetRoomsQuery({ schoolId }, { skip: !editing });
  const rooms = roomsRes?.data ?? [];
  const prefetch = schoolAdminApi.usePrefetch('getEvents');

  const [createEvent] = useCreateEventMutation();
  const [updateEvent] = useUpdateEventMutation();
  const [deleteEvent] = useDeleteEventMutation();
  const [importHolidays, { isLoading: importing }] = useImportNigerianHolidaysMutation();

  const allItems = useMemo(() => [...(eventsRes?.data ?? []).map(eventToItem), ...termItems(sessions)], [eventsRes, sessions]);
  const items = useMemo(() => allItems.filter((i) => !hidden.has(KIND[i.kind].layer)), [allItems, hidden]);
  const dayKind = useMemo(() => makeDayKind(sessions, allItems, workingDays as never), [sessions, allItems, workingDays]);
  const schoolWeek = useMemo(() => makeSchoolWeek(sessions), [sessions]);
  const marks = useMemo(() => {
    const s = new Set<Day>();
    for (const i of items) for (let d = i.startDay; d <= i.endDay && diffDays(i.startDay, d) < 62; d = addDays(d, 1)) s.add(d);
    return s;
  }, [items]);
  const counts = useMemo(() => {
    const c: Partial<Record<Layer, number>> = {};
    for (const i of allItems) if (i.endDay >= range.from && i.startDay <= range.to) c[KIND[i.kind].layer] = (c[KIND[i.kind].layer] ?? 0) + 1;
    return c;
  }, [allItems, range]);
  const upcoming = useMemo(() => {
    const now = today();
    const fromEvents = (upcomingRes?.data ?? []).map(eventToItem);
    const fromTerms = termItems(sessions).filter((i) => i.startDay >= now && diffDays(now, i.startDay) <= 60);
    return [...fromEvents, ...fromTerms]
      .filter((i) => !hidden.has(KIND[i.kind].layer) && i.endDay >= now)
      .sort((a, b) => (a.startDay === b.startDay ? 0 : a.startDay < b.startDay ? -1 : 1))
      .slice(0, 6);
  }, [upcomingRes, sessions, hidden]);

  // ---------------------------------------------------------------- navigation
  const shifted = useCallback(
    (n: number): Day => {
      if (view === 'week') return addDays(anchor, 7 * n);
      const a = fromDay(anchor);
      return toDay(new Date(a.getFullYear(), a.getMonth() + n, 1));
    },
    [anchor, view],
  );
  const go = useCallback(
    (n: number) => {
      const next = shifted(n);
      setDirection(n);
      setAnchor(next);
      setRailMonth(next);
      setPop(null);
    },
    [shifted],
  );
  const goToday = useCallback(() => {
    const t = today();
    setDirection(t >= anchor ? 1 : -1);
    setAnchor(t);
    setRailMonth(t);
  }, [anchor]);
  const warm = (n: number) => {
    const next = shifted(n);
    if (view === 'week') {
      const s = mondayOf(next);
      prefetch(rangeArgs(s, addDays(s, 6)));
    } else {
      const g = monthGrid(next);
      prefetch(rangeArgs(g[0][0], g[g.length - 1][6]));
    }
  };

  // ---------------------------------------------------------------- create / edit / delete
  const openCreate = useCallback(
    (day: Day, at: Anchor, time?: string) => {
      if (!canEdit) return;
      setPop({
        kind: 'create',
        at,
        draft: { title: '', type: 'EVENT', allDay: !time, startDay: day, endDay: day, startTime: time ?? '09:00', endTime: time ? plusHour(time) : '10:00', location: '', description: '' },
      });
    },
    [canEdit],
  );

  const toPayload = (d: Draft) => {
    const room = rooms.find((r) => r.name.toLowerCase() === d.location.trim().toLowerCase());
    return {
      title: d.title.trim(),
      description: d.description.trim() || undefined,
      type: d.type,
      isAllDay: d.allDay,
      startDate: d.allDay ? `${d.startDay}T00:00:00.000Z` : new Date(`${d.startDay}T${d.startTime}`).toISOString(),
      endDate: d.allDay ? `${d.endDay}T23:59:59.999Z` : new Date(`${d.startDay}T${d.endTime}`).toISOString(),
      location: d.location.trim() || undefined,
      roomId: room?.id,
      schoolType,
    };
  };

  const saveDraft = async (d: Draft) => {
    try {
      if (pop?.kind === 'edit' && pop.item.source.type === 'event') {
        await updateEvent({ schoolId, eventId: pop.item.source.event.id, data: toPayload(d) }).unwrap();
        toast.success('Saved');
      } else {
        await createEvent({ schoolId, data: toPayload(d) }).unwrap();
        toast.success(`${d.title.trim()} added to the calendar`);
      }
      setPop(null);
    } catch (e) {
      toast.error(errText(e, 'Could not save'));
      throw e;
    }
  };

  const startEdit = (item: CalItem, at: Anchor) => {
    if (item.source.type !== 'event') return;
    const e: CalendarEvent = item.source.event;
    const s = new Date(e.startDate);
    const en = new Date(e.endDate);
    setPop({
      kind: 'edit',
      item,
      at,
      draft: {
        title: e.title,
        type: e.type,
        allDay: e.isAllDay,
        startDay: item.startDay,
        endDay: item.endDay,
        startTime: e.isAllDay ? '09:00' : hhmm(s),
        endTime: e.isAllDay ? '10:00' : hhmm(en),
        location: e.roomName || e.location || '',
        description: e.description ?? '',
      },
    });
  };

  const remove = async (item: CalItem) => {
    if (item.source.type !== 'event') return;
    try {
      await deleteEvent({ schoolId, eventId: item.source.event.id }).unwrap();
      toast.success('Deleted');
      setPop(null);
    } catch (e) {
      toast.error(errText(e, 'Could not delete'));
    }
  };

  const latestSession = useMemo(() => [...sessions].sort((a, b) => (a.endDate > b.endDate ? -1 : 1))[0], [sessions]);
  const runImport = useCallback(async () => {
    try {
      const r = await importHolidays({ schoolId, schoolType, startDate: latestSession?.startDate, endDate: latestSession?.endDate }).unwrap();
      const created = r.data?.created ?? 0;
      toast.success(created ? `Added ${created} public holiday${created === 1 ? '' : 's'}` : 'Public holidays are already on the calendar');
    } catch (e) {
      toast.error(errText(e, 'Could not add the holidays'));
    }
  }, [importHolidays, schoolId, schoolType, latestSession]);

  useEffect(() => {
    if (params.get('action') === 'import-holidays' && sessionsRes) void runImport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, sessionsRes]);

  // ---------------------------------------------------------------- keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (pop || editTerm || e.metaKey || e.ctrlKey || e.altKey) return;
      if (t.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      const k = e.key.toLowerCase();
      if (k === 't') goToday();
      else if (k === 'm') setView('month');
      else if (k === 'w') setView('week');
      else if (k === 's' || k === 'a') setView('schedule');
      else if (k === 'arrowleft' || k === 'j') go(-1);
      else if (k === 'arrowright' || k === 'k') go(1);
      else if (k === 'n' || k === 'c') {
        const el = document.getElementById('calendar-create');
        if (el) openCreate(anchor >= range.from && anchor <= range.to ? anchor : today(), rectOf(el));
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pop, editTerm, go, goToday, setView, openCreate, anchor, range]);

  // ---------------------------------------------------------------- title
  const title =
    view === 'week'
      ? (() => {
          const s = mondayOf(anchor);
          const e = addDays(s, 6);
          return s.slice(0, 7) === e.slice(0, 7)
            ? `${Number(s.slice(8))} – ${fmt(e, { day: 'numeric', month: 'long', year: 'numeric' })}`
            : `${fmt(s, { day: 'numeric', month: 'short' })} – ${fmt(e, { day: 'numeric', month: 'short', year: 'numeric' })}`;
        })()
      : fmt(anchor, { month: 'long', year: 'numeric' });
  const context = (() => {
    const probe = view === 'week' ? addDays(mondayOf(anchor), 2) : anchor.slice(0, 7) === today().slice(0, 7) ? today() : anchor;
    const sw = schoolWeek(probe);
    if (sw) return `${sw.term.name} · Week ${sw.week}`;
    const k = dayKind(probe);
    return k === 'outside' ? 'Holiday' : null;
  })();
  const isTodayInView = today() >= range.from && today() <= range.to;

  const common = {
    items,
    dayKind,
    onCreate: openCreate,
    onOpen: (item: CalItem, at: Anchor) => setPop({ kind: 'item', item, at }),
  };

  return (
    <div className="overflow-hidden rounded-3xl border border-[var(--light-border)] bg-white shadow-[0_1px_2px_rgba(2,23,61,0.04)]">
      <div className="grid lg:grid-cols-[264px_minmax(0,1fr)]">
        {/* ------------------------------------------------ rail */}
        <aside className="hidden space-y-6 border-r border-[var(--light-border)] bg-[color-mix(in_srgb,var(--light-card)_45%,white)] p-4 lg:block">
          {canEdit && (
            <motion.button
              id="calendar-create"
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={(e) => openCreate(isTodayInView ? today() : anchor, rectOf(e.currentTarget))}
              className="flex w-full items-center justify-between rounded-2xl bg-[var(--agora-blue)] px-4 py-3 font-semibold text-white shadow-[0_10px_24px_-12px_rgba(36,144,253,0.9)]"
              style={{ fontSize: 'var(--text-body)' }}
            >
              <span className="inline-flex items-center gap-2">
                <Plus className="h-4 w-4" /> New event
              </span>
              <kbd className="rounded-md bg-white/20 px-1.5 font-sans" style={{ fontSize: '0.65rem' }}>N</kbd>
            </motion.button>
          )}

          <MiniMonth
            month={railMonth}
            onMonth={setRailMonth}
            selected={anchor}
            marks={marks}
            dayKind={dayKind}
            onPick={(d) => {
              setDirection(d >= anchor ? 1 : -1);
              setAnchor(d);
              if (view === 'month' && d.slice(0, 7) === anchor.slice(0, 7)) {
                setView('week');
              }
            }}
          />

          <section>
            <p className="mb-2 font-semibold uppercase tracking-[0.1em] text-[var(--light-text-muted)]" style={{ fontSize: '0.62rem' }}>On the calendar</p>
            <ul className="space-y-0.5">
              {LAYERS.map((l) => {
                const on = !hidden.has(l.id);
                return (
                  <li key={l.id}>
                    <button
                      type="button"
                      onClick={() => {
                        const n = new Set(hidden);
                        if (on) n.add(l.id);
                        else n.delete(l.id);
                        setHidden(n);
                      }}
                      title={l.hint}
                      className="group flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-white"
                    >
                      <span className="grid h-4 w-4 place-items-center rounded-[5px] border-2 transition-colors" style={{ borderColor: l.color, background: on ? l.color : 'white' }}>
                        {on && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
                      </span>
                      <span className={cn('flex-1 truncate', on ? 'text-[var(--light-text-primary)]' : 'text-[var(--light-text-muted)]')} style={{ fontSize: 'var(--text-small)' }}>
                        {l.label}
                      </span>
                      {!!counts[l.id] && (
                        <span className="tabular-nums text-[var(--light-text-muted)]" style={{ fontSize: '0.68rem' }}>{counts[l.id]}</span>
                      )}
                    </button>
                    {l.id === 'breaks' && canEdit && (
                      <button
                        type="button"
                        onClick={runImport}
                        disabled={importing}
                        className="ml-8 inline-flex items-center gap-1 rounded-md px-1 py-0.5 font-medium text-[var(--agora-blue)] hover:underline disabled:opacity-60"
                        style={{ fontSize: '0.7rem' }}
                      >
                        {importing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />} Add Nigerian public holidays
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <section>
            <p className="mb-2 font-semibold uppercase tracking-[0.1em] text-[var(--light-text-muted)]" style={{ fontSize: '0.62rem' }}>Coming up</p>
            {upcoming.length === 0 ? (
              <p className="px-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>Nothing in the next two months.</p>
            ) : (
              <ul className="space-y-1">
                {upcoming.map((i) => {
                  const days = diffDays(today(), i.startDay);
                  const when = i.startDay <= today() ? 'Now' : days === 1 ? 'Tomorrow' : days < 7 ? fmt(i.startDay, { weekday: 'long' }) : fmt(i.startDay, { day: 'numeric', month: 'short' });
                  return (
                    <li key={i.id}>
                      <button
                        type="button"
                        onClick={(e) => {
                          const at = rectOf(e.currentTarget);
                          setDirection(i.startDay >= anchor ? 1 : -1);
                          setAnchor(i.startDay);
                          setRailMonth(i.startDay);
                          setPop({ kind: 'item', item: i, at });
                        }}
                        className="flex w-full items-start gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-white"
                      >
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: KIND[i.kind].color }} />
                        <span className="min-w-0">
                          <span className="block truncate font-medium" style={{ fontSize: 'var(--text-small)' }}>{i.title}</span>
                          <span className="block text-[var(--light-text-muted)]" style={{ fontSize: '0.7rem' }}>{when}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </aside>

        {/* ------------------------------------------------ main */}
        <div className="relative flex min-w-0 flex-col">
          <AnimatePresence>
            {isFetching && (
              <motion.div className="absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <motion.div className="h-full w-1/3 bg-[var(--agora-blue)]" animate={{ x: ['-100%', '300%'] }} transition={{ repeat: Infinity, duration: 1.1, ease: 'easeInOut' }} />
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-wrap items-center gap-3 border-b border-[var(--light-border)] px-4 py-3">
            <button
              type="button"
              onClick={goToday}
              className="rounded-full border border-[var(--light-border)] px-3.5 py-1.5 font-semibold transition hover:bg-[var(--light-hover)]"
              style={{ fontSize: 'var(--text-small)' }}
              title="Today (T)"
            >
              Today
            </button>
            <div className="flex">
              <button type="button" onMouseEnter={() => warm(-1)} onClick={() => go(-1)} className="grid h-8 w-8 place-items-center rounded-full transition hover:bg-[var(--light-hover)]" aria-label="Previous" title="Previous (←)">
                <ChevronLeft className="h-4.5 w-4.5" />
              </button>
              <button type="button" onMouseEnter={() => warm(1)} onClick={() => go(1)} className="grid h-8 w-8 place-items-center rounded-full transition hover:bg-[var(--light-hover)]" aria-label="Next" title="Next (→)">
                <ChevronRight className="h-4.5 w-4.5" />
              </button>
            </div>
            <div className="flex min-w-0 items-baseline gap-2.5">
              <AnimatePresence mode="wait" initial={false}>
                <motion.h2
                  key={title}
                  initial={{ opacity: 0, y: direction * 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: direction * -8 }}
                  transition={{ duration: 0.2, ease: EASE }}
                  className="truncate font-semibold tracking-tight"
                  style={{ fontFamily: 'var(--font-heading)', fontSize: '1.35rem' }}
                >
                  {title}
                </motion.h2>
              </AnimatePresence>
              {context && (
                <span className="hidden whitespace-nowrap rounded-full bg-[color-mix(in_srgb,var(--agora-blue)_9%,white)] px-2.5 py-0.5 font-medium text-[var(--agora-blue)] sm:inline" style={{ fontSize: 'var(--text-tiny)' }}>
                  {context}
                </span>
              )}
            </div>
            <div className="ml-auto inline-flex rounded-full bg-[var(--light-card)] p-1">
              {VIEWS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setView(v.id)}
                  title={`${v.label} (${v.key})`}
                  className={cn('relative rounded-full px-3.5 py-1 font-semibold transition-colors', view === v.id ? 'text-[var(--light-text-primary)]' : 'text-[var(--light-text-muted)] hover:text-[var(--light-text-primary)]')}
                  style={{ fontSize: 'var(--text-small)' }}
                >
                  {view === v.id && <motion.span layoutId="calendar-view" className="absolute inset-0 rounded-full bg-white shadow-[0_1px_3px_rgba(2,23,61,0.15)]" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
                  <span className="relative">{v.label}</span>
                </button>
              ))}
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={(e) => openCreate(isTodayInView ? today() : anchor, rectOf(e.currentTarget))}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--agora-blue)] px-3 py-1.5 font-semibold text-white lg:hidden"
                style={{ fontSize: 'var(--text-small)' }}
              >
                <Plus className="h-4 w-4" /> New
              </button>
            )}
          </div>

          <div className={cn('relative', view === 'month' ? 'flex-1' : 'min-h-[620px] flex-1')}>
            <div className={cn(view === 'month' ? 'h-full' : 'absolute inset-0')}>
            {view === 'month' && (
              <MonthView
                {...common}
                anchor={anchor}
                direction={direction}
                schoolWeek={schoolWeek}
                onMore={(day, at) => setPop({ kind: 'day', day, at })}
              />
            )}
            {view === 'week' && <WeekView {...common} anchor={anchor} direction={direction} />}
            {view === 'schedule' && (
              <ScheduleView
                {...common}
                anchor={anchor}
                schoolWeek={schoolWeek}
                onNew={() => {
                  const el = document.getElementById('calendar-create');
                  if (el) openCreate(anchor, rectOf(el));
                }}
              />
            )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--light-border)] px-4 py-2 text-[var(--light-text-muted)]" style={{ fontSize: '0.68rem' }}>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-4 rounded-sm border border-[var(--light-border)]" style={{ backgroundImage: 'repeating-linear-gradient(135deg, rgba(2,23,61,0.09) 0 3px, transparent 3px 6px)' }} />
              No school: holidays, breaks and between terms
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="rounded px-1 font-semibold">W3</span> Week of the term
            </span>
            <span className="ml-auto hidden sm:inline">
              <kbd className="font-sans font-semibold">T</kbd> today · <kbd className="font-sans font-semibold">← →</kbd> move · <kbd className="font-sans font-semibold">M W S</kbd> views{canEdit ? ' · ' : ''}
              {canEdit && <><kbd className="font-sans font-semibold">N</kbd> new event</>}
            </span>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------ popovers */}
      <AnimatePresence>
        {pop?.kind === 'item' && (
          <Popover key={`i-${pop.item.id}`} at={pop.at} width={340} onClose={() => setPop(null)}>
            <ItemCard
              item={pop.item}
              canEdit={pop.item.source.type === 'event' ? canEdit : canEditTerms}
              onClose={() => setPop(null)}
              onEdit={() => startEdit(pop.item, pop.at)}
              onDelete={() => remove(pop.item)}
              onEditTerm={(term, session) => {
                setPop(null);
                setEditTerm({ term, session });
              }}
            />
          </Popover>
        )}
        {(pop?.kind === 'create' || pop?.kind === 'edit') && (
          <Popover key={pop.kind === 'edit' ? `e-${pop.item.id}` : `c-${pop.draft.startDay}-${pop.draft.startTime}`} at={pop.at} width={400} onClose={() => setPop(null)}>
            <EventEditor initial={pop.draft} mode={pop.kind} rooms={rooms.map((r) => r.name)} onSave={saveDraft} onCancel={() => setPop(null)} />
          </Popover>
        )}
        {pop?.kind === 'day' && (
          <Popover key={`d-${pop.day}`} at={pop.at} width={280} onClose={() => setPop(null)}>
            <DayList day={pop.day} items={itemsOn(items, pop.day)} onClose={() => setPop(null)} onOpen={(item, el) => setPop({ kind: 'item', item, at: rectOf(el) })} />
          </Popover>
        )}
      </AnimatePresence>

      {editTerm && (
        <EditTermDatesModal
          isOpen
          onClose={() => setEditTerm(null)}
          term={editTerm.term}
          session={editTerm.session}
          schoolId={schoolId}
          termLabel={currentType === 'TERTIARY' ? 'Semester' : 'Term'}
          initialFocus="dates"
        />
      )}
    </div>
  );
}
