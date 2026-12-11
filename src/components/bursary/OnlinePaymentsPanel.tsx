'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Check, ChevronDown, Clock, CreditCard, History, Landmark, Loader2, Lock, Mail, Pause, Play, Search, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { PermissionResource, PermissionType, useCurrentAdminPermissions } from '@/hooks/usePermissions';
import {
  bursaryError,
  useCancelPayoutChangeMutation,
  useConfirmPayoutChangeMutation,
  useRequestPayoutChangeMutation,
  useGetOnlineAccountQuery,
  useGetPayoutAuditQuery,
  type OnlineAccount,
  useGetPayoutBanksQuery,
  usePauseOnlinePaymentsMutation,
  useResolvePayoutAccountMutation,
} from '@/lib/store/api/bursaryApi';
import { Panel, naira } from './kit';
import { PayoutAuditDrawer } from './PayoutAudit';
import { inputCls } from './RecordPaymentModal';

/**
 * Where online fee payments settle. Money goes from Paystack straight into the school's bank
 * account (a Paystack subaccount); Schoolbud never holds it. Only the owner or a principal
 * can connect or change the account, and the owner is emailed whenever it changes.
 */
export function OnlinePaymentsPanel() {
  const { data, isLoading } = useGetOnlineAccountQuery();
  const [pause, { isLoading: pausing }] = usePauseOnlinePaymentsMutation();
  const [editing, setEditing] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const a = data?.data;

  const connected = !!a && (a.status === 'ACTIVE' || a.status === 'SUSPENDED') && !!a.accountLast4;
  const live = a?.status === 'ACTIVE';

  const togglePause = async () => {
    try {
      await pause({ paused: live }).unwrap();
      toast.success(live ? 'Online payments paused' : 'Online payments are on');
    } catch (e) {
      toast.error(bursaryError(e));
    }
  };

  return (
    <Panel
      title="Online payments"
      description={connected ? 'Where card, transfer and USSD fee payments are paid out.' : undefined}
      action={
        connected ? (
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium',
              live ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700',
            )}
            style={{ fontSize: 'var(--text-tiny)' }}
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', live ? 'bg-emerald-500' : 'bg-amber-500')} />
            {live ? 'Taking payments' : 'Paused'}
          </span>
        ) : null
      }
    >
      {isLoading || !a ? (
        <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
      ) : !a.configured ? (
        <Intro body="Card and bank payments aren’t switched on for Schoolbud yet. Until then, record transfers and cash here, or let students upload proof." />
      ) : (
        <AnimatePresence mode="wait" initial={false}>
          {editing ? (
            <motion.div key="form" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
              <ConnectForm changing={connected} onDone={() => setEditing(false)} />
            </motion.div>
          ) : connected ? (
            <motion.div key="card" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
              <ConnectedAccount
                account={a}
                live={live}
                pausing={pausing}
                onPause={togglePause}
                onChange={() => setEditing(true)}
                onAudit={() => setAuditOpen(true)}
              />
            </motion.div>
          ) : (
            <motion.div key="intro" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
              <Intro body="Let families pay by card, transfer or USSD. Money goes straight to your school’s bank account — Schoolbud never holds it — and each payment is receipted automatically." />
              <FeeNote fee={a.feeNaira} />
              {a.canManage ? (
                <div className="mt-3 flex justify-end">
                  <Button size="sm" onClick={() => setEditing(true)}>
                    Connect bank account
                  </Button>
                </div>
              ) : (
                <OwnerOnly />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      )}
      <PayoutAuditDrawer open={auditOpen} onClose={() => setAuditOpen(false)} />
    </Panel>
  );
}

/** The connected payout account, drawn as the account itself, with what it has actually received. */
function ConnectedAccount({
  account: a,
  live,
  pausing,
  onPause,
  onChange,
  onAudit,
}: {
  account: OnlineAccount;
  live: boolean;
  pausing: boolean;
  onPause: () => void;
  onChange: () => void;
  onAudit: () => void;
}) {
  // Payout figures come from the bank side, so only staff with full Bursary control see them.
  const { hasPermission } = useCurrentAdminPermissions();
  const fullControl = hasPermission(PermissionResource.BURSARY, PermissionType.ADMIN);
  const { data: auditRes, isLoading: loadingAudit, isError: auditFailed } = useGetPayoutAuditQuery(undefined, { skip: !fullControl });
  const audit = auditRes?.data;
  const since = a.verifiedAt ? new Date(a.verifiedAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : null;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
      {/* The account */}
      <div
        className={cn(
          'relative flex aspect-[1.7] flex-col justify-between overflow-hidden rounded-2xl p-5 text-white shadow-[0_12px_30px_-12px_rgba(2,23,61,0.55)] transition-[filter]',
          !live && 'grayscale-[0.6]',
        )}
        style={{
          background:
            'repeating-linear-gradient(135deg, rgba(255,255,255,0.035) 0 2px, transparent 2px 14px), linear-gradient(140deg, #0a1a3f 0%, #10306f 55%, var(--agora-blue) 130%)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="truncate font-semibold uppercase tracking-[0.14em] opacity-90" style={{ fontSize: 'var(--text-tiny)' }}>
            {a.bankName}
          </p>
          <Landmark className="h-5 w-5 shrink-0 opacity-70" />
        </div>
        <p className="tabular-money font-medium tracking-[0.22em]" style={{ fontSize: '1.35rem', fontFamily: 'var(--font-heading)' }}>
          <span className="opacity-60">••• •••</span> {a.accountLast4}
        </p>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="opacity-60" style={{ fontSize: '0.65rem', letterSpacing: '0.12em' }}>
              ACCOUNT NAME
            </p>
            <p className="truncate font-semibold" style={{ fontSize: 'var(--text-body)' }}>
              {a.accountName}
            </p>
          </div>
          {since && (
            <p className="shrink-0 text-right opacity-60" style={{ fontSize: '0.65rem', letterSpacing: '0.06em' }}>
              SINCE
              <br />
              <span className="font-medium opacity-100">{since}</span>
            </p>
          )}
        </div>
      </div>

      {/* What it has done, and the rules */}
      <div className="flex min-w-0 flex-col gap-4">
        {fullControl && <div className="grid grid-cols-3 divide-x divide-[var(--light-border)] rounded-xl border border-[var(--light-border)]">
          <Figure label="Paid in online" sub="last 90 days" value={audit?.totals.received} loading={loadingAudit} failed={auditFailed} />
          <Figure label="Paid out to you" sub="last 90 days" value={audit?.totals.paidOut} loading={loadingAudit} failed={auditFailed} />
          <Figure
            label="On its way"
            sub={!audit ? 'to your bank' : audit.waiting.count ? `${audit.waiting.count} payment${audit.waiting.count === 1 ? '' : 's'}` : 'nothing waiting'}
            value={audit?.waiting.amount}
            loading={loadingAudit}
            failed={auditFailed}
          />
        </div>}

        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[auto_minmax(0,1fr)]" style={{ fontSize: 'var(--text-small)' }}>
          <dt className="text-[var(--light-text-muted)]">Families pay by</dt>
          <dd className="font-medium">Card, bank transfer or USSD</dd>
          <dt className="text-[var(--light-text-muted)]">Money arrives</dt>
          <dd>Straight into this account, usually the next working day. Schoolbud never holds it.</dd>
          <dt className="text-[var(--light-text-muted)]">Charges</dt>
          <dd>
            Families pay {naira(a.feeNaira)} plus Paystack&rsquo;s charge on top, so you receive the full fee.
          </dd>
        </dl>

        {a.pendingChange && <PendingChange change={a.pendingChange} canManage={a.canManage} />}

        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--light-border)] pt-3" style={{ fontSize: 'var(--text-small)' }}>
          {fullControl && (
            <button type="button" onClick={onAudit} className="inline-flex items-center gap-1.5 font-medium text-[var(--agora-blue)] hover:underline underline-offset-4">
              <History className="h-3.5 w-3.5" /> Payouts &amp; changes
            </button>
          )}
          {a.canManage ? (
            <>
              {!a.pendingChange && (
                <button type="button" onClick={onChange} className="font-medium text-[var(--light-text-secondary)] hover:text-[var(--light-text-primary)]">
                  Change account
                </button>
              )}
              <button
                type="button"
                onClick={onPause}
                disabled={pausing}
                className="ml-auto inline-flex items-center gap-1.5 font-medium text-[var(--light-text-secondary)] hover:text-[var(--light-text-primary)] disabled:opacity-50"
              >
                {pausing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : live ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {live ? 'Pause online payments' : 'Turn back on'}
              </button>
            </>
          ) : (
            <span className="ml-auto inline-flex items-center gap-1.5 text-[var(--light-text-muted)]">
              <Lock className="h-3.5 w-3.5" /> Only the owner or a principal can change this
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/** A confirmed change still waiting out its 24 hours. Fees keep going to the current account until then. */
function PendingChange({ change, canManage }: { change: NonNullable<OnlineAccount['pendingChange']>; canManage: boolean }) {
  const [cancel, { isLoading }] = useCancelPayoutChangeMutation();
  const at = change.effectiveAt ? new Date(change.effectiveAt) : null;
  const when = at
    ? at.toLocaleString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    : 'soon';
  const stop = async () => {
    try {
      await cancel().unwrap();
      toast.success('Change stopped. Fees keep going to this account.');
    } catch (e) {
      toast.error(bursaryError(e));
    }
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5"
      style={{ fontSize: 'var(--text-small)' }}
    >
      <span className="flex min-w-0 items-start gap-2.5">
        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <span className="min-w-0">
          <span className="block font-semibold text-amber-900">
            Switching to {change.bankName ?? 'a new bank'} •••• {change.accountLast4} on {when}
          </span>
          <span className="block text-amber-800">
            {change.accountName}
            {change.requestedBy ? ` · asked by ${change.requestedBy}` : ''}. Fees come here until then.
          </span>
        </span>
      </span>
      {canManage && (
        <button
          type="button"
          onClick={stop}
          disabled={isLoading}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-900 transition hover:bg-amber-100 disabled:opacity-60"
        >
          {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Stop this change
        </button>
      )}
    </motion.div>
  );
}

function Figure({ label, sub, value, loading, failed }: { label: string; sub: string; value?: number; loading: boolean; failed: boolean }) {
  return (
    <div className="min-w-0 px-3 py-2.5">
      <p className="truncate text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
        {label}
      </p>
      {loading ? (
        <div className="my-1 h-5 w-20 animate-pulse rounded bg-slate-100" />
      ) : (
        <p className="tabular-money truncate font-semibold" style={{ fontSize: 'var(--text-body)' }}>
          {failed || value === undefined ? '—' : naira(value)}
        </p>
      )}
      <p className="truncate text-[var(--light-text-muted)]" style={{ fontSize: '0.7rem' }}>
        {sub}
      </p>
    </div>
  );
}

function Intro({ body }: { body: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
        <CreditCard className="h-4 w-4" />
      </span>
      <div>
        <p className="font-medium" style={{ fontSize: 'var(--text-body)' }}>
          Card and bank payments through Paystack
        </p>
        <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
          {body}
        </p>
      </div>
    </div>
  );
}

function FeeNote({ fee }: { fee: number }) {
  return (
    <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
      Families pay one processing fee on top — Schoolbud’s {naira(fee)} plus Paystack’s card and bank charge — so your school receives every naira of the fees.
    </p>
  );
}

function OwnerOnly() {
  return (
    <p className="mt-3 flex items-center gap-1.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
      <Lock className="h-3.5 w-3.5" /> Only the school owner or a principal can change where fees are paid to.
    </p>
  );
}

function ConnectForm({ changing, onDone }: { changing: boolean; onDone: () => void }) {
  const { data: banksRes, isLoading: loadingBanks, isError: banksFailed } = useGetPayoutBanksQuery();
  const [resolve, { isLoading: resolving }] = useResolvePayoutAccountMutation();
  const [request, { isLoading: saving }] = useRequestPayoutChangeMutation();
  const [confirm, { isLoading: confirming }] = useConfirmPayoutChangeMutation();
  const [sent, setSent] = useState<{ changeId: string; sentTo: string } | null>(null);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const banks = useMemo(() => banksRes?.data ?? [], [banksRes]);

  const [bank, setBank] = useState<{ name: string; code: string } | null>(null);
  const [number, setNumber] = useState('');
  const [found, setFound] = useState<{ key: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const key = bank && number.length === 10 ? `${bank.code}:${number}` : null;

  // Look the account up as soon as we have a bank and all ten digits.
  useEffect(() => {
    if (!key || !bank) return;
    let stale = false;
    setError(null);
    resolve({ bankCode: bank.code, accountNumber: number })
      .unwrap()
      .then((r) => !stale && setFound({ key, name: r.data.accountName }))
      .catch((e) => !stale && (setFound(null), setError(bursaryError(e))));
    return () => {
      stale = true;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const ready = !!found && found.key === key;

  const save = async () => {
    if (!bank || !ready) return;
    try {
      const r = await request({ bankCode: bank.code, accountNumber: number }).unwrap();
      setSent({ changeId: r.data.changeId, sentTo: r.data.sentTo });
      setCode('');
      setCodeError(null);
    } catch (e) {
      toast.error(bursaryError(e));
    }
  };

  const submitCode = async (value: string) => {
    if (!sent || value.length !== 6) return;
    setCodeError(null);
    try {
      await confirm({ changeId: sent.changeId, code: value }).unwrap();
      toast.success(changing ? 'Confirmed. The switch happens in 24 hours.' : 'Online payments are live');
      onDone();
    } catch (e) {
      setCodeError(bursaryError(e));
      setCode('');
    }
  };

  if (sent) {
    return (
      <motion.div initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
        <button
          type="button"
          onClick={() => setSent(null)}
          className="inline-flex items-center gap-1 text-[var(--light-text-muted)] hover:text-[var(--light-text-primary)]"
          style={{ fontSize: 'var(--text-small)' }}
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </button>
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--agora-blue)_10%,white)] text-[var(--agora-blue)]">
            <Mail className="h-5 w-5" />
          </span>
          <div>
            <p className="font-semibold" style={{ fontSize: 'var(--text-body)' }}>
              Enter the code we emailed you
            </p>
            <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
              Sent to {sent.sentTo}. It expires in 10 minutes.
            </p>
          </div>
        </div>
        <input
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '').slice(0, 6);
            setCode(v);
            if (v.length === 6) void submitCode(v);
          }}
          placeholder="••••••"
          aria-label="6-digit code"
          disabled={confirming}
          className={cn(inputCls, 'text-center font-semibold tracking-[0.6em] tabular-nums', codeError && 'border-red-300')}
          style={{ fontSize: '1.25rem' }}
        />
        <div className="min-h-[20px]" style={{ fontSize: 'var(--text-small)' }}>
          {confirming ? (
            <span className="flex items-center gap-2 text-[var(--light-text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" /> Checking…
            </span>
          ) : codeError ? (
            <span className="text-red-700">{codeError}</span>
          ) : (
            <span className="flex items-start gap-2 text-[var(--light-text-muted)]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              {changing
                ? 'After you confirm, fees keep going to the current account for 24 hours. The owner and principals are emailed and can stop the change.'
                : 'Payments go live as soon as you confirm.'}
            </span>
          )}
        </div>
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={save} disabled={saving || confirming} isLoading={saving}>
            Send a new code
          </Button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
        {changing
          ? 'We’ll email you a code to confirm. The switch then waits 24 hours, and the owner and principals can stop it.'
          : 'Which account should fees be paid into? We’ll email you a code to confirm.'}
      </p>

      <div>
        <span className="mb-1.5 block font-medium" style={{ fontSize: 'var(--text-small)' }}>
          Bank
        </span>
        <BankPicker banks={banks} loading={loadingBanks} failed={banksFailed} value={bank} onChange={setBank} />
      </div>

      <label className="block">
        <span className="mb-1.5 block font-medium" style={{ fontSize: 'var(--text-small)' }}>
          Account number
        </span>
        <input
          inputMode="numeric"
          autoComplete="off"
          value={number}
          onChange={(e) => setNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
          placeholder="10 digits"
          className={cn(inputCls, 'tracking-wider tabular-nums')}
        />
      </label>

      <div className="min-h-[44px]">
        <AnimatePresence mode="wait" initial={false}>
          {resolving ? (
            <motion.p
              key="look"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2 text-[var(--light-text-muted)]"
              style={{ fontSize: 'var(--text-small)' }}
            >
              <Loader2 className="h-4 w-4 animate-spin" /> Checking the account…
            </motion.p>
          ) : ready ? (
            <motion.div
              key="ok"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800"
            >
              <Check className="h-4 w-4 shrink-0" />
              <span className="font-semibold" style={{ fontSize: 'var(--text-small)' }}>
                {found!.name}
              </span>
            </motion.div>
          ) : error ? (
            <motion.p
              key="err"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="rounded-lg bg-red-50 px-3 py-2 text-red-700"
              style={{ fontSize: 'var(--text-small)' }}
            >
              {error}
            </motion.p>
          ) : (
            <motion.p
              key="hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="pt-2 text-[var(--light-text-muted)]"
              style={{ fontSize: 'var(--text-tiny)' }}
            >
              We’ll show the account name so you can check it before saving.
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onDone} disabled={saving}>
          Cancel
        </Button>
        <Button size="sm" onClick={save} disabled={!ready} isLoading={saving}>
          Continue
        </Button>
      </div>
    </div>
  );
}

function BankPicker({
  banks,
  loading,
  failed,
  value,
  onChange,
}: {
  banks: Array<{ name: string; code: string }>;
  loading: boolean;
  failed: boolean;
  value: { name: string; code: string } | null;
  onChange: (b: { name: string; code: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? banks.filter((b) => b.name.toLowerCase().includes(t)) : banks;
  }, [banks, q]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        disabled={loading || failed}
        onClick={() => setOpen((o) => !o)}
        className={cn(inputCls, 'flex items-center justify-between text-left', !value && 'text-[var(--light-text-muted)]')}
      >
        <span className="truncate">
          {failed ? 'Couldn’t load banks — try again shortly' : loading ? 'Loading banks…' : (value?.name ?? 'Choose your bank')}
        </span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 transition-transform', open && 'rotate-180')} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12 }}
            className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-[var(--light-border)] bg-white shadow-lg"
          >
            <div className="flex items-center gap-2 border-b border-[var(--light-border)] px-3">
              <Search className="h-4 w-4 text-[var(--light-text-muted)]" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search banks"
                className="w-full bg-transparent py-2.5 outline-none"
                style={{ fontSize: 'var(--text-small)' }}
              />
            </div>
            <ul className="max-h-60 overflow-y-auto py-1">
              {list.length === 0 && (
                <li className="px-3 py-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                  No bank matches “{q}”.
                </li>
              )}
              {list.map((b) => (
                <li key={b.code + b.name}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(b);
                      setOpen(false);
                      setQ('');
                    }}
                    className={cn(
                      'flex w-full items-center justify-between px-3 py-2 text-left hover:bg-slate-50',
                      value?.code === b.code && 'font-semibold text-[var(--agora-blue)]',
                    )}
                    style={{ fontSize: 'var(--text-small)' }}
                  >
                    {b.name}
                    {value?.code === b.code && <Check className="h-4 w-4" />}
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
