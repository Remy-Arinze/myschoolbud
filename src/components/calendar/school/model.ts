import type { AcademicSession, CalendarEvent, CalendarEventType, Term } from '@/lib/store/api/schoolAdminApi';
import type { WorkingDay } from '@/lib/calendar/instructionalDays';

// ------------------------------------------------------------------ days as 'YYYY-MM-DD'

export type Day = string;

export function toDay(d: Date): Day {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function fromDay(d: Day): Date {
  const [y, m, dd] = d.split('-').map(Number);
  return new Date(y, m - 1, dd);
}
export function addDays(d: Day, n: number): Day {
  const x = fromDay(d);
  x.setDate(x.getDate() + n);
  return toDay(x);
}
export function diffDays(a: Day, b: Day) {
  return Math.round((fromDay(b).getTime() - fromDay(a).getTime()) / 86_400_000);
}
export const today = () => toDay(new Date());
/** Weeks start on Monday: school weeks do. */
export function mondayOf(d: Day): Day {
  const x = fromDay(d);
  const dow = (x.getDay() + 6) % 7;
  return addDays(d, -dow);
}
export function monthGrid(anchor: Day): Day[][] {
  const a = fromDay(anchor);
  const first = toDay(new Date(a.getFullYear(), a.getMonth(), 1));
  const start = mondayOf(first);
  const lastOfMonth = toDay(new Date(a.getFullYear(), a.getMonth() + 1, 0));
  const weeks: Day[][] = [];
  let cur = start;
  while (weeks.length < 6 && (weeks.length < 4 || cur <= lastOfMonth)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(cur, i)));
    cur = addDays(cur, 7);
  }
  return weeks;
}
export function sameMonth(a: Day, b: Day) {
  return a.slice(0, 7) === b.slice(0, 7);
}
export function fmt(d: Day, opts: Intl.DateTimeFormatOptions) {
  return fromDay(d).toLocaleDateString('en-GB', opts);
}
export function timeLabel(d: Date) {
  return d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(':00', '').replace(' ', '').toLowerCase();
}

// ------------------------------------------------------------------ items

export type Kind = CalendarEventType | 'TERM_START' | 'TERM_END' | 'TERM_BREAK' | 'HALF_TERM' | 'MIDTERM' | 'EXAM_PERIOD';

export type Layer = 'terms' | 'breaks' | 'assessments' | 'events' | 'meetings' | 'academic';

export const LAYERS: { id: Layer; label: string; color: string; hint: string }[] = [
  { id: 'terms', label: 'Terms', color: '#2490FD', hint: 'When each term starts and ends' },
  { id: 'breaks', label: 'Holidays & breaks', color: '#10b981', hint: 'Term holidays, half-term and public holidays' },
  { id: 'assessments', label: 'Tests & exams', color: '#f43f5e', hint: 'Midterm tests and exam weeks' },
  { id: 'events', label: 'Events', color: '#8b5cf6', hint: 'Sports, PTA days, excursions' },
  { id: 'meetings', label: 'Meetings', color: '#0891b2', hint: 'Staff and parent meetings' },
  { id: 'academic', label: 'Academic', color: '#4f46e5', hint: 'Other dates on the academic plan' },
];

export const KIND: Record<Kind, { label: string; color: string; layer: Layer }> = {
  TERM_START: { label: 'Term starts', color: '#2490FD', layer: 'terms' },
  TERM_END: { label: 'Term ends', color: '#2490FD', layer: 'terms' },
  HOLIDAY: { label: 'Holiday', color: '#10b981', layer: 'breaks' },
  TERM_BREAK: { label: 'Term holiday', color: '#10b981', layer: 'breaks' },
  HALF_TERM: { label: 'Half-term break', color: '#14b8a6', layer: 'breaks' },
  MIDTERM: { label: 'Midterm tests', color: '#f59e0b', layer: 'assessments' },
  EXAM_PERIOD: { label: 'Exams', color: '#f43f5e', layer: 'assessments' },
  EXAM: { label: 'Exam', color: '#f43f5e', layer: 'assessments' },
  EVENT: { label: 'Event', color: '#8b5cf6', layer: 'events' },
  MEETING: { label: 'Meeting', color: '#0891b2', layer: 'meetings' },
  ACADEMIC: { label: 'Academic', color: '#4f46e5', layer: 'academic' },
};

