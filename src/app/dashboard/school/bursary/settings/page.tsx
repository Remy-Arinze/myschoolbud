'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Layers, Lock, Plus, ShieldAlert, ShieldCheck, ShieldOff, ListPlus, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType, useCurrentAdminPermissions } from '@/hooks/usePermissions';
import { Button } from '@/components/ui/Button';
import { PageTransition } from '@/components/ui/PageTransition';
import { cn } from '@/lib/utils';
import {
  ClearanceMode,
  FeeFrequency,
  FeeItem,
  bursaryError,
  useCreateFeeItemMutation,
  useGetBursarySettingsQuery,
  useGetFeeItemsQuery,
  useSeedFeeItemsMutation,
  useUpdateBursarySettingsMutation,
  useUpdateFeeItemMutation,
} from '@/lib/store/api/bursaryApi';
import { BursaryShell, EmptyState, Panel, SkeletonRows, listVariants, naira, rowVariants } from '@/components/bursary/kit';
import { Toggle } from '@/components/bursary/StructureBuilder';
import { FeeRemindersSection } from '@/components/bursary/FeeReminders';
import { OnlinePaymentsPanel } from '@/components/bursary/OnlinePaymentsPanel';
import { SchoolbudLinePanel } from '@/components/bursary/SchoolbudLinePanel';
import { useBursaryMode } from '@/components/bursary/access';
import { inputCls } from '@/components/bursary/RecordPaymentModal';

const FREQ: Record<FeeFrequency, string> = { ONE_OFF: 'One-off', PER_TERM: 'Every term', PER_SESSION: 'Every session' };

const GATES: Array<{ value: ClearanceMode; label: string; body: string; icon: typeof ShieldCheck }> = [
  { value: 'WARN', label: 'Warn', body: 'Show the balance and ask for a reason before issuing a transfer code. Recommended.', icon: ShieldAlert },
  { value: 'BLOCK', label: 'Block', body: 'No transfer code until required fees are paid.', icon: ShieldCheck },
  { value: 'OFF', label: 'Off', body: 'Ignore fees when issuing transfer codes.', icon: ShieldOff },
];

export default function BursarySettingsPage() {
  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PageTransition>
        <BursaryShell title="Bursary settings" subtitle="Where fees are paid to, how families are reminded, and how fees work across the school.">
          <OnlinePaymentsPanel />
          <SchoolbudLinePanel />
          <FeeRemindersSection />
          <section className="space-y-4">
            <div>
              <h2 className="font-semibold" style={{ fontSize: 'var(--text-section-title)', fontFamily: 'var(--font-heading)' }}>
                Fees &amp; records
              </h2>
              <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                Your list of fee items, transfer codes for students who owe, and what receipts say.
              </p>
            </div>
            <FeeItems />
            <Policies />
          </section>
        </BursaryShell>
      </PageTransition>
    </ProtectedRoute>
  );
}

