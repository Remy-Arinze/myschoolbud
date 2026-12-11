'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CalendarClock, CalendarRange, FileClock, Info, Mail, ShieldCheck, TriangleAlert } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type { BillImpact, FeeChange, PriceEffective, PricePreview, PriceSaveOptions } from '@/lib/store/api/bursaryApi';
import { Toggle } from './StructureBuilder';
import { naira } from './kit';
import { inputCls } from './RecordPaymentModal';

/**
 * Review a fee plan edit before it saves: what changed (per fee, per class), when it starts, and
 * — if it changes bills already sent — exactly what happens to them. Defaults to the next bill.
 */
export function PriceChangeSheet({
  open,
  onClose,
  planName,
  preview,
  saving,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  planName: string;
  preview: PricePreview | null;
  saving: boolean;
  onConfirm: (o: PriceSaveOptions) => void;
}) {
  return (
    <Modal isOpen={open} onClose={saving ? () => undefined : onClose} title={`Review changes · ${planName}`} size="2xl">
      {open && preview && <SheetBody preview={preview} saving={saving} onClose={onClose} onConfirm={onConfirm} />}
    </Modal>
  );
}

function SheetBody({ preview, saving, onClose, onConfirm }: { preview: PricePreview; saving: boolean; onClose: () => void; onConfirm: (o: PriceSaveOptions) => void }) {
  const [effective, setEffective] = useState<PriceEffective>('NEXT_BILL');
  const [includePaid, setIncludePaid] = useState(false);
  const [notify, setNotify] = useState(false);
  const [reason, setReason] = useState('');
  const t = preview.timing;
  // A fresh preview starts from the safe default again.
  useEffect(() => setEffective('NEXT_BILL'), [preview]);

  const impact: BillImpact | null = t.now ? (includePaid ? t.now.withPaid : t.now.withoutPaid) : null;
  const pendingBlock = effective === 'NOW' && preview.blockedByPending;
  const label =
    effective === 'NEXT_SESSION'
      ? `Schedule for ${t.nextSession?.label ?? 'next session'}`
      : effective === 'NOW'
        ? preview.needsApproval
          ? 'Send for approval'
          : `Update ${impact?.bills ?? 0} bill${impact?.bills === 1 ? '' : 's'}`
        : `Save · from ${t.nextBill.label}`;

  return (
    <div className="space-y-6">
      {/* 1. What changes */}
      <section>
        <SectionTitle>What changes</SectionTitle>
        <ul className="space-y-2">
          {preview.fees.map((f) => (
            <FeeRow key={f.categoryId} fee={f} />
          ))}
        </ul>
        {preview.otherChanges.length > 0 && (
          <p className="mt-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            Also saving: {preview.otherChanges.join(', ')}.
          </p>
        )}
      </section>

      {/* 2. When */}
      <section>
        <SectionTitle>When does this start?</SectionTitle>
        <div className="space-y-2" role="radiogroup">
          <Choice
            on={effective === 'NEXT_BILL'}
            onPick={() => setEffective('NEXT_BILL')}
            icon={CalendarClock}
            title={`From the next bill · ${cap(t.nextBill.label)}`}
            body="Bills already sent keep their price."
            tag="Default"
          />
          {t.nextSession && (
            <Choice
              on={effective === 'NEXT_SESSION'}
              onPick={() => setEffective('NEXT_SESSION')}
              icon={CalendarRange}
              title={`From next session · ${cap(t.nextSession.label)}`}
              body="Until then, bills use today’s prices. Handy when new fees are agreed before the year ends."
            />
          )}
          <Choice
            on={effective === 'NOW'}
            onPick={() => t.now && setEffective('NOW')}
            disabled={!t.now}
            icon={FileClock}
            title={t.now ? cap(t.now.label) : 'This term’s bills too'}
            body={t.now ? 'Changes bills already sent, with a note on each bill saying why.' : (t.nowBlocked ?? 'Not available for this change.')}
          />
        </div>

        <AnimatePresence initial={false}>
          {effective === 'NOW' && impact && (
            <motion.div
              key="impact"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <Impact impact={impact} preview={preview} includePaid={includePaid} setIncludePaid={setIncludePaid} reason={reason} setReason={setReason} />
            </motion.div>
          )}
        </AnimatePresence>

        {effective === 'NEXT_SESSION' && preview.replacesScheduled && (
          <Note icon={Info}>This replaces the change already scheduled for {preview.replacesScheduled}.</Note>
        )}
        {effective !== 'NEXT_SESSION' && preview.replacesScheduled && (
          <Note icon={Info}>A change is scheduled for {preview.replacesScheduled}; its prices will still take over then.</Note>
        )}
      </section>

      {/* 3. Tell families */}
      <section className="flex items-start justify-between gap-4 rounded-xl border border-[var(--light-border)] p-3">
        <div className="flex items-start gap-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
            <Mail className="h-4 w-4" />
          </span>
          <div>
            <p className="font-medium" style={{ fontSize: 'var(--text-small)' }}>
              Tell families
            </p>
            <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
              {effective === 'NOW'
                ? 'Each student (and guardian, by email) sees what changed on their bill and what they owe now.'
                : 'Students on this plan (and guardians, by email) see the new prices for their class and when they start.'}
            </p>
          </div>
        </div>
        <Toggle on={notify} onChange={setNotify} />
      </section>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--light-border)] pt-4">
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          Back to editing
        </Button>
        <Button
          variant="primary"
          isLoading={saving}
          disabled={pendingBlock || (effective === 'NOW' && !impact?.bills)}
          onClick={() => onConfirm({ effective, includePaid: effective === 'NOW' ? includePaid : undefined, notify, reason: effective === 'NOW' && reason.trim() ? reason.trim() : undefined })}
        >
          {label}
        </Button>
      </div>
    </div>
  );
}

