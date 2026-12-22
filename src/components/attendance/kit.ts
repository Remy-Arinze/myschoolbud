/** Shared bits for registers. Days are Lagos calendar days as YYYY-MM-DD. */

export const STATUS: Record<string, { label: string; on: string; chip: string }> = {
  PRESENT: {
    label: 'Present',
    on: 'border-green-600 bg-green-600 text-white',
    chip: 'bg-green-50 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  },
  ABSENT: {
    label: 'Absent',
    on: 'border-rose-600 bg-rose-600 text-white',
    chip: 'bg-rose-50 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
  },
  LATE: {
    label: 'Late',
    on: 'border-amber-500 bg-amber-500 text-white',
    chip: 'bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  },
  EXCUSED: {
    label: 'Excused',
    on: 'border-blue-600 bg-blue-600 text-white',
    chip: 'bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  },
  SICK: {
    label: 'Sick',
    on: 'border-violet-600 bg-violet-600 text-white',
    chip: 'bg-violet-50 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300',
  },
  OTHER: {
    label: 'Other',
    on: 'border-slate-600 bg-slate-600 text-white',
    chip: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
  },
};

const LAGOS = 'Africa/Lagos';

export function lagosToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: LAGOS }).format(new Date());
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** "Monday, 22 December" */
export function longDay(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

/** "8:12am", or with the day: "Tue 23 Dec, 11:00pm" */
export function timeOfDay(iso: string, withDay = false): string {
  const d = new Date(iso);
  const t = d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: LAGOS }).replace(' ', '');
  if (!withDay) return t;
  const day = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: LAGOS });
  return `${day}, ${t}`;
}
