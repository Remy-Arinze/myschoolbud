'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Lock } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { TransitionLink } from '@/components/ui/PageTransition';
import { naira } from './kit';
import { inputCls } from './RecordPaymentModal';

export interface FinanceGate {
  code: 'FINANCE_UNCLEARED' | 'FINANCE_BLOCKED';
  balance: number;
  openInvoices?: number;
  studentId: string;
  studentName?: string;
}

/** Reads the transfer finance gate out of an RTK error (see TransfersService.checkFinanceGate). */
export function financeGateFrom(err: unknown): Omit<FinanceGate, 'studentId' | 'studentName'> | null {
  const e = (err as { status?: number; data?: { error?: { code?: string; balance?: number; openInvoices?: number } } })?.data?.error;
  if (!e || (e.code !== 'FINANCE_UNCLEARED' && e.code !== 'FINANCE_BLOCKED')) return null;
  return { code: e.code, balance: Number(e.balance ?? 0), openInvoices: e.openInvoices };
}

export function FinanceGateModal({
  gate,
  onClose,
  onContinue,
  isLoading,
}: {
  gate: FinanceGate | null;
  onClose: () => void;
  onContinue: (reason: string) => void;
  isLoading?: boolean;
}) {
  const [reason, setReason] = useState('');
  useEffect(() => setReason(''), [gate?.studentId]);
  const blocked = gate?.code === 'FINANCE_BLOCKED';

  return (
    <Modal isOpen={!!gate} onClose={onClose} size="md" hideHeader>
      {gate && (
        <div className="p-1">
          <motion.div
            initial={{ scale: 0.6, rotate: -8, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 16 }}
            className={`mb-4 grid h-12 w-12 place-items-center rounded-2xl ${blocked ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'}`}
          >
            {blocked ? <Lock className="h-6 w-6" /> : <AlertTriangle className="h-6 w-6" />}
          </motion.div>
          <h3 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>
            {gate.studentName ?? 'This student'} owes {naira(gate.balance)}
          </h3>
          <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
            {blocked
              ? 'Your school requires required fees to be cleared before a transfer code is issued.'
              : 'Required fees are still unpaid. You can continue, but say why — it is recorded for your school only. The receiving school will not see any fee information.'}
          </p>

          {!blocked && (
            <textarea
              autoFocus
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Parent has agreed a payment plan with the bursar"
              className={`${inputCls} mt-4 resize-none`}
            />
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <TransitionLink href={`/dashboard/school/bursary/students/${gate.studentId}`} className="text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-small)' }}>
              View fee account →
            </TransitionLink>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={onClose}>
                {blocked ? 'Close' : 'Cancel'}
              </Button>
              {!blocked && (
                <Button variant="primary" isLoading={isLoading} disabled={reason.trim().length < 5} onClick={() => onContinue(reason.trim())}>
                  Issue code anyway
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
