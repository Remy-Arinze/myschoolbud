/**
 * weekOps.ts
 *
 * The time rules behind "Edit the whole week", kept apart from the screen so they can be
 * tested on their own. A week is a list of periods; periods that share a row ("slot")
 * share its times. Every change returns either the new week or a plain reason it can't
 * be done, and never half-applies.
 *
 * The rule people rely on: change a time, add or remove a row, and everything after it
 * moves along, so nobody retimes the rest of the day by hand.
 */

import type { DayOfWeek } from '@/lib/store/api/schoolAdminApi';

export type ActionType = 'BREAK' | 'LUNCH' | 'ASSEMBLY';
export type PeriodType = 'LESSON' | ActionType;
export type SchoolKind = 'PRIMARY' | 'SECONDARY' | 'TERTIARY' | null;

export interface EditablePeriod {
  id?: string;
  slotId: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  subjectId?: string;
  courseId?: string;
  teacherId?: string;
  type: PeriodType;
}

export interface SlotRow {
  slotId: string;
  startTime: string;
  endTime: string;
  type: PeriodType;
}

export type OpResult = { periods: EditablePeriod[]; error?: undefined } | { periods?: undefined; error: string };

const LAST_MINUTE = 23 * 60 + 59;
const PAST_MIDNIGHT = 'Later periods would run past 23:59. Shorten an earlier period first.';

let slotSeq = 0;
export function nextSlotId() {
  slotSeq += 1;
  return `slot-${slotSeq}`;
}