function FeeItems() {
  const { data, isLoading } = useGetFeeItemsQuery();
  const [seed, { isLoading: seeding }] = useSeedFeeItemsMutation();
  const [create, { isLoading: creating }] = useCreateFeeItemMutation();
  const [name, setName] = useState('');
  const [optional, setOptional] = useState(false);
  const items = data?.data ?? [];

  // Collapsed by default (most schools set items up once, from fee plans); remembered per browser.
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(localStorage.getItem('bursary.feeItems.open') === '1'), []);
  const toggle = () =>
    setOpen((o) => {
      localStorage.setItem('bursary.feeItems.open', o ? '0' : '1');
      return !o;
    });
  const active = items.filter((i) => i.isActive);
  const summary = isLoading
    ? 'Loading…'
    : active.length
    ? `${active.length} in use · ${active
        .slice(0, 4)
        .map((i) => i.name)
        .join(', ')}${active.length > 4 ? ` +${active.length - 4} more` : ''}`
    : 'None in use yet';

  const add = async () => {
    if (name.trim().length < 2) return;
    try {
      await create({ name: name.trim(), kind: optional ? 'OPTIONAL' : 'MANDATORY', clearanceRelevant: !optional }).unwrap();
      setName('');
      setOptional(false);
    } catch (e) {
      toast.error(bursaryError(e));
    }
  };

  return (
    <Panel
      className={cn('self-start', !open && '[&>header]:border-b-0')}
      title={
        <button type="button" onClick={toggle} aria-expanded={open} className="group flex items-center gap-2 text-left">
          Fee list
          <ChevronDown className={cn('h-4 w-4 text-[var(--light-text-muted)] transition-transform duration-200', open && 'rotate-180')} />
        </button>
      }
      description={open ? 'The fees you pick from when setting up a fee plan. Amounts are set in each plan.' : summary}
      action={
        open &&
        items.length > 0 && (
          <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.WRITE}>
            <Button
              size="sm"
              variant="ghost"
              isLoading={seeding}
              onClick={() =>
                seed()
                  .unwrap()
                  .then(() => toast.success('Common items added'))
                  .catch((e) => toast.error(bursaryError(e)))
              }
            >
              <ListPlus className="mr-1 h-4 w-4" /> Add common items
            </Button>
          </PermissionGate>
        )
      }
      bodyClassName="p-0"
    >
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            {isLoading ? (
              <SkeletonRows rows={5} />
            ) : items.length === 0 ? (
              <EmptyState
                icon={Layers}
                title="Your fee list is empty"
                body="Add tuition, levies and optional extras — or start with a common Nigerian school set and edit it."
                action={
                  <Button
                    variant="primary"
                    isLoading={seeding}
                    onClick={() =>
                      seed()
                        .unwrap()
                        .catch((e) => toast.error(bursaryError(e)))
                    }
                  >
                    <ListPlus className="mr-1 h-4 w-4" /> Add common fees
                  </Button>
                }
              />
            ) : (
              <div className="max-h-[420px] overflow-y-auto overscroll-contain">
                <div
                  className="sticky top-0 z-10 hidden grid-cols-[minmax(0,1fr)_120px_90px_90px_70px] gap-3 border-b border-[var(--light-border)] bg-[var(--light-surface)] px-4 py-2 text-[var(--light-text-muted)] md:grid"
                  style={{ fontSize: 'var(--text-tiny)' }}
                >
                  <span>Item</span>
                  <span>How often</span>
                  <span className="text-center">Optional</span>
                  <span className="text-center" title="Must be paid before the student is cleared">
                    Clearance
                  </span>
                  <span className="text-center">Active</span>
                </div>
                <motion.ul variants={listVariants} initial="hidden" animate="show" className="divide-y divide-[var(--light-border)]">
                  {items.map((i) => (
                    <motion.li key={i.id} variants={rowVariants}>
                      <FeeItemRow item={i} />
                    </motion.li>
                  ))}
                </motion.ul>
              </div>
            )}
            <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.WRITE}>
              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--light-border)] p-3">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && add()}
                  placeholder="New item, e.g. Sports levy"
                  className={cn(inputCls, 'max-w-xs flex-1')}
                />
                <label className="flex items-center gap-1.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                  <Toggle on={optional} onChange={setOptional} /> Optional
                </label>
                <Button size="sm" variant="primary" onClick={add} isLoading={creating} disabled={name.trim().length < 2}>
                  <Plus className="mr-1 h-4 w-4" /> Add
                </Button>
              </div>
            </PermissionGate>
          </motion.div>
        )}
      </AnimatePresence>
    </Panel>
  );
}

function FeeItemRow({ item }: { item: FeeItem }) {
  const [update] = useUpdateFeeItemMutation();
  const { hasPermission } = useCurrentAdminPermissions();
  const canEdit = hasPermission(PermissionResource.BURSARY, PermissionType.WRITE);
  const [name, setName] = useState(item.name);
  useEffect(() => setName(item.name), [item.name]);

  const patch = async (p: Partial<FeeItem>) => {
    try {
      await update({ id: item.id, ...p }).unwrap();
    } catch (e) {
      toast.error(bursaryError(e));
      setName(item.name);
    }
  };

  return (
    <div
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 md:grid-cols-[minmax(0,1fr)_120px_90px_90px_70px]',
        !item.isActive && 'opacity-50',
      )}
    >
      <div className="min-w-0">
        <input
          value={name}
          disabled={!canEdit}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => name.trim() && name.trim() !== item.name && patch({ name: name.trim() })}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          className="w-full rounded-md border border-transparent bg-transparent px-1.5 py-1 font-medium outline-none transition hover:border-[var(--light-border)] focus:border-[var(--agora-blue)] focus:bg-white"
          style={{ fontSize: 'var(--text-body)' }}
        />
        {item.usedIn > 0 && (
          <p className="px-1.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            Used in {item.usedIn} structure{item.usedIn === 1 ? '' : 's'}
          </p>
        )}
      </div>
      <select
        value={item.frequency}
        disabled={!canEdit}
        onChange={(e) => patch({ frequency: e.target.value as FeeFrequency })}
        className="hidden rounded-md border border-[var(--light-border)] bg-white px-2 py-1 md:block"
        style={{ fontSize: 'var(--text-small)' }}
      >
        {Object.entries(FREQ).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <div className="hidden justify-center md:flex">
        <Toggle
          on={item.kind === 'OPTIONAL'}
          disabled={!canEdit}
          onChange={(v) => patch({ kind: v ? 'OPTIONAL' : 'MANDATORY', ...(v ? { clearanceRelevant: false } : {}) })}
        />
      </div>
      <div className="hidden justify-center md:flex">
        <Toggle on={item.clearanceRelevant} disabled={!canEdit || item.kind === 'OPTIONAL'} onChange={(v) => patch({ clearanceRelevant: v })} />
      </div>
      <div className="flex justify-center">
        <Toggle on={item.isActive} disabled={!canEdit} onChange={(v) => patch({ isActive: v })} />
      </div>
    </div>
  );
}

