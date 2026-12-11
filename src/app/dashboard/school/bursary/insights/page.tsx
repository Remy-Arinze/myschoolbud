'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight, Lock, Minus, ShieldCheck, Table2, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PageTransition } from '@/components/ui/PageTransition';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/lib/utils';
import {
  FinanceInsights,
  InsightsAccess,
  bursaryError,
  useGetFinanceInsightsQuery,
  useGetInsightsAccessQuery,
  useSetInsightsAccessMutation,
} from '@/lib/store/api/bursaryApi';
import { AnimatedMoney, Avatar, BursaryShell, Panel, naira } from '@/components/bursary/kit';
import { ProgressRing } from '@/components/bursary/pockets';
import { Toggle } from '@/components/bursary/StructureBuilder';

// Chart colours: categorical slots 1 and 2 of the validated reference palette (CVD-safe pair).
const COLLECTED = '#257de0';
const BILLED = '#f47230';
// Sequential (one hue, light → dark) for how late money is.
const AGING = ['#cbd5e1', '#fcd9b6', '#f8a86b', '#e8743b', '#b4441b'];
const CHANNEL: Record<string, string> = { BANK_TRANSFER: 'Bank transfer', CASH: 'Cash', POS: 'POS', PAYSTACK: 'Online (card/bank)', REMITA: 'Remita', OTHER: 'Other' };

export default function InsightsPage() {
  const { data: accessRes, isLoading } = useGetInsightsAccessQuery();
  const access = accessRes?.data;
  const [sharing, setSharing] = useState(false);

  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PageTransition>
        <BursaryShell
          title="Insights"
          subtitle="Revenue, collection and growth — private to the owner unless shared."
          actions={
            access?.isOwner && (
              <Button variant="outline" onClick={() => setSharing(true)}>
                <Users className="mr-1.5 h-4 w-4" /> Who can see this
              </Button>
            )
          }
        >
          {isLoading || !access ? <Skeleton /> : access.canView ? <Board /> : <Locked owner={access.owner?.name ?? null} />}
        </BursaryShell>
        {access?.isOwner && <ShareModal open={sharing} onClose={() => setSharing(false)} access={access} />}
      </PageTransition>
    </ProtectedRoute>
  );
}

function Board() {
  const { data, isLoading, isError, error } = useGetFinanceInsightsQuery();
  if (isLoading) return <Skeleton />;
  if (isError || !data?.data) return <p className="text-rose-600">{bursaryError(error, 'Could not load insights')}</p>;
  const d = data.data;
  if (!d.current) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--light-border)] p-10 text-center text-[var(--light-text-muted)]">
        No bills yet. Insights fill in once a fee plan bills its first term.
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <Hero d={d} />
      <div className="grid gap-5 xl:grid-cols-2">
        <TermChart terms={d.terms} />
        <MonthChart months={d.months} />
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <Breakdown title="Collection by class" description={`${d.current.label} · how much of each class's bill is in`} rows={d.classes} />
        <Breakdown title="By fee" description="Which fee plans bring in the money this term" rows={d.fees} />
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Channels channels={d.channels} />
        <Owed owed={d.owed} />
      </div>
      <p className="text-right text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
        Updated {new Date(d.generatedAt).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })}. Only confirmed payments count as collected.
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ hero

function Hero({ d }: { d: FinanceInsights }) {
  const c = d.current!;
  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-blue-900 p-6 text-white shadow-[0_20px_50px_rgba(2,23,61,0.25)] sm:p-8">
      <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-blue-500/20 blur-2xl" />
      <div className="relative flex flex-wrap items-center gap-8">
        <ProgressRing value={c.rate} size={120} stroke={10} light>
          <span className="tabular-money text-2xl font-semibold">{Math.round(c.rate * 100)}%</span>
          <span className="text-[10px] uppercase tracking-wide opacity-70">collected</span>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <p className="uppercase tracking-wide opacity-70" style={{ fontSize: 'var(--text-tiny)' }}>
            {c.label}
          </p>
          <p className="tabular-money mt-1 text-4xl font-semibold sm:text-5xl" style={{ fontFamily: 'var(--font-heading)' }}>
            <AnimatedMoney value={c.collected} />
          </p>
          <p className="mt-1 opacity-80" style={{ fontSize: 'var(--text-small)' }}>
            collected of {naira(c.billed)} billed · {naira(c.outstanding)} still to come
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {c.vsPrevious && <DeltaChip label={`vs ${c.vsPrevious.label}`} value={c.vsPrevious.collected} />}
            {c.vsLastYear && <DeltaChip label={`vs ${c.vsLastYear.label}`} value={c.vsLastYear.collected} />}
            {!c.vsPrevious && !c.vsLastYear && (
              <span className="rounded-full bg-white/10 px-3 py-1 opacity-80" style={{ fontSize: 'var(--text-tiny)' }}>
                Growth shows here from your second term
              </span>
            )}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-1 sm:gap-2">
          <HeroStat label="Students billed" value={c.students.toLocaleString()} delta={c.vsPrevious?.students ?? null} />
          <HeroStat label="Average bill" value={naira(c.perStudent, { compact: true })} />
          <HeroStat label="Billed" value={naira(c.billed, { compact: true })} delta={c.vsPrevious?.billed ?? null} />
        </div>
      </div>
    </div>
  );
}