export function toMinutes(t: string) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function fromMinutes(total: number) {
  const clamped = Math.max(0, Math.min(LAST_MINUTE, total));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function addMinutes(time: string, delta: number): string | null {
  const next = toMinutes(time) + delta;
  if (next < 0 || next > LAST_MINUTE) return null;
  return fromMinutes(next);
}

export function durationOf(start: string, end: string) {
  return toMinutes(end) - toMinutes(start);
}

export function formatRange(start: string, end: string) {
  return `${start}–${end}`;
}

export function slotKind(type?: string): PeriodType {
  return type === 'BREAK' || type === 'LUNCH' || type === 'ASSEMBLY' ? type : 'LESSON';
}

export function typeLabel(type: PeriodType) {
  if (type === 'BREAK') return 'Break';
  if (type === 'LUNCH') return 'Lunch';
  if (type === 'ASSEMBLY') return 'Assembly';
  return 'Lesson';
}

export function defaultDuration(type: PeriodType, schoolType: SchoolKind) {
  if (schoolType === 'PRIMARY') {
    if (type === 'ASSEMBLY') return 15;
    if (type === 'BREAK') return 40;
    if (type === 'LUNCH') return 30;
    return 40;
  }
  if (schoolType === 'TERTIARY') {
    if (type === 'ASSEMBLY') return 15;
    if (type === 'BREAK') return 30;
    if (type === 'LUNCH') return 60;
    return 60;
  }
  if (type === 'ASSEMBLY') return 15;
  if (type === 'BREAK') return 30;
  if (type === 'LUNCH') return 45;
  return 45;
}

export function suggestInsertTimes(
  type: PeriodType,
  afterSlotId: string | null,
  rows: SlotRow[],
  schoolType: SchoolKind,
): { start: string; end: string } {
  const duration = defaultDuration(type, schoolType);
  const fallbackStart = schoolType === 'PRIMARY' ? '07:30' : '08:00';

  if (afterSlotId === null) {
    const first = rows[0];
    if (!first) return { start: fallbackStart, end: addMinutes(fallbackStart, duration) ?? '08:00' };
    const start = addMinutes(first.startTime, -duration);
    if (start) return { start, end: first.startTime };
    return { start: fallbackStart, end: addMinutes(fallbackStart, duration) ?? first.startTime };
  }

  const index = rows.findIndex((row) => row.slotId === afterSlotId);
  const current = index >= 0 ? rows[index] : rows[rows.length - 1];
  if (!current) return { start: fallbackStart, end: addMinutes(fallbackStart, duration) ?? '08:00' };
  const end = addMinutes(current.endTime, duration);
  if (end) return { start: current.endTime, end };
  return { start: current.endTime, end: '23:59' };
}

export type HydratePeriod = {
  id?: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  type?: string;
  subjectId?: string | null;
  courseId?: string | null;
  teacherId?: string | null;
};

/** Saved periods → rows: periods with the same times and kind share a row. */
export function hydratePeriods(timetable: HydratePeriod[]): EditablePeriod[] {
  const groups = new Map<string, HydratePeriod[]>();
  for (const period of timetable) {
    const key = `${period.startTime}|${period.endTime}|${slotKind(period.type)}`;
    const list = groups.get(key) ?? [];
    list.push(period);
    groups.set(key, list);
  }
  const result: EditablePeriod[] = [];
  for (const [, group] of groups) {
    const slotId = nextSlotId();
    for (const period of group) {
      result.push({
        id: period.id,
        slotId,
        dayOfWeek: period.dayOfWeek,
        startTime: period.startTime,
        endTime: period.endTime,
        subjectId: period.subjectId || undefined,
        courseId: period.courseId || undefined,
        teacherId: period.teacherId || undefined,
        type: slotKind(period.type),
      });
    }
  }
  return result;
}

export function buildRows(periods: EditablePeriod[]): SlotRow[] {
  const seen = new Map<string, SlotRow>();
  for (const period of periods) {
    if (!seen.has(period.slotId)) {
      seen.set(period.slotId, {
        slotId: period.slotId,
        startTime: period.startTime,
        endTime: period.endTime,
        type: period.type,
      });
    }
  }
  return Array.from(seen.values()).sort((a, b) => {
    const start = a.startTime.localeCompare(b.startTime);
    if (start !== 0) return start;
    return a.endTime.localeCompare(b.endTime);
  });
}

export function shiftSlots(periods: EditablePeriod[], slotIds: Set<string>, delta: number): EditablePeriod[] | null {
  if (delta === 0 || slotIds.size === 0) return periods;
  const next: EditablePeriod[] = [];
  for (const period of periods) {
    if (!slotIds.has(period.slotId)) {
      next.push(period);
      continue;
    }
    const start = addMinutes(period.startTime, delta);
    const end = addMinutes(period.endTime, delta);
    if (!start || !end) return null;
    next.push({ ...period, startTime: start, endTime: end });
  }
  return next;
}

/**
 * What stops the week being saved. Two rows only clash if they overlap on a day they
 * both have periods, so a school whose Friday runs to different times is not flagged.
 */
export function collectErrors(rows: SlotRow[], periods: EditablePeriod[] = []): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  const push = (msg: string) => {
    if (seen.has(msg)) return;
    seen.add(msg);
    errors.push(msg);
  };

  for (const row of rows) {
    const label = formatRange(row.startTime, row.endTime);
    if (row.startTime >= row.endTime) {
      push(`${label}: start must be before end`);
      continue;
    }
    const mins = durationOf(row.startTime, row.endTime);
    if (row.type === 'LESSON' && mins < 20) push(`${label}: lesson periods must be at least 20 minutes`);
    else if (row.type !== 'LESSON' && mins < 5) push(`${label}: ${typeLabel(row.type).toLowerCase()} must be at least 5 minutes`);
  }

  const daysBySlot = new Map<string, Set<string>>();
  for (const p of periods) {
    if (!daysBySlot.has(p.slotId)) daysBySlot.set(p.slotId, new Set());
    daysBySlot.get(p.slotId)!.add(p.dayOfWeek);
  }
  const shareADay = (a: string, b: string) => {
    const da = daysBySlot.get(a);
    const db = daysBySlot.get(b);
    if (!da || !db) return true; // no day info: assume they meet
    for (const d of da) if (db.has(d)) return true;
    return false;
  };

  const valid = rows.filter((row) => row.startTime < row.endTime);
  for (let i = 0; i < valid.length; i++) {
    for (let j = i + 1; j < valid.length; j++) {
      const a = valid[i];
      const b = valid[j];
      if (!shareADay(a.slotId, b.slotId)) continue;
      const same = a.startTime === b.startTime && a.endTime === b.endTime;
      const overlaps = toMinutes(a.endTime) > toMinutes(b.startTime) && toMinutes(b.endTime) > toMinutes(a.startTime);
      if (same) push(`Duplicate slot at ${formatRange(a.startTime, a.endTime)}`);
      else if (overlaps) push(`${formatRange(a.startTime, a.endTime)} overlaps ${formatRange(b.startTime, b.endTime)}`);
    }
  }
  return errors;
}

/** Move a row's start: it and everything after it move too, keeping their lengths. The row before ends earlier if it must. */
export function moveRowStart(periods: EditablePeriod[], slotId: string, newStart: string): OpResult {
  const rows = buildRows(periods);
  const index = rows.findIndex((r) => r.slotId === slotId);
  if (index === -1) return { periods };
  const row = rows[index];
  if (!newStart || newStart === row.startTime) return { periods };
  const delta = toMinutes(newStart) - toMinutes(row.startTime);
  let next = shiftSlots(periods, new Set(rows.slice(index).map((r) => r.slotId)), delta);
  if (!next) return { error: PAST_MIDNIGHT };
  const previous = index > 0 ? rows[index - 1] : null;
  if (previous && toMinutes(newStart) < toMinutes(previous.endTime)) {
    if (toMinutes(newStart) - toMinutes(previous.startTime) < 5) {
      return {
        error: `That would leave ${typeLabel(previous.type).toLowerCase()} at ${formatRange(previous.startTime, previous.endTime)} with no time. Shorten it first.`,
      };
    }
    next = next.map((p) => (p.slotId === previous.slotId ? { ...p, endTime: newStart } : p));
  }
  return { periods: next };
}

