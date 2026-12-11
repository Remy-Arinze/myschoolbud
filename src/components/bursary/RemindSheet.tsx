'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { PocketDetail, PocketRoster, RemindWho, bursaryError, useRemindPocketMutation } from '@/lib/store/api/bursaryApi';
import { MessageEditor, MessagePreview, fillMessage } from '@/components/bursary/reminders';

const SUGGESTION = 'Hello {student}, this is a friendly reminder that {amount} for {fee} is due {due}. Please pay as soon as you can. Thank you.';

const WHO: Array<{ value: RemindWho; label: string; count: (c: PocketRoster['statusCounts']) => number }> = [
  { value: 'OWING', label: 'Everyone who owes', count: (c) => c.UNPAID + c.PARTIAL },
  { value: 'OVERDUE', label: 'Overdue only', count: (c) => c.OVERDUE },
  { value: 'UNPAID', label: 'Not paid at all', count: (c) => c.UNPAID },
  { value: 'PARTIAL', label: 'Part paid', count: (c) => c.PARTIAL },
];

/** "Remind now": message everyone who still owes on this fee plan, in the bursar's words. */
export function RemindSheet({ open, onClose, pocket, counts }: { open: boolean; onClose: () => void; pocket: PocketDetail; counts: PocketRoster['statusCounts'] | null }) {
  return (
    <Modal isOpen={open} onClose={onClose} title={`Remind families · ${pocket.name}`} size="2xl">
      {open && <RemindForm pocket={pocket} counts={counts} onDone={onClose} />}
    </Modal>
  );
}

function RemindForm({ pocket, counts, onDone }: { pocket: PocketDetail; counts: PocketRoster['statusCounts'] | null; onDone: () => void }) {
  const [who, setWho] = useState<RemindWho>('OWING');
  const [message, setMessage] = useState(SUGGESTION);
  const [remind, { isLoading }] = useRemindPocketMutation();
  const [sent, setSent] = useState<number | null>(null);
  const count = counts ? WHO.find((w) => w.value === who)!.count(counts) : null;
  const wording = message.trim() || 'Just a reminder: {amount} for {fee} is due {due}.';

  const send = async () => {
    try {
      const r = (await remind({ id: pocket.id, who, message: message.trim() || null }).unwrap()).data;
      if (!r.students) {
        toast('Nobody in that group owes anything right now.');
        return;
      }
      setSent(r.reached);
      setTimeout(onDone, 1600);
    } catch (e) {
      toast.error(bursaryError(e, 'Could not send reminders'));
    }
  };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {sent !== null ? (
        <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center py-10 text-center">
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }} className="grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-7 w-7" />
          </motion.span>
          <p className="mt-4 font-semibold" style={{ fontSize: 'var(--text-section-title)' }}>
            Reminder on its way to {sent.toLocaleString()} famil{sent === 1 ? 'y' : 'ies'}
          </p>
          <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
            Inbox now; emails go out over the next few minutes.
          </p>
        </motion.div>
      ) : (
        <motion.div key="form" exit={{ opacity: 0 }} className="grid gap-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="space-y-5">
            <div>
              <p className="mb-1.5 font-medium" style={{ fontSize: 'var(--text-small)' }}>
                Who
              </p>
              <div className="flex flex-wrap gap-2">
                {WHO.map((w) => {
                  const n = counts ? w.count(counts) : null;
                  const on = who === w.value;
                  return (
                    <button
                      key={w.value}
                      type="button"
                      disabled={n === 0}
                      onClick={() => setWho(w.value)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium transition active:scale-95 disabled:opacity-40',
                        on ? 'border-[var(--agora-blue)] bg-[var(--agora-blue)] text-white' : 'border-[var(--light-border)] bg-white hover:border-slate-300',
                      )}
                      style={{ fontSize: 'var(--text-small)' }}
                    >
                      {w.label}
                      {n !== null && <span className={cn('rounded-full px-1.5 tabular-nums', on ? 'bg-white/25' : 'bg-slate-100')}>{n}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <p className="mb-1.5 font-medium" style={{ fontSize: 'var(--text-small)' }}>
                Message
              </p>
              <MessageEditor value={message} onChange={setMessage} placeholder="Just a reminder: {amount} for {fee} is due {due}." autoFocus />
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <MessagePreview title={`Reminder: ${pocket.name}`} body={fillMessage(wording, { student: 'Ada', amount: '₦185,000', due: 'Friday, 11 December', fee: pocket.name, school: 'your school' })} />
            <p className="px-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
              Each family sees their own name, balance and due date. Anyone fully paid is skipped.
            </p>
            <div className="mt-auto flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={onDone}>
                Cancel
              </Button>
              <Button variant="primary" onClick={send} isLoading={isLoading} disabled={count === 0}>
                <Send className="mr-1.5 h-4 w-4" />
                {count === null ? 'Send reminder' : `Send to ${count.toLocaleString()} famil${count === 1 ? 'y' : 'ies'}`}
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