function DeltaChip({ label, value }: { label: string; value: number | null }) {
  if (value === null) return null;
  const up = value > 0.005;
  const down = value < -0.005;
  const Icon = up ? ArrowUpRight : down ? ArrowDownRight : Minus;
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium', up ? 'bg-emerald-400/20 text-emerald-200' : down ? 'bg-rose-400/20 text-rose-200' : 'bg-white/10')}
      style={{ fontSize: 'var(--text-tiny)' }}
    >
      <Icon className="h-3.5 w-3.5" />
      {up ? '+' : ''}
      {Math.round(value * 100)}% collected {label}
    </span>
  );
}

function HeroStat({ label, value, delta }: { label: string; value: string; delta?: number | null }) {
  return (
    <div className="rounded-2xl bg-white/10 px-4 py-2.5 backdrop-blur">
      <p className="opacity-70" style={{ fontSize: 'var(--text-tiny)' }}>
        {label}
      </p>
      <p className="tabular-money font-semibold">
        {value}
        {delta !== undefined && delta !== null && Math.abs(delta) > 0.005 && (
          <span className={cn('ml-1.5 text-xs font-medium', delta > 0 ? 'text-emerald-300' : 'text-rose-300')}>
            {delta > 0 ? '▲' : '▼'} {Math.abs(Math.round(delta * 100))}%
          </span>
        )}
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ charts

const axisTick = { fontSize: 11, fill: 'var(--light-text-muted)' };

function TermChart({ terms }: { terms: FinanceInsights['terms'] }) {
  const [table, setTable] = useState(false);
  return (
    <Panel
      title="Term by term"
      description="Billed and collected for each term"
      action={
        <button type="button" onClick={() => setTable((t) => !t)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[var(--light-text-muted)] hover:bg-slate-100" style={{ fontSize: 'var(--text-tiny)' }}>
          <Table2 className="h-3.5 w-3.5" /> {table ? 'Chart' : 'Table'}
        </button>
      }
    >
      <div className="mb-3 flex gap-4" style={{ fontSize: 'var(--text-tiny)' }}>
        <LegendDot color={BILLED} label="Billed" />
        <LegendDot color={COLLECTED} label="Collected" />
      </div>
      {table ? (
        <table className="w-full" style={{ fontSize: 'var(--text-small)' }}>
          <thead className="text-left text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            <tr>
              <th className="py-1.5 font-medium">Term</th>
              <th className="py-1.5 text-right font-medium">Billed</th>
              <th className="py-1.5 text-right font-medium">Collected</th>
              <th className="py-1.5 text-right font-medium">Rate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--light-border)]">
            {terms.map((t) => (
              <tr key={t.id} className={cn(t.isCurrent && 'font-semibold')}>
                <td className="py-2">{t.label}</td>
                <td className="tabular-money py-2 text-right">{naira(t.billed)}</td>
                <td className="tabular-money py-2 text-right">{naira(t.collected)}</td>
                <td className="tabular-money py-2 text-right">{Math.round(t.rate * 100)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={terms} barGap={2} barCategoryGap="28%" margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#eef2f7" />
              <XAxis dataKey="short" tick={axisTick} axisLine={false} tickLine={false} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} width={52} tickFormatter={(v: number) => naira(v, { compact: true })} />
              <Tooltip cursor={{ fill: 'rgba(148,163,184,0.12)' }} content={<MoneyTip names={{ billed: 'Billed', collected: 'Collected' }} labelKey="label" />} />
              <Bar dataKey="billed" fill={BILLED} radius={[4, 4, 0, 0]} maxBarSize={28} />
              <Bar dataKey="collected" fill={COLLECTED} radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Panel>
  );
}

function MonthChart({ months }: { months: FinanceInsights['months'] }) {
  const total = months.reduce((a, m) => a + m.amount, 0);
  return (
    <Panel title="Money in, by month" description={`${naira(total, { compact: true })} confirmed in the last 12 months`}>
      <div className="h-[17.5rem]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={months} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#eef2f7" />
            <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval={0} />
            <YAxis tick={axisTick} axisLine={false} tickLine={false} width={52} tickFormatter={(v: number) => naira(v, { compact: true })} />
            <Tooltip cursor={{ fill: 'rgba(148,163,184,0.12)' }} content={<MoneyTip names={{ amount: 'Received' }} labelKey="label" />} />
            <Bar dataKey="amount" fill={COLLECTED} radius={[4, 4, 0, 0]} maxBarSize={26} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}

type TipProps = { active?: boolean; payload?: Array<{ dataKey: string; value: number; color: string; payload: Record<string, unknown> }>; names: Record<string, string>; labelKey: string };
function MoneyTip({ active, payload, names, labelKey }: TipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-[var(--light-border)] bg-white px-3 py-2 shadow-lg" style={{ fontSize: 'var(--text-tiny)' }}>
      <p className="mb-1 font-semibold">{String(payload[0].payload[labelKey])}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-sm" style={{ background: p.color }} />
          <span className="text-[var(--light-text-muted)]">{names[p.dataKey] ?? p.dataKey}</span>
          <span className="tabular-money ml-auto pl-3 font-semibold">{naira(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[var(--light-text-secondary)]">
      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
      {label}
    </span>
  );
}

// ------------------------------------------------------------------ breakdowns

function Breakdown({ title, description, rows }: { title: string; description: string; rows: Array<{ name: string; billed: number; collected: number; rate: number }> }) {
  return (
    <Panel title={title} description={description}>
      {rows.length === 0 ? (
        <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
          Nothing billed this term yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((r, i) => (
            <li key={r.name} title={`${naira(r.collected)} of ${naira(r.billed)}`}>
              <div className="mb-1 flex items-baseline justify-between gap-3" style={{ fontSize: 'var(--text-small)' }}>
                <span className="truncate font-medium">{r.name}</span>
                <span className="tabular-money shrink-0 text-[var(--light-text-muted)]">
                  {naira(r.collected, { compact: true })} / {naira(r.billed, { compact: true })} · <span className="font-semibold text-[var(--light-text-primary)]">{Math.round(r.rate * 100)}%</span>
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: COLLECTED }}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, r.rate * 100)}%` }}
                  transition={{ delay: 0.03 * i, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function Channels({ channels }: { channels: FinanceInsights['channels'] }) {
  const total = channels.reduce((a, c) => a + c.amount, 0);
  return (
    <Panel title="How families pay" description="This term, by payment method">
      {total === 0 ? (
        <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
          No payments this term yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {channels.map((c) => {
            const share = c.amount / total;
            return (
              <li key={c.channel}>
                <div className="mb-1 flex justify-between" style={{ fontSize: 'var(--text-small)' }}>
                  <span className="font-medium">{CHANNEL[c.channel] ?? c.channel}</span>
                  <span className="tabular-money text-[var(--light-text-muted)]">
                    {naira(c.amount, { compact: true })} · <span className="font-semibold text-[var(--light-text-primary)]">{Math.round(share * 100)}%</span>
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <motion.div className="h-full rounded-full" style={{ background: COLLECTED }} initial={{ width: 0 }} animate={{ width: `${share * 100}%` }} transition={{ duration: 0.6 }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function Owed({ owed }: { owed: FinanceInsights['owed'] }) {
  const total = owed.aging.reduce((a, b) => a + b.amount, 0);
  return (
    <Panel title="Who owes" description={`${naira(owed.total)} owed by ${owed.students.toLocaleString()} student${owed.students === 1 ? '' : 's'}, across all terms`}>
      {total > 0 && (
        <>
          <div className="flex h-3 gap-[2px] overflow-hidden rounded-full">
            {owed.aging.map((a, i) =>
              a.amount > 0 ? (
                <motion.div
                  key={a.key}
                  title={`${a.label}: ${naira(a.amount)}`}
                  style={{ background: AGING[i] }}
                  initial={{ flexGrow: 0 }}
                  animate={{ flexGrow: a.amount }}
                  transition={{ duration: 0.6 }}
                  className="h-full min-w-[4px]"
                />
              ) : null,
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1" style={{ fontSize: 'var(--text-tiny)' }}>
            {owed.aging.map((a, i) => (
              <span key={a.key} className="inline-flex items-center gap-1.5 text-[var(--light-text-secondary)]">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: AGING[i] }} />
                {a.label} <span className="tabular-money font-semibold text-[var(--light-text-primary)]">{naira(a.amount, { compact: true })}</span>
              </span>
            ))}
          </div>
        </>
      )}
      {owed.top.length > 0 && (
        <ul className="mt-4 divide-y divide-[var(--light-border)]">
          {owed.top.map((s) => (
            <li key={s.studentId} className="flex items-center gap-3 py-2">
              <Avatar name={s.name} image={s.profileImage} size={32} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium" style={{ fontSize: 'var(--text-small)' }}>
                  {s.name}
                </p>
                <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                  {s.className}
                  {s.daysLate > 0 ? ` · oldest ${s.daysLate} days late` : ' · not due yet'}
                </p>
              </div>
              <span className="tabular-money font-semibold" style={{ fontSize: 'var(--text-small)' }}>
                {naira(s.balance)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {total === 0 && (
        <p className="flex items-center gap-2 text-emerald-700" style={{ fontSize: 'var(--text-small)' }}>
          <ShieldCheck className="h-4 w-4" /> Nobody owes anything. Lovely.
        </p>
      )}
    </Panel>
  );
}

// ------------------------------------------------------------------ access

function Locked({ owner }: { owner: string | null }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-md rounded-3xl border border-[var(--light-border)] bg-white p-10 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-500">
        <Lock className="h-6 w-6" />
      </span>
      <p className="mt-4 font-semibold" style={{ fontSize: 'var(--text-section-title)' }}>
        Insights are private
      </p>
      <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
        Revenue and growth are for the school owner{owner ? ` (${owner})` : ''}. Ask them to share access with you.
      </p>
    </motion.div>
  );
}

function ShareModal({ open, onClose, access }: { open: boolean; onClose: () => void; access: InsightsAccess }) {
  const [setAccess] = useSetInsightsAccessMutation();
  const [pending, setPending] = useState<string | null>(null);
  const people = useMemo(() => access.people ?? [], [access.people]);
  const toggle = async (adminId: string, allow: boolean, name: string) => {
    setPending(adminId);
    try {
      await setAccess({ adminId, allow }).unwrap();
      toast.success(allow ? `${name} can now see insights` : `${name} can no longer see insights`);
    } catch (e) {
      toast.error(bursaryError(e));
    } finally {
      setPending(null);
    }
  };
  return (
    <Modal isOpen={open} onClose={onClose} title="Who can see insights" size="md">
      <p className="mb-4 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
        You always can, as the owner. Nobody else can — not even the principal — unless you switch them on here.
      </p>
      <ul className="max-h-[55vh] divide-y divide-[var(--light-border)] overflow-y-auto">
        {people.map((p) => (
          <li key={p.adminId} className="flex items-center gap-3 py-2.5">
            <Avatar name={p.name} image={p.profileImage} size={36} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium" style={{ fontSize: 'var(--text-small)' }}>
                {p.name}
              </p>
              <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                {p.title}
              </p>
            </div>
            <Toggle on={p.canView} disabled={pending === p.adminId} onChange={(v) => toggle(p.adminId, v, p.name)} />
          </li>
        ))}
        {people.length === 0 && (
          <li className="py-6 text-center text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
            No other staff yet.
          </li>
        )}
      </ul>
    </Modal>
  );
}

function Skeleton() {
  return (
    <div className="space-y-5">
      <div className="h-48 animate-pulse rounded-3xl bg-[var(--light-surface)]" />
      <div className="grid gap-5 xl:grid-cols-2">
        <div className="h-80 animate-pulse rounded-2xl bg-[var(--light-surface)]" />
        <div className="h-80 animate-pulse rounded-2xl bg-[var(--light-surface)]" />
      </div>
    </div>
  );
}