function FeeRow({ fee }: { fee: FeeChange }) {
  const kind = { ADDED: { text: 'New', cls: 'bg-emerald-50 text-emerald-700' }, REMOVED: { text: 'Removed', cls: 'bg-slate-100 text-slate-600' }, CHANGED: null }[fee.kind];
  return (
    <li className="rounded-xl border border-[var(--light-border)] px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold" style={{ fontSize: 'var(--text-small)' }}>
          {fee.name}
        </p>
        {kind && (
          <span className={cn('rounded-full px-2 py-0.5 font-medium', kind.cls)} style={{ fontSize: 'var(--text-tiny)' }}>
            {kind.text}
          </span>
        )}
        {fee.optional && (
          <span className="rounded-full bg-violet-50 px-2 py-0.5 font-medium text-violet-700" style={{ fontSize: 'var(--text-tiny)' }}>
            Optional
          </span>
        )}
      </div>
      {fee.bands.length > 0 && (
        <ul className="mt-1.5 space-y-1">
          {fee.bands.map((b, i) => {
            const diff = b.to - b.from;
            return (
              <li key={i} className="flex flex-wrap items-center gap-x-2 gap-y-0.5" style={{ fontSize: 'var(--text-small)' }}>
                <span className="min-w-0 text-[var(--light-text-muted)]">{b.label}</span>
                <span className="ml-auto flex items-center gap-1.5 tabular-nums">
                  {b.from > 0 && <span className={cn(b.to === 0 && 'line-through decoration-slate-300')}>{naira(b.from)}</span>}
                  {b.from > 0 && b.to > 0 && <ArrowRight className="h-3.5 w-3.5 text-[var(--light-text-muted)]" />}
                  {b.to > 0 && <span className="font-semibold">{naira(b.to)}</span>}
                  {b.from > 0 && b.to > 0 && (
                    <span
                      className={cn('rounded-md px-1.5 py-0.5 font-medium', diff > 0 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700')}
                      style={{ fontSize: 'var(--text-tiny)' }}
                    >
                      {diff > 0 ? '+' : '−'}
                      {naira(Math.abs(diff))}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {fee.optionalChanged && (
        <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          Now {fee.optional ? 'optional' : 'required'} — from the next bill.
        </p>
      )}
    </li>
  );
}

function Impact({
  impact,
  preview,
  includePaid,
  setIncludePaid,
  reason,
  setReason,
}: {
  impact: BillImpact;
  preview: PricePreview;
  includePaid: boolean;
  setIncludePaid: (v: boolean) => void;
  reason: string;
  setReason: (v: string) => void;
}) {
  const other = preview.timing.now!;
  const paidAffected = other.withPaid.paid; // paid-in-full bills that would change if included
  return (
    <div className="mt-3 space-y-3 rounded-xl bg-slate-50 p-3">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Bills that change" value={impact.bills.toLocaleString()} />
        <Stat label="Added to bills" value={impact.up ? `+${naira(impact.up)}` : '—'} />
        <Stat label="Taken off bills" value={impact.down ? `−${naira(impact.down)}` : '—'} />
      </div>
      <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
        {[impact.unpaid && `${impact.unpaid} unpaid`, impact.partial && `${impact.partial} part paid`, impact.paid && `${impact.paid} paid in full`].filter(Boolean).join(' · ') || 'No bills change.'}
      </p>

      {(impact.skippedPaid > 0 || includePaid) && paidAffected > 0 && (
        <div className="flex items-start justify-between gap-4 rounded-lg bg-white p-3 ring-1 ring-[var(--light-border)]">
          <div>
            <p className="font-medium" style={{ fontSize: 'var(--text-small)' }}>
              Also charge students who’ve paid in full
            </p>
            <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
              {includePaid
                ? 'They’ll owe the difference on this term’s bill.'
                : `${other.withoutPaid.skippedPaid} student${other.withoutPaid.skippedPaid === 1 ? '' : 's'} who paid in full are left as they are.`}
            </p>
          </div>
          <Toggle on={includePaid} onChange={setIncludePaid} />
        </div>
      )}

      {impact.credit > 0 && (
        <Note icon={Info}>
          {impact.creditStudents} student{impact.creditStudents === 1 ? ' has' : 's have'} paid more than the new price — {naira(impact.credit)} becomes credit toward their next bill.
        </Note>
      )}

      <label className="block">
        <span className="mb-1 block font-medium" style={{ fontSize: 'var(--text-small)' }}>
          Reason <span className="font-normal text-[var(--light-text-muted)]">(optional, shown on each bill)</span>
        </span>
        <input value={reason} onChange={(e) => setReason(e.target.value.slice(0, 200))} placeholder="e.g. New tuition approved by the board" className={inputCls} />
      </label>

      {preview.blockedByPending ? (
        <Note icon={TriangleAlert} tone="warning">
          A price change for this plan is already waiting for approval. Approve or cancel it first.
        </Note>
      ) : preview.needsApproval ? (
        <Note icon={ShieldCheck}>Changing bills already sent needs the owner or a principal to approve. Nothing changes until they do.</Note>
      ) : null}
    </div>
  );
}

function Choice({
  on,
  onPick,
  icon: Icon,
  title,
  body,
  tag,
  disabled,
}: {
  on: boolean;
  onPick: () => void;
  icon: typeof CalendarClock;
  title: string;
  body: string;
  tag?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      aria-disabled={disabled}
      onClick={() => !disabled && onPick()}
      className={cn(
        'flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors',
        on ? 'border-[var(--agora-blue)] bg-[var(--agora-blue)]/5 ring-1 ring-[var(--agora-blue)]' : 'border-[var(--light-border)] hover:bg-slate-50',
        disabled && 'cursor-not-allowed opacity-60 hover:bg-transparent',
      )}
    >
      <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg', on ? 'bg-[var(--agora-blue)] text-white' : 'bg-slate-100 text-slate-600')}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-medium" style={{ fontSize: 'var(--text-small)' }}>
            {title}
          </span>
          {tag && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600" style={{ fontSize: 'var(--text-tiny)' }}>
              {tag}
            </span>
          )}
        </span>
        <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          {body}
        </span>
      </span>
      <span className={cn('mt-1 grid h-4 w-4 shrink-0 place-items-center rounded-full border-2', on ? 'border-[var(--agora-blue)]' : 'border-slate-300')}>
        {on && <motion.span layoutId="price-choice-dot" className="h-2 w-2 rounded-full bg-[var(--agora-blue)]" />}
      </span>
    </button>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-white px-3 py-2 ring-1 ring-[var(--light-border)]">
      <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
        {label}
      </p>
      <p className="truncate font-semibold tabular-nums" style={{ fontSize: 'var(--text-body)' }}>
        {value}
      </p>
    </div>
  );
}

function Note({ icon: Icon, children, tone }: { icon: typeof Info; children: React.ReactNode; tone?: 'warning' }) {
  return (
    <p
      className={cn('mt-2 flex items-start gap-2 rounded-lg px-3 py-2', tone === 'warning' ? 'bg-amber-50 text-amber-800' : 'bg-blue-50/60 text-slate-700')}
      style={{ fontSize: 'var(--text-tiny)' }}
    >
      <Icon className="mt-px h-3.5 w-3.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-2 font-semibold" style={{ fontSize: 'var(--text-body)' }}>
      {children}
    </h3>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
