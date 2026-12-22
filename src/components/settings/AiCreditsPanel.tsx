'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, Search, X } from 'lucide-react';
import { Segmented } from '@/components/ui/Segmented';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { useGetAiCreditUsageQuery, type AiCreditUsageRow } from '@/lib/store/api/schoolSettingsApi';
import { useGetStaffListQuery } from '@/lib/store/api/schoolAdminApi';
import { NumberField, Note, Panel, RowsPanel, SettingRow, Toggle, inputCls, text } from '@/components/settings/kit';

export type AiLimits = {
  aiCreditLimitPerTeacher: number | null;
  aiCreditLimitPerStudent: number | null;
  aiCreditStudentSharePercent: number | null;
  aiCreditPersonalLimits: Record<string, number | null>;
};

type Who = { name: string; role: AiCreditUsageRow['role'] };

const fmt = (n: number) => Math.max(0, Math.round(n)).toLocaleString();
const ROLE_LABEL: Record<AiCreditUsageRow['role'], string> = { TEACHER: 'Teacher', STUDENT: 'Student', ADMIN: 'Admin' };

function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/**
 * The school's AI credits for the term and who may use how many. The pool is the school's;
 * limits only spread it fairly: a limit per teacher and per student, a cap on what students
 * use together (so a big student body can't empty it before teachers get a turn), and
 * people with their own limit (heads of department, a teacher who needs more, or someone to stop).
 * Principals and admins have no limit unless given their own.
 */
