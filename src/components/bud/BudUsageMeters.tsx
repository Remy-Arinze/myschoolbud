'use client';

/** How much Bud a student has left: today, this week and this plan, as percentages (pricing phase 6b). */
export interface BudUsageSummary {
  plan: string;
  fromSchool: boolean;
  today: { percent: number | null; resetsAt: string | null };
  week: { percent: number | null; resetsAt: string | null };
  term: { percent: number | null; resetsAt: string | null };
  boost: { weeks: number | null; until: string | null } | null;
  limitReached: 'daily' | 'weekly' | 'term' | null;
  onBoost: boolean;
}

const when = (iso: string | null, withDay: boolean) =>
  iso
    ? new Date(iso).toLocaleString('en-NG', withDay ? { weekday: 'short', hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'short' })
    : null;

function Meter({ label, percent, note }: { label: string; percent: number | null; note: string | null }) {
  if (percent == null) return null;
  const full = percent >= 100;
  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-light-text-primary dark:text-dark-text-primary">{label}</span>
        <span className={full ? 'font-semibold text-red-600 dark:text-red-400' : 'text-light-text-secondary dark:text-dark-text-secondary'}>{percent}% used</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-amber-100 dark:bg-white/10">
        <div className={full ? 'h-full rounded-full bg-red-500' : 'h-full rounded-full bg-amber-500'} style={{ width: `${Math.max(2, percent)}%` }} />
      </div>
      {note && <p className="mt-1 text-[11px] text-light-text-secondary dark:text-dark-text-secondary">{note}</p>}
    </div>
  );
}

export function BudUsageMeters({ usage }: { usage: BudUsageSummary | null | undefined }) {
  if (!usage) return null;
  return (
    <div className="rounded-[1.5rem] border border-amber-100/80 bg-white/70 p-4 dark:border-white/10 dark:bg-white/5">
      <div className="flex flex-col gap-4 sm:flex-row">
        <Meter label="Today" percent={usage.today.percent} note={`Resets ${when(usage.today.resetsAt, true) ?? 'at midnight'}`} />
        <Meter label="This week" percent={usage.week.percent} note={`Resets ${when(usage.week.resetsAt, true) ?? 'Monday'}`} />
        <Meter label={usage.fromSchool ? 'This term' : 'This plan'} percent={usage.term.percent} note={usage.term.resetsAt ? `Until ${when(usage.term.resetsAt, false)}` : null} />
      </div>
      {usage.boost && (
        <p className="mt-3 text-xs text-light-text-secondary dark:text-dark-text-secondary">
          Boost: about {usage.boost.weeks ?? '—'} {usage.boost.weeks === 1 ? 'week' : 'weeks'} of extra Bud left{usage.onBoost ? ', in use now' : ', used once you reach a limit'}.
        </p>
      )}
    </div>
  );
}
