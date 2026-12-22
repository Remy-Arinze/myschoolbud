'use client';

import { CreditCard } from 'lucide-react';
import toast from 'react-hot-toast';
import { useRemoveSavedCardMutation, useSetAutoRenewMutation } from '@/lib/store/api/paymentsApi';
import type { SubscriptionBillingSummaryDto } from '@/lib/store/api/subscriptionsApi';
import { cn } from '@/lib/utils';

function errorText(e: unknown, fallback: string) {
  return (e as { data?: { message?: string } })?.data?.message || fallback;
}

/** The saved card and the auto-renew switch, inside the current-plan card. */
export function AutoRenewPanel({ billing, perTerm, compact }: { billing?: SubscriptionBillingSummaryDto; perTerm?: boolean; compact?: boolean }) {
  const [setAutoRenew, { isLoading: switching }] = useSetAutoRenewMutation();
  const [removeCard, { isLoading: removing }] = useRemoveSavedCardMutation();
  const card = billing?.card;
  const on = !!billing?.autoRenew;

  const toggle = async () => {
    try {
      await setAutoRenew({ enabled: !on }).unwrap();
      toast.success(on ? 'Auto-renew is off. Renew by hand when the plan ends.' : 'Auto-renew is on');
    } catch (e) {
      toast.error(errorText(e, 'Could not change auto-renew'));
    }
  };

  const remove = async () => {
    try {
      await removeCard().unwrap();
      toast.success('Card removed. Auto-renew is off.');
    } catch (e) {
      toast.error(errorText(e, 'Could not remove the card'));
    }
  };

  if (!card && compact) {
    return (
      <p className="text-light-text-muted dark:text-dark-text-muted" style={{ fontSize: 'var(--text-small)' }}>
        Auto-pay is off. {perTerm ? 'Tick “Save my card” when you pay a term bill to turn it on.' : 'Tick “Renew automatically” when you pay by card to turn it on.'}
      </p>
    );
  }

  if (!card) {
    return (
      <div className="mb-6 rounded-xl border border-light-border p-3 dark:border-dark-border">
        <p className="font-medium text-light-text-primary dark:text-dark-text-primary" style={{ fontSize: 'var(--text-small)' }}>
          Auto-renew is off
        </p>
        <p className="mt-0.5 text-light-text-secondary dark:text-dark-text-secondary" style={{ fontSize: 'var(--text-small)' }}>
          {perTerm
            ? <>Pay a term bill by card with &ldquo;Save my card&rdquo; ticked and we&apos;ll pay later bills on their due date.</>
            : <>Pay by card with &ldquo;Renew automatically&rdquo; ticked and we&apos;ll renew your plan for you.</>}
        </p>
      </div>
    );
  }

  return (
    <div className="mb-6 rounded-xl border border-light-border p-3 dark:border-dark-border">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <CreditCard className="h-4 w-4 shrink-0 text-light-text-muted dark:text-dark-text-muted" />
          <div className="min-w-0">
            <p className="truncate font-medium text-light-text-primary dark:text-dark-text-primary" style={{ fontSize: 'var(--text-small)' }}>
              {card.brand ? `${card.brand.toUpperCase()} ` : ''}•••• {card.last4}
            </p>
            <p className="text-light-text-muted dark:text-dark-text-muted" style={{ fontSize: 'var(--text-small)' }}>
              {[card.bank, card.expMonth && card.expYear ? `expires ${card.expMonth}/${card.expYear.slice(-2)}` : null].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Auto-renew"
          disabled={switching}
          onClick={toggle}
          className={cn(
            'relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60',
            on ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-600',
          )}
        >
          <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all', on ? 'left-[22px]' : 'left-0.5')} />
        </button>
      </div>
      <p className="mt-2 text-light-text-secondary dark:text-dark-text-secondary" style={{ fontSize: 'var(--text-small)' }}>
        {on
          ? perTerm
            ? 'We pay each term bill with this card on its due date, and email you before each charge.'
            : `Renews automatically every ${billing?.billingYearly ? 'year' : 'month'}. We email you before each charge.`
          : perTerm
            ? 'Auto-pay is off. Pay each term bill by hand before its due date.'
            : 'Auto-renew is off. Renew by hand when the plan ends.'}
      </p>
      {!!billing?.autoChargeFailures && on && (
        <p className="mt-1 font-medium text-amber-700 dark:text-amber-400" style={{ fontSize: 'var(--text-small)' }}>
          The last charge on this card didn&apos;t go through. Renew below with another card to keep going.
        </p>
      )}
      <button
        type="button"
        onClick={remove}
        disabled={removing}
        className="mt-2 font-medium text-light-text-secondary hover:text-red-600 hover:underline disabled:opacity-60 dark:text-dark-text-secondary"
        style={{ fontSize: 'var(--text-small)' }}
      >
        {removing ? 'Removing…' : 'Remove card'}
      </button>
    </div>
  );
}
