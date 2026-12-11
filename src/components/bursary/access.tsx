'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowRight, BellRing, Check, CreditCard, LineChart, Lock, QrCode, Repeat, ShieldCheck, Wallet } from 'lucide-react';
import { TransitionLink } from '@/components/ui/PageTransition';
import { useCurrentAdminPermissions } from '@/hooks/usePermissions';
import { useGetBursaryAccessQuery, type BursaryAccess } from '@/lib/store/api/bursaryApi';
import { cn } from '@/lib/utils';
import { naira } from './kit';

const UPGRADE_HREF = '/dashboard/school/subscription';
const EASE = [0.22, 1, 0.36, 1] as const;

/** The school's Bursary plan state. `full` is Pro and up; `collecting` is Free after a downgrade. */
const REMEMBER = 'schoolbud.bursaryAccess';

function remembered(): BursaryAccess | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return JSON.parse(localStorage.getItem(REMEMBER) || 'null') ?? undefined;
  } catch {
    return undefined;
  }
}

export function useBursaryMode() {
  const { data, isLoading, isError } = useGetBursaryAccessQuery();
  const fresh = data?.data;
  // Last known answer, so pages render at once on a reload; the check refreshes behind it.
  // Read after mount: the server render can't see it, and both renders must match.
  const [last, setLast] = useState<BursaryAccess | undefined>(undefined);
  useEffect(() => setLast(remembered()), []);
  useEffect(() => {
    if (fresh) localStorage.setItem(REMEMBER, JSON.stringify(fresh));
  }, [fresh]);
  const access = fresh ?? last;
  // If the check fails, don't lock a paying school out: the server still enforces the plan.
  const mode: BursaryAccess['mode'] = access?.mode ?? 'FULL';
  return { access, mode, loading: !access && isLoading && !isError, full: mode === 'FULL', collecting: mode === 'COLLECTING', locked: mode === 'LOCKED' };
}

/** Screens that set fees up or run on automation: Pro only, even while collecting. */
const PRO_ONLY = [/\/bursary\/plans\/new/, /\/bursary\/plans\/[^/]+\/edit/, /\/bursary\/reminders/, /\/bursary\/structures\/new/, /\/bursary\/insights/];

