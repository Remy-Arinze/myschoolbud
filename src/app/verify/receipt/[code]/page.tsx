'use client';

import { useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { ShieldAlert, ShieldCheck, ShieldX } from 'lucide-react';
import { useVerifyReceiptQuery } from '@/lib/store/api/bursaryApi';
import { formatDate, naira } from '@/components/bursary/kit';

/** Public page behind the QR code on every Schoolbud receipt. Shows masked data only. */
export default function VerifyReceiptPage() {
  const { code } = useParams<{ code: string }>();
  const { data, isLoading, isError } = useVerifyReceiptQuery(code);
  const v = data?.data;
  const state: 'loading' | 'valid' | 'void' | 'invalid' = isLoading ? 'loading' : isError || !v?.valid ? 'invalid' : v.voided ? 'void' : 'valid';

  const look = {
    valid: { icon: ShieldCheck, ring: 'from-emerald-400 to-emerald-600', title: 'Genuine receipt', body: 'This receipt was issued through Schoolbud and matches the school’s records.' },
    void: { icon: ShieldAlert, ring: 'from-amber-400 to-orange-500', title: 'This receipt was cancelled', body: 'It was issued, then voided by the school. It is no longer proof of payment.' },
    invalid: { icon: ShieldX, ring: 'from-rose-400 to-rose-600', title: 'We couldn’t find this receipt', body: 'Check the code and try again. A receipt that does not verify may not be genuine.' },
    loading: { icon: ShieldCheck, ring: 'from-slate-300 to-slate-400', title: 'Checking…', body: '' },
  }[state];

  return (
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--agora-blue)_12%,white),#f8fafc_60%)] px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-[var(--light-border)] bg-white shadow-[0_30px_80px_rgba(2,23,61,0.12)]"
      >
        <div className="flex flex-col items-center px-8 pb-6 pt-10 text-center">
          <motion.div
            key={state}
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 220, damping: 14 }}
            className={`relative mb-5 grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br ${look.ring} text-white shadow-lg`}
          >
            {state === 'loading' ? <span className="h-8 w-8 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <look.icon className="h-10 w-10" />}
            {state === 'valid' && <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400 opacity-20" />}
          </motion.div>
          <h1 className="text-xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>{look.title}</h1>
          {look.body && <p className="mt-1.5 text-sm text-slate-500">{look.body}</p>}
        </div>

        {v?.valid && (
          <motion.dl initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="mx-6 mb-6 divide-y divide-slate-100 rounded-2xl bg-slate-50 text-sm">
            <Row label="School" value={v.school?.name} />
            <Row label="Receipt" value={v.number} mono />
            <Row label="Amount" value={naira(v.amount)} strong />
            <Row label="Student" value={v.studentName} />
            <Row label="Paid on" value={formatDate(v.paidAt)} />
            <Row label="Method" value={v.channel} />
          </motion.dl>
        )}

        <p className="border-t border-slate-100 px-6 py-4 text-center text-xs text-slate-400">
          Verified by <span className="font-semibold text-slate-600">Schoolbud</span> · code <span className="font-mono">{String(code).toUpperCase()}</span>
        </p>
      </motion.div>
    </main>
  );
}

function Row({ label, value, mono, strong }: { label: string; value?: string | null; mono?: boolean; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-2.5">
      <dt className="text-slate-500">{label}</dt>
      <dd className={`text-right ${mono ? 'font-mono' : ''} ${strong ? 'text-base font-semibold' : 'font-medium'}`}>{value ?? '—'}</dd>
    </div>
  );
}
