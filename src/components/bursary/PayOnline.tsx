'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Clock, Loader2, Lock, Receipt as ReceiptIcon, X, XCircle } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { TransitionLink } from '@/components/ui/PageTransition';
import { cn } from '@/lib/utils';
import { PayResult, bursaryError, useStartFeePaymentMutation, useVerifyFeePaymentMutation } from '@/lib/store/api/bursaryApi';
import { inputCls } from './RecordPaymentModal';
import { naira } from './kit';
import { OnlineFeeRule, onlineCharge } from './onlineCharge';

const MIN = 100;

type Inv = { id: string; number: string; title: string; balance: number };

/**
 * Pay toward fees with Paystack. The student picks how much (all of it, one bill, or a part),
 * sees the processing fee before they leave, then goes to Paystack's checkout. Paystack sends
 * them back to the fees page with the reference, where <PaymentReturn> confirms it.
 */
export function PayOnlineModal({
  isOpen,
  onClose,
  balance,
  feeRule,
  invoices,
  defaultInvoiceId,
}: {
  isOpen: boolean;
  onClose: () => void;
  balance: number;
  feeRule: OnlineFeeRule;
  invoices: Inv[];
  defaultInvoiceId?: string | null;
}) {
  const [start, { isLoading }] = useStartFeePaymentMutation();
  const [choice, setChoice] = useState<string>('all');
  const [custom, setCustom] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setChoice(defaultInvoiceId && invoices.length > 1 ? defaultInvoiceId : 'all');
    setCustom('');
    setError(null);
    setLeaving(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, defaultInvoiceId]);

  const options = useMemo(() => {
    const list: Array<{ key: string; label: string; sub: string; amount: number; invoiceId?: string }> = [
      { key: 'all', label: 'Everything I owe', sub: invoices.length === 1 ? invoices[0].title : `${invoices.length} bills`, amount: balance },
    ];
    if (invoices.length > 1) {
      for (const i of invoices) list.push({ key: i.id, label: i.title, sub: i.number, amount: i.balance, invoiceId: i.id });
    }
    list.push({ key: 'part', label: 'Part of it', sub: 'Choose an amount', amount: 0 });
    return list;
  }, [invoices, balance]);

  const picked = options.find((o) => o.key === choice) ?? options[0];
  const customN = Math.round(Number(custom.replace(/,/g, '')) || 0);
  const amount = choice === 'part' ? customN : picked.amount;
  const tooSmall = choice === 'part' && customN > 0 && customN < MIN;
  const tooBig = amount > balance;
  const valid = amount >= MIN && !tooBig;
  const charge = valid ? onlineCharge(amount, feeRule) : null;

  const pay = async () => {
    if (!valid) return;
    setError(null);
    try {
      const r = await start({ amount, invoiceId: picked.invoiceId }).unwrap();
      setLeaving(true);
      window.location.assign(r.data.authorizationUrl);
    } catch (e) {
      setError(bursaryError(e));
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={leaving ? () => undefined : onClose} title="Pay online" size="md" closeOnBackdrop={!leaving}>
      <div className="space-y-4">
        <div className="space-y-2">
          {options.map((o) => {
            const on = o.key === choice;
            return (
              <button
                key={o.key}
                type="button"
                onClick={() => setChoice(o.key)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl border p-3 text-left transition',
                  on ? 'border-[var(--agora-blue)] bg-[var(--agora-blue)]/5 ring-1 ring-[var(--agora-blue)]' : 'border-[var(--light-border)] hover:border-slate-300',
                )}
              >
                <span className={cn('grid h-4 w-4 shrink-0 place-items-center rounded-full border-2', on ? 'border-[var(--agora-blue)]' : 'border-slate-300')}>
                  {on && <motion.span layoutId="pay-dot" className="h-2 w-2 rounded-full bg-[var(--agora-blue)]" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium" style={{ fontSize: 'var(--text-body)' }}>{o.label}</span>
                  <span className="block truncate text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{o.sub}</span>
                </span>
                {o.key !== 'part' && <span className="tabular-money font-semibold">{naira(o.amount)}</span>}
              </button>
            );
          })}
        </div>

        <AnimatePresence initial={false}>
          {choice === 'part' && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <label className="block pt-1">
                <span className="mb-1.5 block font-medium" style={{ fontSize: 'var(--text-small)' }}>How much?</span>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--light-text-muted)]">₦</span>
                  <input
                    autoFocus
                    inputMode="numeric"
                    value={custom}
                    onChange={(e) => {
                      const d = e.target.value.replace(/\D/g, '');
                      setCustom(d ? Number(d).toLocaleString('en-NG') : '');
                    }}
                    placeholder={`Up to ${balance.toLocaleString('en-NG')}`}
                    className={cn(inputCls, 'pl-7 tabular-nums')}
                  />
                </div>
                {(tooSmall || tooBig) && (
                  <span className="mt-1 block text-red-600" style={{ fontSize: 'var(--text-tiny)' }}>
                    {tooBig ? `That’s more than you owe (${naira(balance)}).` : `The smallest online payment is ${naira(MIN)}.`}
                  </span>
                )}
              </label>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="rounded-xl bg-[var(--light-surface)] p-3" style={{ fontSize: 'var(--text-small)' }}>
          <div className="flex justify-between">
            <span className="text-[var(--light-text-muted)]">Toward fees</span>
            <span className="tabular-money">{naira(valid ? amount : 0)}</span>
          </div>
          <div className="mt-1 flex justify-between">
            <span className="text-[var(--light-text-muted)]">Processing fee</span>
            <span className="tabular-money">{charge ? naira(charge.fee) : '—'}</span>
          </div>
          <div className="mt-2 flex justify-between border-t border-dashed border-[var(--light-border)] pt-2 font-semibold" style={{ fontSize: 'var(--text-body)' }}>
            <span>You pay</span>
            <span className="tabular-money">{naira(charge?.total ?? 0)}</span>
          </div>
        </div>

        {error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700" style={{ fontSize: 'var(--text-small)' }}>
            {error}
          </p>
        )}

        <Button className="w-full" onClick={pay} disabled={!valid || leaving} isLoading={isLoading || leaving}>
          {leaving ? 'Opening Paystack…' : charge ? `Pay ${naira(charge.total)}` : 'Pay'}
        </Button>
        <p className="flex items-center justify-center gap-1.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          <Lock className="h-3.5 w-3.5" /> Card, transfer or USSD through Paystack. The fee covers card and bank charges, so your school gets the full amount.
        </p>
      </div>
    </Modal>
  );
}