/** Wraps every Bursary page: the upgrade screen on Free, a "needs Pro" screen for set-up pages while collecting. */
export function BursaryGate({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '';
  const { access, loading, locked, collecting } = useBursaryMode();
  if (loading) return <div className="h-64 animate-pulse rounded-3xl bg-[var(--light-card)]" />;
  if (locked) return <UpgradeScreen access={access} />;
  if (collecting && PRO_ONLY.some((r) => r.test(pathname))) return <NeedsPro access={access} />;
  return <>{children}</>;
}

function priceLine(access?: BursaryAccess) {
  const p = access?.upgradeTo;
  if (!p || !p.monthly) return null;
  const saving = p.yearly > 0 && p.yearly < p.monthly * 12 ? Math.round((p.monthly * 12 - p.yearly) / p.monthly) : 0;
  return { monthly: naira(p.monthly), yearly: p.yearly ? naira(p.yearly) : null, saving, name: p.name || 'Pro' };
}

/** The upgrade button, or who to ask when this person can't change the plan. */
function UpgradeCta({ access, size = 'lg', light }: { access?: BursaryAccess; size?: 'lg' | 'sm'; light?: boolean }) {
  const { isPrincipal } = useCurrentAdminPermissions();
  const name = access?.upgradeTo?.name || 'Pro';
  if (!isPrincipal) {
    return (
      <p className={cn('inline-flex items-center gap-1.5', light ? 'text-white/80' : 'text-[var(--light-text-muted)]')} style={{ fontSize: 'var(--text-small)' }}>
        <Lock className="h-3.5 w-3.5" /> Ask your school owner or principal to upgrade to {name}.
      </p>
    );
  }
  return (
    <TransitionLink
      href={UPGRADE_HREF}
      className={cn(
        'group inline-flex items-center justify-center gap-2 rounded-full font-semibold transition',
        size === 'lg' ? 'px-6 py-3' : 'px-4 py-2',
        light ? 'bg-white text-[#0a1a3f] hover:bg-white/90' : 'bg-[var(--agora-blue)] text-white shadow-[0_8px_24px_-8px_var(--agora-blue)] hover:brightness-110',
      )}
      style={{ fontSize: size === 'lg' ? 'var(--text-body)' : 'var(--text-small)' }}
    >
      Upgrade to {name}
      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
    </TransitionLink>
  );
}

const FEATURES = [
  { icon: Repeat, title: 'Fees that bill themselves', body: 'Set school fees once. Every student is billed each term, priced by class.' },
  { icon: CreditCard, title: 'Pay online, receipt in seconds', body: 'Card, transfer or USSD. Money goes straight to your school’s bank.' },
  { icon: BellRing, title: 'Reminders in your words', body: 'Polite nudges before and after the due date, until it’s paid.' },
  { icon: ShieldCheck, title: 'Proof checked in one tap', body: 'Families upload a transfer slip; you confirm and the receipt goes out.' },
  { icon: QrCode, title: 'Receipts anyone can verify', body: 'Every receipt carries a code that proves it came from your school.' },
  { icon: LineChart, title: 'Insights for the owner', body: 'Term by term collection, who owes, and how families pay.' },
];

/** Free plan: what Bursary does, and the way to Pro. */
function UpgradeScreen({ access }: { access?: BursaryAccess }) {
  const price = priceLine(access);
  return (
    <div className="space-y-6 pb-10">
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE }}
        className="relative overflow-hidden rounded-3xl border border-[var(--light-border)] bg-white"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: 'radial-gradient(60% 80% at 100% 0%, color-mix(in srgb, var(--agora-blue) 10%, transparent), transparent 70%)' }}
        />
        <div className="relative grid items-center gap-10 p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
          <div>
            <span
              className="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--agora-blue)_10%,white)] px-3 py-1 font-semibold text-[var(--agora-blue)]"
              style={{ fontSize: 'var(--text-tiny)' }}
            >
              <Wallet className="h-3.5 w-3.5" /> Bursary · part of {access?.upgradeTo?.name || 'Pro'}
            </span>
            <h1 className="mt-4 max-w-xl font-semibold tracking-tight text-[var(--light-text-primary)]" style={{ fontFamily: 'var(--font-heading)', fontSize: 'clamp(1.75rem, 3.2vw, 2.6rem)', lineHeight: 1.1 }}>
              School fees, collected without the chasing.
            </h1>
            <p className="mt-3 max-w-lg text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-body)' }}>
              Bill every student in minutes, let families pay online, and watch receipts go out on their own. Your bursar gets their afternoons back.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              <UpgradeCta access={access} />
              {price && (
                <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                  <span className="font-semibold text-[var(--light-text-primary)]">{price.monthly}</span> a month
                  {price.yearly && price.saving > 0 && (
                    <>
                      {' '}or {price.yearly} a year <span className="font-medium text-emerald-600">({price.saving} months free)</span>
                    </>
                  )}
                </p>
              )}
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
              {['Money goes straight to your bank', 'No setup fee', 'Cancel any time'].map((t) => (
                <li key={t} className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-emerald-600" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <PreviewCard />
        </div>
      </motion.section>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f, i) => (
          <motion.div
            key={f.title}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0, transition: { delay: 0.15 + i * 0.05, duration: 0.4, ease: EASE } }}
            className="rounded-2xl border border-[var(--light-border)] bg-white p-5"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--agora-blue)_9%,white)] text-[var(--agora-blue)]">
              <f.icon className="h-5 w-5" />
            </span>
            <h3 className="mt-3 font-semibold" style={{ fontSize: 'var(--text-body)' }}>
              {f.title}
            </h3>
            <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
              {f.body}
            </p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/** A small, illustrative fee plan: what the bursar will see once they're on Pro. */
