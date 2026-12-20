'use client';

import { useMemo, useState } from 'react';
import { Bot, Search } from 'lucide-react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PageTransition, TransitionLink } from '@/components/ui/PageTransition';
import { cn } from '@/lib/utils';
import { Avatar, BursaryShell, EmptyState, Panel, SkeletonRows, formatDate, naira } from '@/components/bursary/kit';
import { useGetBudBundleQuery, useGetBudStudentsQuery } from '@/lib/store/api/bursaryApi';

type Filter = 'all' | 'paid' | 'unpaid';

const PAID_TO: Record<string, string> = {
  SCHOOLBUD: 'Paid online',
  SCHOOL: 'Paid to the school',
  BOTH: 'Paid online and to the school',
};

/** The Bud AI plan in fees: who was billed for it this term, who paid, and whether Bud is on. */
export default function BursaryBudPage() {
  const [periodKey, setPeriodKey] = useState<string | undefined>(undefined);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const { data: settingsRes, isLoading: settingsLoading } = useGetBudBundleQuery();
  const { data, isLoading } = useGetBudStudentsQuery(periodKey);
  const settings = settingsRes?.data;
  const list = data?.data;
  const totals = list?.totals;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (list?.rows ?? []).filter((r) => (filter === 'all' || (filter === 'paid' ? r.paid : !r.paid)) && (!q || r.name.toLowerCase().includes(q)));
  }, [list, filter, query]);

  const feePlans = settings?.feePlans ?? [];

  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PageTransition>
        <BursaryShell
          title="Bud AI"
          subtitle={
            settings?.rate != null
              ? `The Bud AI study plan in your fees: ${naira(settings.rate)} per student a term. Students get Bud once their Bud line is paid.`
              : 'The Bud AI study plan in your fees.'
          }
        >
          <Panel
            title="Fee plans that include Bud"
            description="Switch it on or off when you set up or edit a per-term fee plan."
          >
            {settingsLoading ? (
              <SkeletonRows rows={1} />
            ) : feePlans.length ? (
              <ul className="flex flex-wrap gap-2">
                {feePlans.map((p) => (
                  <li key={p.id}>
                    <TransitionLink
                      href={`/dashboard/school/bursary/plans/${p.id}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--light-border)] px-3 py-1 hover:bg-[var(--light-hover)]"
                      style={{ fontSize: 'var(--text-small)' }}
                    >
                      <Bot className="h-3.5 w-3.5 text-[var(--agora-blue)]" /> {p.name}
                    </TransitionLink>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                {settings?.canBuy === false ? (
                  <>
                    Bud in fees comes with a Core or Pro plan.{' '}
                    <TransitionLink href="/dashboard/school/subscription" className="font-medium text-[var(--agora-blue)] hover:underline">
                      See Plan &amp; billing
                    </TransitionLink>
                  </>
                ) : (
                  <>
                    No fee plan includes Bud yet. Open a per-term fee plan and turn on “Include Bud AI plan for students”.{' '}
                    <TransitionLink href="/dashboard/school/bursary/plans" className="font-medium text-[var(--agora-blue)] hover:underline">
                      Fee plans
                    </TransitionLink>
                  </>
                )}
              </p>
            )}
          </Panel>

          {totals && (
            <div className="grid gap-3 sm:grid-cols-4">
              <Tile label="Paid" value={`${totals.paid} of ${totals.lines}`} hint="students with Bud this term" />
              <Tile label="Billed" value={naira(totals.billedAmount)} />
              <Tile label="Paid online" value={naira(totals.paidOnline)} hint="went straight to Schoolbud" />
              <Tile
                label="Paid to you"
                value={naira(totals.owedBySchool + totals.passedOn)}
                hint={totals.owedBySchool > 0 ? `${naira(totals.owedBySchool)} goes on your next Schoolbud bill` : 'passed on in your Schoolbud bill'}
              />
            </div>
          )}

          <Panel
            title="Students"
            action={
              list && list.periods.length > 1 ? (
                <select
                  value={list.periodKey ?? ''}
                  onChange={(e) => setPeriodKey(e.target.value)}
                  className="rounded-lg border border-[var(--light-border)] bg-white px-2 py-1"
                  style={{ fontSize: 'var(--text-small)' }}
                  aria-label="Term"
                >
                  {list.periods.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </select>
              ) : list?.periods[0] ? (
                <span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                  {list.periods[0].label}
                </span>
              ) : null
            }
            bodyClassName="p-0"
          >
            {isLoading ? (
              <div className="p-4">
                <SkeletonRows rows={6} />
              </div>
            ) : !list?.rows.length ? (
              <EmptyState icon={Bot} title="No Bud lines billed yet" body="Once a fee plan with Bud bills a term, each student’s Bud line shows here." />
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 border-b border-[var(--light-border)] px-4 py-3">
                  {(['all', 'unpaid', 'paid'] as Filter[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFilter(f)}
                      className={cn(
                        'rounded-full px-3 py-1 font-medium transition',
                        filter === f ? 'bg-[var(--agora-blue)] text-white' : 'bg-[var(--light-card)] text-[var(--light-text-secondary)] hover:bg-[var(--light-hover)]',
                      )}
                      style={{ fontSize: 'var(--text-small)' }}
                    >
                      {f === 'all' ? 'All' : f === 'paid' ? 'Paid' : 'Not paid'}
                    </button>
                  ))}
                  <label className="ml-auto flex items-center gap-2 rounded-lg border border-[var(--light-border)] px-2 py-1">
                    <Search className="h-3.5 w-3.5 text-[var(--light-text-muted)]" />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Find a student"
                      className="w-40 bg-transparent outline-none"
                      style={{ fontSize: 'var(--text-small)' }}
                    />
                  </label>
                </div>
                <ul className="divide-y divide-[var(--light-border)]">
                  {rows.map((r) => (
                    <li key={r.studentId} className="flex items-center gap-3 px-4 py-3">
                      <Avatar name={r.name} size={32} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium" style={{ fontSize: 'var(--text-body)' }}>
                          {r.name}
                        </p>
                        <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                          {r.paid
                            ? `${PAID_TO[r.paidTo ?? 'SCHOOL']}${r.paidAt ? ` · ${formatDate(r.paidAt, { day: 'numeric', month: 'short' })}` : ''}`
                            : `${naira(r.amount)} not paid yet`}
                        </p>
                      </div>
                      {r.usagePercent != null && (
                        <span className="hidden text-[var(--light-text-muted)] sm:inline" style={{ fontSize: 'var(--text-small)' }}>
                          {r.usagePercent}% used
                        </span>
                      )}
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 font-medium',
                          r.budOn ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600',
                        )}
                        style={{ fontSize: 'var(--text-tiny)' }}
                      >
                        {r.budOn ? 'Bud on' : 'Bud off'}
                      </span>
                    </li>
                  ))}
                  {!rows.length && (
                    <li className="px-4 py-6 text-center text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                      No students match.
                    </li>
                  )}
                </ul>
              </>
            )}
          </Panel>
        </BursaryShell>
      </PageTransition>
    </ProtectedRoute>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-[var(--light-border)] bg-[var(--light-surface)] px-4 py-3">
      <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
        {label.toUpperCase()}
      </p>
      <p className="tabular-money mt-1 text-xl font-semibold">{value}</p>
      {hint && (
        <p className="mt-0.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          {hint}
        </p>
      )}
    </div>
  );
}