/**
 * Paystack sends the student back to /dashboard/student/fees?paid=<ref>&reference=<ref>.
 * Confirm it, show the outcome, then tidy the URL so a refresh doesn't ask again.
 */
export function PaymentReturn() {
  const params = useSearchParams();
  const router = useRouter();
  const reference = params.get('reference') || params.get('paid') || params.get('trxref');
  const [verify] = useVerifyFeePaymentMutation();
  const [state, setState] = useState<{ phase: 'checking' } | { phase: 'done'; r: PayResult } | { phase: 'error'; message: string } | null>(null);
  const asked = useRef<string | null>(null);

  useEffect(() => {
    if (!reference || asked.current === reference) return;
    asked.current = reference;
    setState({ phase: 'checking' });
    router.replace('/dashboard/student/fees', { scroll: false });

    let tries = 0;
    const attempt = async () => {
      try {
        const r = (await verify(reference).unwrap()).data;
        // Paystack can take a few seconds to settle a transfer; ask again briefly before giving up.
        if (r.status === 'PENDING' && tries < 3) {
          tries += 1;
          setTimeout(attempt, 2500);
          return;
        }
        setState({ phase: 'done', r });
      } catch (e) {
        // A hiccup on our side shouldn't leave a paid family in doubt: try again before saying so.
        const status = (e as { status?: number | string })?.status;
        if ((status === 'FETCH_ERROR' || (typeof status === 'number' && status >= 500)) && tries < 3) {
          tries += 1;
          setTimeout(attempt, 3000);
          return;
        }
        setState({ phase: 'error', message: bursaryError(e) });
      }
    };
    void attempt();
  }, [reference, router, verify]);

  if (!state) return null;
  const close = () => setState(null);

  const view = (() => {
    if (state.phase === 'checking') {
      return { tone: 'blue', icon: <Loader2 className="h-6 w-6 animate-spin" />, title: 'Confirming your payment…', body: 'This only takes a moment.' };
    }
    if (state.phase === 'error') {
      return { tone: 'amber', icon: <Clock className="h-6 w-6" />, title: 'We couldn’t confirm it yet', body: 'If you were charged, it will show here shortly and you’ll be notified. Nothing more to do.' };
    }
    const { r } = state;
    if (r.status === 'CONFIRMED' || r.status === 'SETTLED') {
      return { tone: 'green', icon: <CheckCircle2 className="h-6 w-6" />, title: `${naira(r.amount)} paid`, body: 'Thank you — your balance is updated.', receipt: r.receipt };
    }
    if (r.status === 'PENDING') {
      return { tone: 'amber', icon: <Clock className="h-6 w-6" />, title: 'Payment still processing', body: 'Paystack hasn’t finished it yet. We’ll notify you and send your receipt when it’s through.' };
    }
    if (r.status === 'DISPUTED') {
      return { tone: 'amber', icon: <Clock className="h-6 w-6" />, title: 'Payment needs a quick check', body: 'The bursary will confirm it. You don’t need to pay again.' };
    }
    return { tone: 'red', icon: <XCircle className="h-6 w-6" />, title: 'Payment didn’t go through', body: r.reason ?? 'You weren’t charged. You can try again.' };
  })();

  const tones: Record<string, string> = {
    blue: 'border-[var(--agora-blue)]/20 bg-[var(--agora-blue)]/5 text-[var(--agora-blue)]',
    green: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    amber: 'border-amber-200 bg-amber-50 text-amber-700',
    red: 'border-red-200 bg-red-50 text-red-700',
  };

  return (
    <AnimatePresence>
      <motion.div
        key={view.title}
        initial={{ opacity: 0, y: -8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        className={cn('flex items-center gap-3 rounded-2xl border p-4', tones[view.tone])}
        role="status"
      >
        <span className="shrink-0">{view.icon}</span>
        <div className="min-w-0 flex-1 text-[var(--light-text-primary,#0f172a)]">
          <p className="font-semibold" style={{ fontSize: 'var(--text-body)' }}>{view.title}</p>
          <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>{view.body}</p>
        </div>
        {'receipt' in view && view.receipt && (
          <TransitionLink href={`/dashboard/student/fees/receipts/${view.receipt.id}`} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 font-medium text-emerald-700 shadow-sm" style={{ fontSize: 'var(--text-small)' }}>
            <ReceiptIcon className="h-4 w-4" /> Receipt
          </TransitionLink>
        )}
        {state.phase !== 'checking' && (
          <button type="button" onClick={close} className="shrink-0 rounded-md p-1 text-[var(--light-text-muted)] hover:bg-black/5" aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
