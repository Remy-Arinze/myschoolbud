'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { Loader2, ShieldAlert, ShieldCheck, ShieldX } from 'lucide-react';
import { bursaryError, useStopPayoutChangeByLinkMutation, type PayoutChangeStopResult } from '@/lib/store/api/bursaryApi';

/**
 * "This wasn't me": the link in the payout-change email. No login needed: the token in the link is
 * the proof. It waits for a press rather than acting on load, because mail scanners open links.
 */
export default function StopPayoutChangePage() {
  return (
    <Suspense fallback={null}>
      <StopPayoutChange />
    </Suspense>
  );
}

function StopPayoutChange() {
  const token = useSearchParams().get('token') ?? '';
  const [stop, { isLoading }] = useStopPayoutChangeByLinkMutation();
  const [result, setResult] = useState<PayoutChangeStopResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const go = async () => {
    setError(null);
    try {
      const r = await stop({ token }).unwrap();
      setResult(r.data);
    } catch (e) {
      setError(bursaryError(e, 'This link is not valid.'));
    }
  };

  const state: 'ask' | 'stopped' | 'already' | 'applied' | 'invalid' = !token
    ? 'invalid'
    : error
      ? 'invalid'
      : !result
        ? 'ask'
        : result.outcome === 'STOPPED'
          ? 'stopped'
          : result.outcome === 'ALREADY_STOPPED'
            ? 'already'
            : 'applied';

  const account = result ? `${result.bankName ?? 'the new account'} •••• ${result.accountLast4}` : 'the new account';
  const look = {
    ask: {
      icon: ShieldAlert,
      ring: 'from-amber-400 to-orange-500',
      title: 'Stop the payout account change?',
      body: 'Someone asked to send this school’s online fee payments to a different bank account. If you don’t recognise it, stop it here. Fees keep going to the current account.',
    },
    stopped: {
      icon: ShieldCheck,
      ring: 'from-emerald-400 to-emerald-600',
      title: 'Change stopped',
      body: `Fees at ${result?.schoolName} will keep going to the current account, not ${account}. The owner and principals have been emailed. If a login may have been taken over, change that password now.`,
    },
    already: {
      icon: ShieldCheck,
      ring: 'from-emerald-400 to-emerald-600',
      title: 'Already stopped',
      body: `This change was already stopped. Fees keep going to the current account.`,
    },
    applied: {
      icon: ShieldX,
      ring: 'from-rose-400 to-rose-600',
      title: 'This change has already gone through',
      body: `Fees now go to ${account}. If that's wrong, sign in to Myschoolbud, go to Bursary → Settings and pause online payments, then change the account back.`,
    },
    invalid: {
      icon: ShieldX,
      ring: 'from-rose-400 to-rose-600',
      title: 'This link doesn’t work',
      body: error ?? 'Open the link from the email again, or sign in and check Bursary → Settings.',
    },
  }[state];

  return (
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--agora-blue)_12%,white),#f8fafc_60%)] px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-[var(--light-border)] bg-white shadow-[0_30px_80px_rgba(2,23,61,0.12)]"
      >
        <div className="flex flex-col items-center px-8 pb-8 pt-10 text-center">
          <motion.div
            key={state}
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 220, damping: 14 }}
            className={`mb-5 grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br ${look.ring} text-white shadow-lg`}
          >
            <look.icon className="h-10 w-10" />
          </motion.div>
          <h1 className="text-xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>
            {look.title}
          </h1>
          <p className="mt-2 text-sm text-slate-500">{look.body}</p>
          {state === 'ask' && (
            <button
              type="button"
              onClick={go}
              disabled={isLoading}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-70"
            >
              {isLoading && <Loader2 className="h-4 w-4 animate-spin" />} Stop the change
            </button>
          )}
        </div>
        <p className="border-t border-slate-100 px-6 py-4 text-center text-xs text-slate-400">
          Protected by <span className="font-semibold text-slate-600">Myschoolbud</span>
        </p>
      </motion.div>
    </main>
  );
}