function Policies() {
  const { data, isLoading } = useGetBursarySettingsQuery();
  const [update, { isLoading: saving }] = useUpdateBursarySettingsMutation();
  const { hasPermission } = useCurrentAdminPermissions();
  // Changing school-wide fee rules needs Bursary full control (the server checks this too).
  const canAdmin = hasPermission(PermissionResource.BURSARY, PermissionType.ADMIN);
  // The two-person proof check is part of Core and Pro.
  const { full } = useBursaryMode();
  const s = data?.data;
  const [footer, setFooter] = useState('');
  useEffect(() => setFooter(s?.receiptFooter ?? ''), [s?.receiptFooter]);
  const [minAmount, setMinAmount] = useState('');
  useEffect(() => setMinAmount(s?.proofTwoPersonMinAmount != null ? String(s.proofTwoPersonMinAmount) : ''), [s?.proofTwoPersonMinAmount]);

  const save = async (patch: Parameters<typeof update>[0], msg = 'Saved') => {
    try {
      await update(patch).unwrap();
      toast.success(msg);
    } catch (e) {
      toast.error(bursaryError(e, 'Only someone with Bursary full control can change this'));
    }
  };

  if (isLoading || !s) return <div className="h-96 animate-pulse rounded-xl bg-[var(--light-surface)]" />;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      {!canAdmin && (
        <p className="flex items-center gap-1.5 rounded-xl bg-slate-50 px-3 py-2 lg:col-span-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          <Lock className="h-3.5 w-3.5" /> View only. Someone with Bursary full control can change these.
        </p>
      )}
      <Panel title="Transfers" description="What happens when a student who owes fees asks for a transfer code.">
        <div className="space-y-2">
          {GATES.map((g) => {
            const on = s.transferClearanceMode === g.value;
            return (
              <button
                key={g.value}
                type="button"
                disabled={saving || !canAdmin}
                onClick={() => !on && save({ transferClearanceMode: g.value })}
                className={cn(
                  'relative flex w-full items-start gap-3 rounded-xl border p-3 text-left transition',
                  on
                    ? 'border-[var(--agora-blue)] bg-[color-mix(in_srgb,var(--agora-blue)_6%,white)]'
                    : cn('border-[var(--light-border)] bg-white', canAdmin && 'hover:border-slate-300'),
                )}
              >
                <g.icon className={cn('mt-0.5 h-4 w-4 shrink-0', on ? 'text-[var(--agora-blue)]' : 'text-[var(--light-text-muted)]')} />
                <span className="flex-1">
                  <span className="block font-medium" style={{ fontSize: 'var(--text-body)' }}>
                    {g.label}
                  </span>
                  <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                    {g.body}
                  </span>
                </span>
                <AnimatePresence>
                  {on && (
                    <motion.span
                      layoutId="gate-dot"
                      className="mt-1 h-2.5 w-2.5 rounded-full bg-[var(--agora-blue)]"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                    />
                  )}
                </AnimatePresence>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          The receiving school never sees your fee records — only whether a transfer code was issued.
        </p>
      </Panel>

      <Panel title="Payment proofs" description="When a student uploads proof of a transfer or bank payment, someone checks it reached the school account before a receipt is issued.">
        <div className="flex items-start gap-3">
          <Toggle
            on={s.proofTwoPersonCheck && full}
            disabled={!canAdmin || saving || !full}
            onChange={(v) => save({ proofTwoPersonCheck: v }, v ? 'Two people now confirm proofs' : 'One person confirms proofs')}
          />
          <div>
            <p className="font-medium" style={{ fontSize: 'var(--text-body)' }}>Two people confirm each proof</p>
            <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
              The first person checks it; a different person confirms it and the receipt goes out. Either can reject it.
            </p>
            {!full && (
              <p className="mt-1 font-medium text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-small)' }}>
                Part of Core and Pro.
              </p>
            )}
          </div>
        </div>
        {s.proofTwoPersonCheck && full && (
          <div className="mt-4 space-y-2">
            <label className="block">
              <span className="mb-1.5 block font-medium" style={{ fontSize: 'var(--text-small)' }}>
                Only for proofs of at least (₦)
              </span>
              <input
                type="number"
                min={0}
                inputMode="numeric"
                value={minAmount}
                readOnly={!canAdmin}
                onChange={(e) => setMinAmount(e.target.value)}
                placeholder="Leave empty for every proof"
                className={inputCls}
              />
            </label>
            {canAdmin && (
              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="outline"
                  isLoading={saving}
                  disabled={minAmount === (s.proofTwoPersonMinAmount != null ? String(s.proofTwoPersonMinAmount) : '')}
                  onClick={() =>
                    save(
                      { proofTwoPersonMinAmount: minAmount.trim() ? Number(minAmount) : null },
                      minAmount.trim() ? `Proofs of ${naira(Number(minAmount))} or more need two people` : 'Every proof needs two people',
                    )
                  }
                >
                  Save amount
                </Button>
              </div>
            )}
            {s.confirmers < 2 && (
              <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 p-2.5 text-amber-900" style={{ fontSize: 'var(--text-small)' }}>
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                Only one person here can confirm payments, so proofs would wait forever. Give someone else Bursary access (edit or full control) in Staff.
              </p>
            )}
          </div>
        )}
      </Panel>

      <PaymentMethods methods={s.paymentMethods} canAdmin={canAdmin} saving={saving} onSave={(paymentMethods, msg) => save({ paymentMethods }, msg)} />

      <Panel title="Receipts">
        <label className="block">
          <span className="mb-1.5 block font-medium" style={{ fontSize: 'var(--text-small)' }}>
            Footer note
          </span>
          <textarea
            value={footer}
            onChange={(e) => setFooter(e.target.value)}
            rows={2}
            readOnly={!canAdmin}
            maxLength={300}
            placeholder="e.g. Fees once paid are not refundable."
            className={cn(inputCls, 'resize-none')}
          />
        </label>
        {canAdmin && <div className="mt-2 flex justify-end">
          <Button
            size="sm"
            variant="outline"
            disabled={footer === (s.receiptFooter ?? '')}
            isLoading={saving}
            onClick={() => save({ receiptFooter: footer.trim() })}
          >
            Save footer
          </Button>
        </div>}
      </Panel>
    </div>
  );
}

const PAY_METHODS: Array<{ value: string; label: string; hint: string }> = [
  { value: 'PAYSTACK', label: 'Pay online', hint: 'Card, bank transfer or USSD through Schoolbud. Needs your payout account above.' },
  { value: 'BANK_TRANSFER', label: 'Bank transfer', hint: 'Families pay into your account and upload proof.' },
  { value: 'CASH', label: 'Cash at the school', hint: 'Recorded by the bursar.' },
  { value: 'POS', label: 'POS at the school', hint: 'Recorded by the bursar.' },
  { value: 'REMITA', label: 'Remita', hint: 'Recorded by the bursar.' },
];
const DEFAULT_PAY_METHODS = ['BANK_TRANSFER', 'PAYSTACK', 'CASH'];

/** The ways families are told they can pay. At least one stays on. */
function PaymentMethods({
  methods,
  canAdmin,
  saving,
  onSave,
}: {
  methods: unknown;
  canAdmin: boolean;
  saving: boolean;
  onSave: (next: string[], msg: string) => void;
}) {
  const current = Array.isArray(methods) ? (methods as string[]) : DEFAULT_PAY_METHODS;
  return (
    <Panel title="How families can pay" description="Shown on each family's fees page." bodyClassName="p-0">
      <ul className="divide-y divide-[var(--light-border)]">
        {PAY_METHODS.map((m) => {
          const on = current.includes(m.value);
          const lastOne = on && current.filter((v) => PAY_METHODS.some((x) => x.value === v)).length === 1;
          return (
            <li key={m.value} className="flex items-start gap-3 px-4 py-3">
              <Toggle
                on={on}
                disabled={!canAdmin || saving || lastOne}
                onChange={(v) =>
                  onSave(
                    PAY_METHODS.map((x) => x.value).filter((x) => (x === m.value ? v : current.includes(x))),
                    v ? `${m.label} is on` : `${m.label} is off`,
                  )
                }
              />
              <div>
                <p className="font-medium" style={{ fontSize: 'var(--text-body)' }}>{m.label}</p>
                <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                  {lastOne ? 'Keep at least one way to pay.' : m.hint}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