/** The kinds someone can create by hand. */
export const CREATABLE: CalendarEventType[] = ['EVENT', 'MEETING', 'HOLIDAY', 'EXAM', 'ACADEMIC'];

export type CalItem = {
  id: string;
  title: string;
  kind: Kind;
  allDay: boolean;
  startDay: Day;
  endDay: Day;
  start?: Date;
  end?: Date;
  location?: string;
  description?: string;
  /** Where it came from: a saved event, or a date on a term. */
  source: { type: 'event'; event: CalendarEvent } | { type: 'term'; term: Term; session: AcademicSession };
};

export const tint = (hex: string, pct = 14) => `color-mix(in srgb, ${hex} ${pct}%, white)`;

/**
 * All-day events are stored as whole UTC days (holidays are 00:00Z → 23:59Z), so their dates are
 * read straight from the stamp; timed events are shown in local time.
 */
export function eventToItem(e: CalendarEvent): CalItem {
  const s = new Date(e.startDate);
  const en = new Date(e.endDate);
  const startDay = e.isAllDay ? e.startDate.slice(0, 10) : toDay(s);
  let endDay = e.isAllDay ? e.endDate.slice(0, 10) : toDay(en);
  if (!e.isAllDay && endDay > startDay && en.getHours() === 0 && en.getMinutes() === 0) endDay = addDays(endDay, -1);
  if (endDay < startDay) endDay = startDay;
  return {
    id: e.id,
    title: e.title,
    kind: e.type,
    allDay: e.isAllDay,
    startDay,
    endDay,
    start: e.isAllDay ? undefined : s,
    end: e.isAllDay ? undefined : en,
    location: e.roomName || e.location,
    description: e.description,
    source: { type: 'event', event: e },
  };
}

const d10 = (s: string) => s.slice(0, 10);

export function termItems(sessions: AcademicSession[]): CalItem[] {
  const out: CalItem[] = [];
  for (const session of sessions) {
    for (const term of session.terms ?? []) {
      const src = { type: 'term' as const, term, session };
      out.push({ id: `ts-${term.id}`, title: `${term.name} starts`, kind: 'TERM_START', allDay: true, startDay: d10(term.startDate), endDay: d10(term.startDate), source: src });
      out.push({ id: `te-${term.id}`, title: `${term.name} ends`, kind: 'TERM_END', allDay: true, startDay: d10(term.endDate), endDay: d10(term.endDate), source: src });
      if (term.halfTermStart && term.halfTermEnd)
        out.push({ id: `ht-${term.id}`, title: 'Half-term break', kind: 'HALF_TERM', allDay: true, startDay: d10(term.halfTermStart), endDay: d10(term.halfTermEnd), source: src });
      if (term.midtermStart && term.midtermEnd)
        out.push({ id: `mt-${term.id}`, title: 'Midterm tests', kind: 'MIDTERM', allDay: true, startDay: d10(term.midtermStart), endDay: d10(term.midtermEnd), source: src });
      if (term.examStart && term.examEnd)
        out.push({ id: `ex-${term.id}`, title: `${term.name} exams`, kind: 'EXAM_PERIOD', allDay: true, startDay: d10(term.examStart), endDay: d10(term.examEnd), source: src });
    }
  }
  return [...out, ...termBreaks(sessions)];
}

/** The holidays between terms, and the long vacation between sessions. Nobody types these in: they follow the term dates. */
function termBreaks(sessions: AcademicSession[]): CalItem[] {
  const out: CalItem[] = [];
  const bySection = new Map<string, { term: Term; session: AcademicSession }[]>();
  for (const session of sessions) {
    const key = session.schoolType ?? '';
    const list = bySection.get(key) ?? [];
    for (const term of session.terms ?? []) list.push({ term, session });
    bySection.set(key, list);
  }
  for (const list of bySection.values()) {
    list.sort((a, b) => (d10(a.term.startDate) < d10(b.term.startDate) ? -1 : 1));
    for (let i = 1; i < list.length; i++) {
      const prev = list[i - 1];
      const next = list[i];
      const from = addDays(d10(prev.term.endDate), 1);
      const to = addDays(d10(next.term.startDate), -1);
      if (to < from) continue;
      const len = diffDays(from, to) + 1;
      const crossesYear = prev.session.id !== next.session.id;
      out.push({
        id: `tb-${next.term.id}`,
        title: crossesYear ? 'Long vacation' : `Holiday before ${next.term.name}`,
        kind: 'TERM_BREAK',
        allDay: true,
        startDay: from,
        endDay: to,
        description: `${len >= 7 ? `${Math.round(len / 7)} week${Math.round(len / 7) === 1 ? '' : 's'}` : `${len} day${len === 1 ? '' : 's'}`}. ${next.term.name}${crossesYear ? ` of ${next.session.name}` : ''} starts ${fmt(next.term.startDate.slice(0, 10) as Day, { weekday: 'long', day: 'numeric', month: 'long' })}.`,
        source: { type: 'term', term: next.term, session: next.session },
      });
    }
  }
  return out;
}

