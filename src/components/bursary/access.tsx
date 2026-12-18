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

/** The school's Bursary plan state. `full` is Core and up; `basic` is Free (no paid extras). */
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
  // If the check fails, don't hide paid extras from a paying school: the server still enforces the plan.
  const mode: BursaryAccess['mode'] = access?.mode ?? 'FULL';
  return { access, mode, loading: !access && isLoading && !isError, full: mode === 'FULL', basic: mode === 'BASIC' };
}

/** The paid extras: Core and Pro only. Everything else in Bursary works on every plan. */
const PAID_ONLY = [/\/bursary\/insights/, /\/bursary\/plans\/review/];

/** Wraps every Bursary page: waits for verification, and shows the upgrade note on a paid extra. */
export function BursaryGate({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '';
  const { access, loading, basic } = useBursaryMode();
  if (loading) return <div className="h-64 animate-pulse rounded-3xl bg-[var(--light-card)]" />;
  if (access?.underReview) return <UnderReviewScreen />;
  if (basic && PAID_ONLY.some((r) => r.test(pathname))) return <NeedsPaid access={access} pathname={pathname} />;
  return <>{children}</>;
}

/** The upgrade button, or who to ask when this person can't change the plan. */
function UpgradeCta({ access, size = 'lg', light }: { access?: BursaryAccess; size?: 'lg' | 'sm'; light?: boolean }) {
  const { isPrincipal } = useCurrentAdminPermissions();
  const name = access?.upgradeTo?.name || 'Core';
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

/** Bursary waits for verification: fake schools must never take payments. */
function UnderReviewScreen() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto mt-6 max-w-lg rounded-3xl border border-[var(--light-border)] bg-white px-8 py-10 text-center"
    >
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[color-mix(in_srgb,var(--agora-blue)_10%,white)] text-[var(--agora-blue)]">
        <ShieldCheck className="h-6 w-6" />
      </span>
      <h2 className="mt-4 text-xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>
        Bursary opens once your school is verified
      </h2>
      <p className="mt-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
        Because Bursary bills families and takes payments, we turn it on after our team has reviewed your school. We&apos;ll email you
        when it&apos;s done. Until then, set up your classes, staff and students so billing is quick when it opens.
      </p>
    </motion.div>
  );
}

const EXTRAS: Array<{ test: RegExp; title: string; body: string }> = [
  { test: /\/insights/, title: 'Insights', body: 'Term-by-term collection, who owes and how families pay, for the owner, in one place.' },
  { test: /\/plans\/review/, title: 'The yearly price review', body: 'Review every fee plan’s prices for the new year in one place, with a nudge before the session ends.' },
];

/** A paid extra opened on Free: what it is, and the way to Core. */
function NeedsPaid({ access, pathname }: { access?: BursaryAccess; pathname: string }) {
  const extra = EXTRAS.find((e) => e.test.test(pathname)) ?? { title: 'This', body: 'This is part of Core and Pro.' };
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
        {extra.title} is part of Core and Pro
      </h2>
      <p className="mt-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
        {extra.body}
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