export function AiCreditsPanel({ value, onChange, canEdit }: { value: AiLimits; onChange: (patch: Partial<AiLimits>) => void; canEdit: boolean }) {
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search.trim());
  const { data: overview, isLoading } = useGetAiCreditUsageQuery();
  const { data: searched, isFetching: searching } = useGetAiCreditUsageQuery(debounced ? { search: debounced } : undefined, { skip: !debounced });
  const u = overview?.data;
  // Names for people added in this visit (not in the saved list yet)
  const [added, setAdded] = useState<Record<string, Who>>({});

  if (isLoading || !u) return <div className="h-56 animate-pulse rounded-xl bg-[var(--light-surface)]" />;

  if (!u.pool.unlimited && u.pool.total <= 0) {
    return (
      <Panel title="AI credits" description="Lois and the AI tools for lesson plans, quizzes and schemes of work use credits.">
        <Note>
          Your plan doesn’t include AI credits. Pro schools get credits every term.{' '}
          <Link href="/dashboard/school/subscription" className="font-medium text-[var(--agora-blue)] hover:underline">
            See plans
          </Link>
        </Note>
      </Panel>
    );
  }

  const pool = u.pool.total;
  const left = Math.max(0, pool - u.pool.used);
  const since = new Date(u.periodStart).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const shareCredits = value.aiCreditStudentSharePercent != null && !u.pool.unlimited ? Math.floor((pool * value.aiCreditStudentSharePercent) / 100) : null;
  const forTeachers = shareCredits != null ? pool - shareCredits : pool;
  const evenTeacher = !u.pool.unlimited && u.people.teachers > 0 ? Math.floor(forTeachers / u.people.teachers) : null;
  const evenStudent =
    !u.pool.unlimited && u.people.students > 0 ? Math.floor((shareCredits ?? pool) / u.people.students) : null;

  const studentMode: 'none' | 'limit' | 'off' =
    value.aiCreditLimitPerStudent === 0 ? 'off' : value.aiCreditLimitPerStudent == null ? 'none' : 'limit';

  const known = new Map<string, Who>();
  for (const r of [...u.exceptions, ...u.rows, ...(searched?.data?.rows ?? [])]) known.set(r.userId, { name: r.name, role: r.role });
  for (const [id, w] of Object.entries(added)) if (!known.has(id)) known.set(id, w);
  const usedBy = new Map<string, number>();
  for (const r of [...u.exceptions, ...u.rows]) usedBy.set(r.userId, r.used);

  const roleLimit = (role: Who['role']) =>
    role === 'TEACHER' ? value.aiCreditLimitPerTeacher : role === 'STUDENT' ? value.aiCreditLimitPerStudent : null;
  const limitOf = (id: string, role: Who['role']) =>
    Object.prototype.hasOwnProperty.call(value.aiCreditPersonalLimits, id) ? value.aiCreditPersonalLimits[id] : roleLimit(role);

  const setPersonal = (id: string, limit: number | null) =>
    onChange({ aiCreditPersonalLimits: { ...value.aiCreditPersonalLimits, [id]: limit } });
  const removePersonal = (id: string) => {
    const next = { ...value.aiCreditPersonalLimits };
    delete next[id];
    onChange({ aiCreditPersonalLimits: next });
  };
  const addPerson = (id: string, who: Who) => {
    setAdded((a) => ({ ...a, [id]: who }));
    const base = roleLimit(who.role);
    // With a group limit, the usual reason is that they need more: start at double.
    // Without one, the usual reason is to rein them in: start a little above what they've used.
    const used = usedBy.get(id) ?? 0;
    setPersonal(id, base != null ? base * 2 : Math.max(100, Math.ceil((used * 1.5) / 50) * 50));
  };

  const exceptionIds = Object.keys(value.aiCreditPersonalLimits);
  const rows = debounced ? searched?.data?.rows ?? [] : u.rows;

  return (
    <div className="space-y-5">
      <Panel title="AI credits this term" description={`Used since ${since}, when this term’s credits started.`}>
        <PoolMeter total={pool} unlimited={u.pool.unlimited} used={u.pool.used} byRole={u.usedByRole} left={left} />
      </Panel>

      <RowsPanel title="Limits" description="How much of the school’s credits one person can use in a term. Counts start again each term.">
        <SettingRow
          label="Each teacher"
          hint={
            value.aiCreditLimitPerTeacher == null
              ? 'Teachers share the school’s credits freely.'
              : evenTeacher != null
                ? `An even share for your ${u.people.teachers} teachers is about ${fmt(evenTeacher)}.`
                : undefined
          }
        >
          <span className="flex flex-wrap items-center gap-2">
            <Segmented<'none' | 'limit'>
              value={value.aiCreditLimitPerTeacher == null ? 'none' : 'limit'}
              onChange={(m) => canEdit && onChange({ aiCreditLimitPerTeacher: m === 'none' ? null : evenTeacher ?? 500 })}
              options={[
                { value: 'none', label: 'No limit' },
                { value: 'limit', label: 'Limit' },
              ]}
            />
            {value.aiCreditLimitPerTeacher != null && (
              <NumberField ariaLabel="Credits each teacher" disabled={!canEdit} value={value.aiCreditLimitPerTeacher} min={0} unit="credits" onChange={(v) => onChange({ aiCreditLimitPerTeacher: v ?? 0 })} />
            )}
          </span>
        </SettingRow>

        <SettingRow
          label="Each student"
          hint={
            studentMode === 'off'
              ? 'Students can’t use Lois or the AI study tools.'
              : studentMode === 'none'
                ? 'Students share the school’s credits freely.'
                : evenStudent != null
                  ? `An even share for your ${fmt(u.people.students)} students is about ${fmt(evenStudent)}.`
                  : undefined
          }
        >
          <span className="flex flex-wrap items-center gap-2">
            <Segmented<'none' | 'limit' | 'off'>
              value={studentMode}
              onChange={(m) =>
                canEdit &&
                onChange({
                  aiCreditLimitPerStudent: m === 'none' ? null : m === 'off' ? 0 : Math.max(1, evenStudent ?? 50),
                  ...(m === 'off' ? { aiCreditStudentSharePercent: null } : {}),
                })
              }
              options={[
                { value: 'none', label: 'No limit' },
                { value: 'limit', label: 'Limit' },
                { value: 'off', label: 'Off' },
              ]}
            />
            {studentMode === 'limit' && (
              <NumberField ariaLabel="Credits each student" disabled={!canEdit} value={value.aiCreditLimitPerStudent} min={1} unit="credits" onChange={(v) => onChange({ aiCreditLimitPerStudent: Math.max(1, v ?? 1) })} />
            )}
          </span>
        </SettingRow>

        {studentMode !== 'off' && !u.pool.unlimited && (
          <SettingRow
            label="Keep credits for teachers"
            hint={
              value.aiCreditStudentSharePercent == null
                ? 'Students together can use any amount. Turn on to stop them using it all up.'
                : `Students together can use up to ${fmt(shareCredits ?? 0)} credits this term. The other ${fmt(forTeachers)} are kept for staff.`
            }
          >
            <span className="flex items-center gap-3">
              {value.aiCreditStudentSharePercent != null && (
                <NumberField ariaLabel="Students' share" disabled={!canEdit} value={value.aiCreditStudentSharePercent} min={1} max={100} unit="% for students" onChange={(v) => onChange({ aiCreditStudentSharePercent: Math.min(100, Math.max(1, v ?? 1)) })} />
              )}
              <Toggle on={value.aiCreditStudentSharePercent != null} disabled={!canEdit} onChange={(on) => onChange({ aiCreditStudentSharePercent: on ? 40 : null })} />
            </span>
          </SettingRow>
        )}

        <SettingRow label="Principals and admins" hint="No limit, unless you give someone their own below." />
      </RowsPanel>

      <Panel
        title="People with their own limit"
        description="For someone who needs more than their group, such as a head of department, or someone to stop. This replaces their group’s limit."
        bodyClassName="p-0"
      >
        {canEdit && <PersonPicker exclude={new Set(exceptionIds)} onPick={addPerson} />}
        {exceptionIds.length ? (
          <ul className="divide-y divide-[var(--light-border)] border-t border-[var(--light-border)]">
            {exceptionIds.map((id) => {
              const who = known.get(id) ?? { name: 'Someone who has left', role: 'ADMIN' as const };
              const limit = value.aiCreditPersonalLimits[id];
              return (
                <li key={id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium" style={text.body}>{who.name}</p>
                    <Usage used={usedBy.get(id) ?? 0} limit={limit} role={who.role} />
                  </div>
                  <Segmented<'limit' | 'none' | 'off'>
                    value={limit == null ? 'none' : limit === 0 ? 'off' : 'limit'}
                    onChange={(m) => canEdit && setPersonal(id, m === 'none' ? null : m === 'off' ? 0 : Math.max(1, (roleLimit(who.role) ?? 500) * 2))}
                    options={[
                      { value: 'limit', label: 'Limit' },
                      { value: 'none', label: 'No limit' },
                      { value: 'off', label: 'Off' },
                    ]}
                  />
                  {limit != null && limit > 0 && (
                    <NumberField ariaLabel={`Credits for ${who.name}`} disabled={!canEdit} value={limit} min={1} unit="credits" onChange={(v) => setPersonal(id, Math.max(1, v ?? 1))} />
                  )}
                  {canEdit && (
                    <Button size="sm" variant="ghost" aria-label={`Back to the ${ROLE_LABEL[who.role].toLowerCase()} limit`} title="Use their group’s limit again" onClick={() => removePersonal(id)}>
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="border-t border-[var(--light-border)] px-4 py-5 text-center text-[var(--light-text-muted)]" style={text.small}>
            Nobody yet. Everyone follows their group’s limit.
          </p>
        )}
      </Panel>

      <Panel
        title="Who’s used the most"
        description={`This term, since ${since}.`}
        action={
          <label className="relative block w-48">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--light-text-muted)]" />
            <input className={cn(inputCls, 'py-1.5 pl-8')} placeholder="Find someone" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Find someone" />
          </label>
        }
        bodyClassName="p-0"
      >
        {rows.length ? (
          <ul className="max-h-96 divide-y divide-[var(--light-border)] overflow-y-auto">
            {rows.map((r) => {
              const limit = limitOf(r.userId, r.role);
              const own = exceptionIds.includes(r.userId);
              return (
                <li key={r.userId} className="flex items-center gap-4 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium" style={text.body}>{r.name}</p>
                    <Usage used={r.used} limit={limit} role={r.role} own={own} />
                  </div>
                  {canEdit && !own && (
                    <Button size="sm" variant="ghost" onClick={() => addPerson(r.userId, { name: r.name, role: r.role })}>
                      Own limit
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-4 py-6 text-center text-[var(--light-text-muted)]" style={text.small}>
            {debounced ? (searching ? 'Searching…' : 'Nobody by that name has used AI this term.') : 'Nobody has used AI this term yet.'}
          </p>
        )}
      </Panel>
    </div>
  );
}

function PoolMeter({ total, used, left, unlimited, byRole }: { total: number; used: number; left: number; unlimited: boolean; byRole: { teachers: number; students: number; admins: number } }) {
  const parts = [
    { key: 'teachers', label: 'Teachers', n: byRole.teachers, cls: 'bg-[var(--agora-blue)]' },
    { key: 'students', label: 'Students', n: byRole.students, cls: 'bg-emerald-500' },
    { key: 'admins', label: 'Admins', n: byRole.admins, cls: 'bg-amber-500' },
  ];
  const denom = unlimited ? Math.max(1, parts.reduce((a, p) => a + p.n, 0)) : Math.max(1, total);
  const low = !unlimited && total > 0 && left / total < 0.1;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold tabular-nums" style={{ fontSize: 'var(--text-section-title)' }}>
          {unlimited ? 'Unlimited' : `${fmt(left)} left`}
          {!unlimited && (
            <span className="ml-1.5 font-normal text-[var(--light-text-muted)]" style={text.small}>
              of {fmt(total)}
            </span>
          )}
        </p>
        <span className="text-[var(--light-text-muted)] tabular-nums" style={text.small}>
          {fmt(used)} used
        </span>
      </div>
      <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${fmt(used)} credits used`}>
        {parts.map((p) => (
          <div key={p.key} className={cn('h-full transition-all', p.cls)} style={{ width: `${Math.min(100, (p.n / denom) * 100)}%` }} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[var(--light-text-muted)]" style={text.small}>
        {parts.map((p) => (
          <span key={p.key} className="inline-flex items-center gap-1.5">
            <span className={cn('h-2 w-2 rounded-full', p.cls)} />
            {p.label} {fmt(p.n)}
          </span>
        ))}
      </div>
      {low && (
        <Note tone="amber" className="mt-3">
          Less than a tenth of this term’s credits are left. When they run out, AI stops for everyone until next term.{' '}
          <Link href="/dashboard/school/subscription" className="font-medium underline">
            Top up
          </Link>
        </Note>
      )}
    </div>
  );
}

function Usage({ used, limit, role, own }: { used: number; limit: number | null; role: AiCreditUsageRow['role']; own?: boolean }) {
  const pct = limit && limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
  const atLimit = limit != null && limit > 0 && used >= limit;
  const near = !atLimit && limit != null && limit > 0 && pct >= 80;
  return (
    <div className="mt-1 flex items-center gap-2 text-[var(--light-text-muted)]" style={text.small}>
      <span>{ROLE_LABEL[role]}</span>
      <span aria-hidden>·</span>
      <span className="tabular-nums">
        {fmt(used)}
        {limit === 0 ? ' · AI off' : limit != null ? ` of ${fmt(limit)}` : ''} used
        {own ? ' · own limit' : ''}
      </span>
      {limit != null && limit > 0 && (
        <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-slate-100 sm:block">
          <span className={cn('block h-full', atLimit ? 'bg-rose-500' : near ? 'bg-amber-500' : 'bg-[var(--agora-blue)]')} style={{ width: `${pct}%` }} />
        </span>
      )}
      {atLimit && <span className="rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-700">At limit</span>}
      {near && <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-800">Nearly there</span>}
    </div>
  );
}

/** Search staff by name to give them their own limit. Students are added from the usage list. */
function PersonPicker({ exclude, onPick }: { exclude: Set<string>; onPick: (userId: string, who: Who) => void }) {
  const [q, setQ] = useState('');
  const debounced = useDebounced(q.trim());
  const { data, isFetching } = useGetStaffListQuery({ page: 1, limit: 8, search: debounced }, { skip: debounced.length < 2 });
  const results = useMemo(
    () =>
      (data?.data?.items ?? [])
        .map((s) => ({ id: s.user?.id ?? s.userId ?? '', name: `${s.firstName} ${s.lastName}`.trim(), role: (s.type === 'teacher' ? 'TEACHER' : 'ADMIN') as Who['role'], title: s.role }))
        .filter((s) => s.id && !exclude.has(s.id)),
    [data, exclude],
  );
  return (
    <div className="relative px-4 py-3">
      <label className="relative block">
        <Plus className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--light-text-muted)]" />
        <input className={cn(inputCls, 'pl-8')} placeholder="Add a staff member by name" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Add a staff member" />
      </label>
      {debounced.length >= 2 && (
        <ul className="absolute inset-x-4 top-full z-10 -mt-1 max-h-64 overflow-y-auto rounded-lg border border-[var(--light-border)] bg-white shadow-lg">
          {results.length ? (
            results.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-slate-50"
                  onClick={() => {
                    onPick(r.id, { name: r.name, role: r.role });
                    setQ('');
                  }}
                >
                  <span style={text.body}>{r.name}</span>
                  <span className="text-[var(--light-text-muted)]" style={text.small}>{r.title || ROLE_LABEL[r.role]}</span>
                </button>
              </li>
            ))
          ) : (
            <li className="px-3 py-2 text-[var(--light-text-muted)]" style={text.small}>
              {isFetching ? 'Searching…' : 'No staff by that name.'}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