export function itemsOn(items: CalItem[], d: Day) {
  return items.filter((i) => i.startDay <= d && i.endDay >= d).sort(compareItems);
}

export function compareItems(a: CalItem, b: CalItem) {
  const spanA = diffDays(a.startDay, a.endDay);
  const spanB = diffDays(b.startDay, b.endDay);
  if (a.startDay !== b.startDay) return a.startDay < b.startDay ? -1 : 1;
  if (spanA !== spanB) return spanB - spanA;
  if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
  return (a.start?.getTime() ?? 0) - (b.start?.getTime() ?? 0);
}

// ------------------------------------------------------------------ month rows

export type Segment = { item: CalItem; col: number; span: number; lane: number; continuesLeft: boolean; continuesRight: boolean };

/** Packs a week's items into lanes so multi-day bars run unbroken across the row. */
export function layoutWeek(week: Day[], items: CalItem[]): Segment[] {
  const first = week[0];
  const last = week[6];
  const inWeek = items.filter((i) => i.startDay <= last && i.endDay >= first).sort(compareItems);
  const lanes: boolean[][] = [];
  const segs: Segment[] = [];
  for (const item of inWeek) {
    const col = Math.max(0, diffDays(first, item.startDay));
    const endCol = Math.min(6, diffDays(first, item.endDay));
    const span = endCol - col + 1;
    let lane = 0;
    for (;; lane++) {
      lanes[lane] ??= Array(7).fill(false);
      if (!lanes[lane].slice(col, col + span).some(Boolean)) break;
    }
    for (let c = col; c < col + span; c++) lanes[lane][c] = true;
    segs.push({ item, col, span, lane, continuesLeft: item.startDay < first, continuesRight: item.endDay > last });
  }
  return segs;
}

// ------------------------------------------------------------------ school days

export type DayKind = 'school' | 'weekend' | 'holiday' | 'break' | 'outside';

const DOW: WorkingDay[] = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

export function makeDayKind(sessions: AcademicSession[], items: CalItem[], workingDays: WorkingDay[]) {
  const terms = sessions.flatMap((s) => s.terms ?? []).map((t) => ({ t, s: d10(t.startDate), e: d10(t.endDate) }));
  const off = items.filter((i) => i.kind === 'HOLIDAY' || i.kind === 'HALF_TERM' || i.kind === 'TERM_BREAK');
  const working = new Set(workingDays);
  return (d: Day): DayKind => {
    if (!working.has(DOW[fromDay(d).getDay()])) return 'weekend';
    const hol = off.find((i) => i.startDay <= d && i.endDay >= d);
    if (hol) return hol.kind === 'HOLIDAY' ? 'holiday' : 'break';
    if (terms.length && !terms.some((x) => x.s <= d && x.e >= d)) return 'outside';
    return 'school';
  };
}

/** "Week 3" of the term a day falls in, counted from the Monday of the term's first week. */
export function makeSchoolWeek(sessions: AcademicSession[]) {
  const terms = sessions.flatMap((s) => s.terms ?? []).map((t) => ({ t, s: d10(t.startDate), e: d10(t.endDate) }));
  return (d: Day): { term: Term; week: number } | null => {
    const hit = terms.find((x) => x.s <= d && x.e >= d);
    if (!hit) return null;
    return { term: hit.t, week: Math.floor(diffDays(mondayOf(hit.s), mondayOf(d)) / 7) + 1 };
  };
}

export const NON_SCHOOL_BG =
  'repeating-linear-gradient(135deg, rgba(2,23,61,0.035) 0 6px, transparent 6px 12px)';
