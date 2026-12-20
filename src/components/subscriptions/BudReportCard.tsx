'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useGetBudReportAdminQuery } from '@/lib/store/api/termBillingApi';

const naira = (n: number) => `₦${Math.round(n).toLocaleString()}`;
const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-NG', { month: 'short', year: '2-digit', timeZone: 'UTC' });

/** Super admin: what Bud earns against what its AI costs, last six months (pricing phase 6b). */
export function BudReportCard() {
  const { data, isLoading } = useGetBudReportAdminQuery();
  const r = data?.data;
  return (
    <Card className="border border-light-border dark:border-dark-border">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-bold">Bud AI: revenue and cost</CardTitle>
        <p className="text-sm text-light-text-secondary">
          Students&apos; own plans and boosts, plus Bud lines paid in school fees, against approximate AI cost (at ₦{r?.ngnPerUsd.toLocaleString() ?? '—'} to the dollar).
        </p>
      </CardHeader>
      <CardContent>
        {isLoading || !r ? (
          <LoadingSpinner />
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3">
              <Figure label="Revenue, 6 months" value={naira(r.total.revenue)} />
              <Figure label="AI cost" value={naira(r.total.cost)} />
              <Figure label="Margin" value={r.total.margin == null ? '—' : `${r.total.margin}%`} />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-light-text-secondary">
                    <th className="py-1.5 font-medium">Month</th>
                    <th className="py-1.5 text-right font-medium">Student plans</th>
                    <th className="py-1.5 text-right font-medium">Boosts</th>
                    <th className="py-1.5 text-right font-medium">In fees</th>
                    <th className="py-1.5 text-right font-medium">AI cost</th>
                    <th className="py-1.5 text-right font-medium">Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border dark:divide-dark-border">
                  {[...r.months].reverse().map((m) => (
                    <tr key={m.month}>
                      <td className="py-1.5">{monthName(m.month)}</td>
                      <td className="py-1.5 text-right tabular-nums">{naira(m.students)}</td>
                      <td className="py-1.5 text-right tabular-nums">{naira(m.boosts)}</td>
                      <td className="py-1.5 text-right tabular-nums">{naira(m.fees)}</td>
                      <td className="py-1.5 text-right tabular-nums">{naira(m.cost)}</td>
                      <td className="py-1.5 text-right tabular-nums">{m.margin == null ? '—' : `${m.margin}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {r.schools.length > 0 && (
              <div>
                <p className="mb-1.5 text-sm font-semibold">By school</p>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-light-text-secondary">
                      <th className="py-1.5 font-medium">School</th>
                      <th className="py-1.5 text-right font-medium">In fees</th>
                      <th className="py-1.5 text-right font-medium">Bud replies</th>
                      <th className="py-1.5 text-right font-medium">AI cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-border dark:divide-dark-border">
                    {r.schools.map((s) => (
                      <tr key={s.schoolId}>
                        <td className="py-1.5">{s.name}</td>
                        <td className="py-1.5 text-right tabular-nums">{naira(s.feeRevenue)}</td>
                        <td className="py-1.5 text-right tabular-nums">{s.replies.toLocaleString()}</td>
                        <td className="py-1.5 text-right tabular-nums">{naira(s.cost)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-light-bg px-3 py-2 dark:bg-dark-bg">
      <p className="text-xs text-light-text-secondary">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}