/** Move a row's end: making it longer or shorter moves everything after it by the same amount. */
export function moveRowEnd(periods: EditablePeriod[], slotId: string, newEnd: string): OpResult {
  const rows = buildRows(periods);
  const index = rows.findIndex((r) => r.slotId === slotId);
  if (index === -1) return { periods };
  const row = rows[index];
  if (!newEnd || newEnd === row.endTime) return { periods };
  if (toMinutes(newEnd) - toMinutes(row.startTime) < 5) {
    return { error: `${typeLabel(row.type)} at ${row.startTime} has to last at least 5 minutes.` };
  }
  const delta = toMinutes(newEnd) - toMinutes(row.endTime);
  const next = periods.map((p) => (p.slotId === slotId ? { ...p, endTime: newEnd } : p));
  const shifted = shiftSlots(next, new Set(rows.slice(index + 1).map((r) => r.slotId)), delta);
  if (!shifted) return { error: PAST_MIDNIGHT };
  return { periods: shifted };
}

/** Add a break, lunch, assembly or lesson after a row (or before the first, with null). Later rows move to make room. */
export function insertRow(
  periods: EditablePeriod[],
  type: PeriodType,
  afterSlotId: string | null,
  startTime: string,
  endTime: string,
  days: DayOfWeek[],
): OpResult {
  if (!startTime || !endTime || startTime >= endTime) return { error: 'Start time must be before end time.' };
  if (durationOf(startTime, endTime) < 5) return { error: 'That period must be at least 5 minutes.' };
  const rows = buildRows(periods);
  if (rows.some((r) => r.startTime === startTime && r.endTime === endTime && r.type === type)) {
    return { error: `${typeLabel(type)} at ${formatRange(startTime, endTime)} is already on the timetable.` };
  }

  let laterIds = new Set<string>();
  let shiftBy = 0;
  if (afterSlotId === null) {
    const first = rows[0];
    if (first && toMinutes(first.startTime) < toMinutes(endTime)) {
      laterIds = new Set(rows.map((r) => r.slotId));
      shiftBy = toMinutes(endTime) - toMinutes(first.startTime);
    }
  } else {
    const index = rows.findIndex((r) => r.slotId === afterSlotId);
    const current = rows[index];
    // Starting inside the row it follows would overlap it
    if (current && toMinutes(startTime) < toMinutes(current.endTime)) {
      return { error: `It has to start at ${current.endTime} or later, after the ${typeLabel(current.type).toLowerCase()} before it.` };
    }
    const later = rows.slice(Math.max(index, 0) + 1);
    const nextRow = later[0];
    if (nextRow && toMinutes(nextRow.startTime) < toMinutes(endTime)) {
      laterIds = new Set(later.map((r) => r.slotId));
      shiftBy = toMinutes(endTime) - toMinutes(nextRow.startTime);
    }
  }

  let next = periods;
  if (laterIds.size > 0 && shiftBy !== 0) {
    const shifted = shiftSlots(next, laterIds, shiftBy);
    if (!shifted) return { error: 'Later periods would run past 23:59. Shorten an earlier period or use a shorter one.' };
    next = shifted;
  }
  const slotId = nextSlotId();
  return { periods: [...next, ...days.map((dayOfWeek) => ({ slotId, dayOfWeek, startTime, endTime, type }))] };
}

/** Take a row out of every day; everything after it moves up by its length. */
export function removeRow(periods: EditablePeriod[], slotId: string): OpResult {
  const rows = buildRows(periods);
  const index = rows.findIndex((r) => r.slotId === slotId);
  if (index === -1) return { periods };
  const row = rows[index];
  const remaining = periods.filter((p) => p.slotId !== slotId);
  const mins = durationOf(row.startTime, row.endTime);
  const laterIds = new Set(rows.slice(index + 1).map((r) => r.slotId));
  if (mins > 0 && laterIds.size > 0) return { periods: shiftSlots(remaining, laterIds, -mins) ?? remaining };
  return { periods: remaining };
}

/** A lesson added after the last row, on every day. */
export function addLessonAtEnd(periods: EditablePeriod[], schoolType: SchoolKind, days: DayOfWeek[]): OpResult {
  const rows = buildRows(periods);
  const last = rows[rows.length - 1];
  const start = last?.endTime ?? (schoolType === 'PRIMARY' ? '07:45' : '08:00');
  const end = addMinutes(start, defaultDuration('LESSON', schoolType));
  if (!end) return { error: 'A new period would run past 23:59. Shorten an earlier period first.' };
  const slotId = nextSlotId();
  return { periods: [...periods, ...days.map((dayOfWeek) => ({ slotId, dayOfWeek, startTime: start, endTime: end, type: 'LESSON' as const }))] };
}