function PreviewCard() {
  const rows = [
    { initials: 'AO', name: 'Adaeze O.', cls: 'JSS 2', status: 'Paid · receipt sent', tone: 'bg-emerald-50 text-emerald-700' },
    { initials: 'TB', name: 'Tunde B.', cls: 'Primary 4', status: 'Paid online', tone: 'bg-emerald-50 text-emerald-700' },
    { initials: 'KE', name: 'Kemi E.', cls: 'SS 1', status: 'Part paid', tone: 'bg-amber-50 text-amber-700' },
  ];
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, rotate: 1.5 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ duration: 0.7, delay: 0.1, ease: EASE }}
      className="relative"
      aria-label="Example of a fee plan in Bursary"
    >
      <div
        className="rounded-2xl p-5 text-white shadow-[0_24px_48px_-20px_rgba(2,23,61,0.6)]"
        style={{
          background:
            'repeating-linear-gradient(135deg, rgba(255,255,255,0.035) 0 2px, transparent 2px 14px), linear-gradient(140deg, #0a1a3f 0%, #10306f 55%, var(--agora-blue) 130%)',
        }}
      >
        <div className="flex items-center justify-between">
          <p className="font-semibold uppercase tracking-[0.14em] opacity-80" style={{ fontSize: 'var(--text-tiny)' }}>
            School fees · 1st Term
          </p>
          <span className="rounded-full bg-white/15 px-2 py-0.5 opacity-90" style={{ fontSize: '0.65rem' }}>
            Example
          </span>
        </div>
        <p className="mt-5 opacity-60" style={{ fontSize: '0.65rem', letterSpacing: '0.12em' }}>
          COLLECTED
        </p>
        <p className="tabular-money font-semibold" style={{ fontFamily: 'var(--font-heading)', fontSize: '2rem' }}>
          ₦4,860,000
        </p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
          <motion.div className="h-full rounded-full bg-emerald-400" initial={{ width: 0 }} animate={{ width: '78%' }} transition={{ duration: 1.1, delay: 0.4, ease: EASE }} />
        </div>
        <p className="mt-1.5 flex justify-between opacity-70" style={{ fontSize: 'var(--text-tiny)' }}>
          <span>of ₦6,230,000 billed</span>
          <span>78%</span>
        </p>
      </div>
      <div className="-mt-3 mx-3 space-y-1.5 rounded-2xl border border-[var(--light-border)] bg-white p-3 shadow-[0_12px_30px_-18px_rgba(2,23,61,0.35)]">
        {rows.map((r, i) => (
          <motion.div
            key={r.name}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0, transition: { delay: 0.6 + i * 0.12 } }}
            className="flex items-center gap-2.5 rounded-xl px-2 py-1.5"
          >
            <span className="grid h-7 w-7 place-items-center rounded-full bg-slate-100 font-semibold text-slate-600" style={{ fontSize: '0.65rem' }}>
              {r.initials}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium" style={{ fontSize: 'var(--text-small)' }}>
                {r.name}
              </span>
              <span className="block text-[var(--light-text-muted)]" style={{ fontSize: '0.68rem' }}>
                {r.cls}
              </span>
            </span>
            <span className={cn('rounded-full px-2 py-0.5 font-medium', r.tone)} style={{ fontSize: '0.68rem' }}>
              {r.status}
            </span>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}

/**
 * Free after a downgrade: Bursary keeps collecting what was billed, nothing new is set up.
 * Shown under the Bursary tabs on every page.
 */
export function CollectingBanner() {
  const { access, collecting } = useBursaryMode();
  if (!collecting || !access) return null;
  const owed = access.stillOwed;
  const settled = !owed || owed.amount <= 0;
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className="no-print flex flex-col gap-3 rounded-2xl border border-[var(--light-border)] bg-[linear-gradient(100deg,color-mix(in_srgb,var(--agora-blue)_7%,white),white_70%)] p-4 sm:flex-row sm:items-center"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-[var(--agora-blue)] shadow-sm ring-1 ring-[var(--light-border)]">
        <Wallet className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1" style={{ fontSize: 'var(--text-small)' }}>
        <p className="font-semibold text-[var(--light-text-primary)]">
          {settled ? 'Every bill is settled. Your fee records stay here.' : `Collecting ${naira(owed!.amount)} still owed on ${owed!.bills.toLocaleString()} bill${owed!.bills === 1 ? '' : 's'}`}
        </p>
        <p className="text-[var(--light-text-muted)]">
          {settled
            ? 'You’re on the Free plan, so fee plans no longer bill. Upgrade to bill your next term.'
            : 'You’re on the Free plan: keep recording payments, checking proofs and sending receipts until it’s in. Fee plans have stopped billing new terms.'}
        </p>
      </div>
      <div className="shrink-0">
        <UpgradeCta access={access} size="sm" />
      </div>
    </motion.div>
  );
}

/** A set-up screen opened while collecting: say why it's closed and how to open it. */
function NeedsPro({ access }: { access?: BursaryAccess }) {
  const name = access?.upgradeTo?.name || 'Pro';
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto mt-6 max-w-lg rounded-3xl border border-[var(--light-border)] bg-white px-8 py-10 text-center"
    >
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[color-mix(in_srgb,var(--agora-blue)_10%,white)] text-[var(--agora-blue)]">
        <Lock className="h-6 w-6" />
      </span>
      <h2 className="mt-4 text-xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>
        This needs {name}
      </h2>
      <p className="mt-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
        On the Free plan, Bursary only collects fees that were already billed. Setting up fees, reminders and insights come back the moment you upgrade, just as you left them.
      </p>
      <div className="mt-6 flex flex-col items-center gap-3">
        <UpgradeCta access={access} />
        <TransitionLink href="/dashboard/school/bursary" direction="back" className="text-[var(--light-text-muted)] hover:text-[var(--light-text-primary)]" style={{ fontSize: 'var(--text-small)' }}>
          Back to Bursary
        </TransitionLink>
      </div>
    </motion.div>
  );
}
