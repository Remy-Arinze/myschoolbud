'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { History, Pencil, Receipt } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { bursaryError, useGetPlatformFeeQuery, useUpdatePlatformFeeMutation } from '@/lib/store/api/bursaryApi';
import { formatDate, naira } from './kit';
import { inputCls } from './RecordPaymentModal';

/** Super admin: Schoolbud's flat processing fee on online school-fee payments (ADR-025). */
export function PlatformFeeCard() {
  const { data, isLoading } = useGetPlatformFeeQuery();
  const [update, { isLoading: saving }] = useUpdatePlatformFeeMutation();
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const f = data?.data;

  const n = Number(amount);
  const valid = amount !== '' && Number.isFinite(n) && n >= 0 && n <= 5000 && reason.trim().length >= 3;

  const save = async () => {
    try {
      await update({ amountNaira: n, reason: reason.trim() }).unwrap();
      toast.success(`Processing fee is now ${naira(n)}`);
      setEditing(false);
      setReason('');
    } catch (e) {
      toast.error(bursaryError(e));
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-[var(--light-border)] bg-white">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--agora-blue)_12%,white)] text-[var(--agora-blue)]">
          <Receipt className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold" style={{ fontSize: 'var(--text-card-title)' }}>Fee processing charge</h2>
          <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
            Flat amount added to every online school-fee payment, paid by the payer. Applies to new checkouts only — past payments keep the fee they were charged.
          </p>
        </div>
        <div className="text-right">
          {isLoading || !f ? (
            <div className="h-8 w-20 animate-pulse rounded bg-[var(--light-card)]" />
          ) : (
            <>
              <p className="tabular-money text-2xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>{naira(f.amountNaira)}</p>
              <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                {f.source === 'ENV' ? `Default (env: ${naira(f.envDefaultNaira)})` : 'Set here'}
                {f.schoolOverrides > 0 && ` · ${f.schoolOverrides} school override${f.schoolOverrides === 1 ? '' : 's'}`}
              </p>
            </>
          )}
        </div>
        {!editing && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setAmount(String(f?.amountNaira ?? 50));
              setEditing(true);
            }}
          >
            <Pencil className="mr-1 h-4 w-4" /> Change
          </Button>
        )}
      </div>

      <AnimatePresence initial={false}>
        {editing && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="grid gap-3 border-t border-[var(--light-border)] bg-[var(--light-surface)] p-5 sm:grid-cols-[140px_1fr_auto] sm:items-end">
              <label>
                <span className="mb-1 block font-medium" style={{ fontSize: 'var(--text-small)' }}>Amount (₦)</span>
                <input type="number" min={0} max={5000} step={1} className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} />
              </label>
              <label>
                <span className="mb-1 block font-medium" style={{ fontSize: 'var(--text-small)' }}>Reason (kept in history)</span>
                <input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Paystack confirmed split pricing" />
              </label>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>Cancel</Button>
                <Button variant="primary" size="sm" onClick={save} isLoading={saving} disabled={!valid}>Save</Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {f && f.history.length > 0 && (
        <div className="border-t border-[var(--light-border)]">
          <button type="button" onClick={() => setShowHistory((s) => !s)} className="flex w-full items-center gap-1.5 px-5 py-2.5 text-[var(--light-text-muted)] hover:text-[var(--light-text-primary)]" style={{ fontSize: 'var(--text-small)' }}>
            <History className="h-4 w-4" /> {showHistory ? 'Hide' : 'Show'} history ({f.history.length})
          </button>
          <AnimatePresence initial={false}>
            {showHistory && (
              <motion.ul initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden px-5 pb-3">
                {f.history.map((h) => (
                  <li key={h.id} className="flex justify-between gap-3 border-t border-dashed border-[var(--light-border)] py-2" style={{ fontSize: 'var(--text-small)' }}>
                    <span>
                      <span className="tabular-money font-medium">{naira(h.amountNaira)}</span>
                      <span className="ml-2 text-[var(--light-text-muted)]">{h.reason}</span>
                    </span>
                    <span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                      {h.changedBy ?? 'Unknown'} · {formatDate(h.effectiveFrom)}
                    </span>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
}
