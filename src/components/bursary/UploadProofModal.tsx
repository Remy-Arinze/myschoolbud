'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, FileText, ImagePlus, Landmark, Building2, CreditCard, Smartphone, X, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { PaymentChannel, bursaryError, useSubmitPaymentProofMutation } from '@/lib/store/api/bursaryApi';
import { Field, inputCls } from './RecordPaymentModal';
import { naira, localDay, paidAtIso } from './kit';

const METHODS: Array<{ value: PaymentChannel; label: string; icon: typeof Landmark }> = [
  { value: 'BANK_TRANSFER', label: 'Bank transfer', icon: Landmark },
  { value: 'REMITA', label: 'Remita', icon: Building2 },
  { value: 'POS', label: 'POS', icon: CreditCard },
  { value: 'OTHER', label: 'Other', icon: Smartphone },
];
const MAX = 8 * 1024 * 1024;
const today = () => localDay();

export function UploadProofModal({
  isOpen,
  onClose,
  invoices,
  defaultInvoiceId,
  onlineAvailable = false,
  onPayOnline,
}: {
  isOpen: boolean;
  onClose: () => void;
  /** The school takes online payments: point people who haven't paid yet there instead. */
  onlineAvailable?: boolean;
  onPayOnline?: () => void;
  invoices: Array<{ id: string; number: string; title: string; balance: number }>;
  defaultInvoiceId?: string;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [amount, setAmount] = useState('');
  // Prefill with what's owed on the chosen bill until the student types their own amount.
  const [amountTouched, setAmountTouched] = useState(false);
  const [channel, setChannel] = useState<PaymentChannel>('BANK_TRANSFER');
  const [paidAt, setPaidAt] = useState(today());
  const [reference, setReference] = useState('');
  const [invoiceId, setInvoiceId] = useState(defaultInvoiceId ?? '');
  const [sent, setSent] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [submit, { isLoading }] = useSubmitPaymentProofMutation();

  useEffect(() => {
    if (!isOpen) return;
    setFile(null);
    setPreview(null);
    const first = invoices.find((i) => i.id === (defaultInvoiceId ?? invoices[0]?.id));
    setAmount(first && first.balance > 0 ? Math.round(first.balance).toLocaleString('en-NG') : '');
    setAmountTouched(false);
    setReference('');
    setSent(false);
    setPaidAt(today());
    setInvoiceId(defaultInvoiceId ?? invoices[0]?.id ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, defaultInvoiceId]);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const pick = useCallback((f: File | undefined) => {
    if (!f) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(f.type)) {
      toast.error('Use a photo (JPG, PNG, WEBP) or a PDF');
      return;
    }
    if (f.size > MAX) {
      toast.error('That file is over 8 MB');
      return;
    }
    setFile(f);
    setPreview(f.type.startsWith('image/') ? URL.createObjectURL(f) : null);
  }, []);

  const n = Number(amount.replace(/,/g, '')) || 0;
  const valid = !!file && n > 0 && !!paidAt;

  const send = async () => {
    if (!valid || !file) return;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('amount', String(n));
    fd.append('channel', channel);
    fd.append('paidAt', paidAtIso(paidAt));
    if (reference.trim()) fd.append('reference', reference.trim());
    if (invoiceId) fd.append('invoiceId', invoiceId);
    try {
      await submit(fd).unwrap();
      setSent(true);
    } catch (e) {
      toast.error(bursaryError(e, 'Could not send your proof'));
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={sent ? undefined : 'I’ve paid — send proof'} hideHeader={sent} size="lg">
      <AnimatePresence mode="wait" initial={false}>
        {sent ? (
          <motion.div key="sent" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center px-4 py-10 text-center">
            <motion.div initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 15 }} className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-[var(--agora-blue)] text-white shadow-lg shadow-blue-500/30">
              <CheckCircle2 className="h-9 w-9" />
            </motion.div>
            <h3 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>Sent to the bursary</h3>
            <p className="mt-1 max-w-sm text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
              Once they confirm the {naira(n)} reached the school account, your receipt will appear here automatically.
            </p>
            <Button className="mt-6" variant="primary" onClick={onClose}>
              Done
            </Button>
          </motion.div>
        ) : (
          <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-5">
            {onlineAvailable && (
              <div className="flex items-start gap-3 rounded-xl bg-[color-mix(in_srgb,var(--agora-blue)_7%,white)] px-3.5 py-3" style={{ fontSize: 'var(--text-small)' }}>
                <Zap className="mt-0.5 h-4 w-4 shrink-0 text-[var(--agora-blue)]" />
                <p className="flex-1 text-[var(--light-text-secondary)]">
                  <span className="font-semibold text-[var(--light-text-primary)]">Haven&rsquo;t paid yet?</span> Pay by transfer through{' '}
                  <button type="button" onClick={onPayOnline} className="font-semibold text-[var(--agora-blue)] underline-offset-4 hover:underline">
                    Pay online
                  </button>{' '}
                  instead. It&rsquo;s confirmed and receipted straight away, with no proof to send. Use this form for money already paid into the school&rsquo;s account, at the bank or by POS.
                </p>
              </div>
            )}
            {/* Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                pick(e.dataTransfer.files?.[0]);
              }}
              onClick={() => inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
              className={cn(
                // Fixed height: attaching a file mustn't push the fields down while someone is typing.
                'relative h-44 cursor-pointer overflow-hidden rounded-2xl border-2 border-dashed transition',
                drag ? 'border-[var(--agora-blue)] bg-[color-mix(in_srgb,var(--agora-blue)_6%,white)]' : 'border-[var(--light-border)] bg-[var(--light-surface)] hover:border-slate-300',
              )}
            >
              <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
              <AnimatePresence mode="wait">
                {file ? (
                  <motion.div key="file" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative h-full">
                    {preview ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={preview} alt="" className="h-full w-full bg-slate-50 object-contain" />
                    ) : (
                      <div className="flex h-full items-center justify-center gap-3 p-5">
                        <FileText className="h-8 w-8 text-rose-500" />
                        <span className="truncate font-medium" style={{ fontSize: 'var(--text-small)' }}>{file.name}</span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFile(null);
                        setPreview(null);
                      }}
                      className="absolute right-2 top-2 rounded-full bg-white/90 p-1 shadow"
                      aria-label="Remove file"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </motion.div>
                ) : (
                  <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex h-full flex-col items-center justify-center px-6 text-center">
                    <motion.span animate={drag ? { y: -4, scale: 1.08 } : { y: 0, scale: 1 }} className="mb-2 grid h-12 w-12 place-items-center rounded-2xl bg-white text-[var(--agora-blue)] shadow-sm ring-1 ring-[var(--light-border)]">
                      <ImagePlus className="h-6 w-6" />
                    </motion.span>
                    <p className="font-medium" style={{ fontSize: 'var(--text-body)' }}>Add a screenshot or photo of your receipt</p>
                    <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>Transfer screenshot, bank teller or Remita slip · JPG, PNG or PDF up to 8 MB</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {METHODS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setChannel(m.value)}
                  className={cn(
                    'flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 transition',
                    channel === m.value ? 'border-[var(--agora-blue)] bg-[color-mix(in_srgb,var(--agora-blue)_8%,white)] text-[var(--agora-blue)]' : 'border-[var(--light-border)] bg-white text-[var(--light-text-muted)]',
                  )}
                >
                  <m.icon className="h-4 w-4" />
                  <span className="font-medium" style={{ fontSize: 'var(--text-tiny)' }}>{m.label}</span>
                </button>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Amount you paid">
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--light-text-muted)]">₦</span>
                  <input
                    inputMode="decimal"
                    className={cn(inputCls, 'tabular-money pl-7 font-semibold')}
                    value={amount}
                    onChange={(e) => {
                      const v = e.target.value.replace(/[^\d]/g, '');
                      setAmountTouched(true);
                      setAmount(v ? Number(v).toLocaleString('en-NG') : '');
                    }}
                    placeholder="0"
                  />
                </div>
              </Field>
              <Field label="Date paid">
                <input type="date" max={today()} className={inputCls} value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
              </Field>
              <Field label="Reference (optional)" hint="Session ID, RRR or teller number helps the bursary find it faster">
                <input className={inputCls} value={reference} onChange={(e) => setReference(e.target.value)} />
              </Field>
              {invoices.length > 0 && (
                <Field label="For">
                  <select
                    className={inputCls}
                    value={invoiceId}
                    onChange={(e) => {
                      setInvoiceId(e.target.value);
                      const inv = invoices.find((i) => i.id === e.target.value);
                      if (!amountTouched && inv && inv.balance > 0) setAmount(Math.round(inv.balance).toLocaleString('en-NG'));
                    }}
                  >
                    {invoices.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.title} · {naira(i.balance)} left
                      </option>
                    ))}
                    <option value="">Not sure</option>
                  </select>
                </Field>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-[var(--light-border)] pt-4">
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
              <Button variant="primary" onClick={send} isLoading={isLoading} disabled={!valid}>
                Send to bursary
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  );
}
