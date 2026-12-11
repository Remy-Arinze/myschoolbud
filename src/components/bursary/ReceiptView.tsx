'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import QRCode from 'qrcode';
import { Check, Copy, Printer, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import type { Receipt } from '@/lib/store/api/bursaryApi';
import { formatDate, naira } from './kit';

export function ReceiptView({ r }: { r: Receipt }) {
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const verifyUrl = typeof window !== 'undefined' ? `${window.location.origin}/verify/receipt/${r.verifyCode}` : '';

  useEffect(() => {
    if (!verifyUrl) return;
    QRCode.toDataURL(verifyUrl, { margin: 0, width: 220, color: { dark: '#02173D', light: '#ffffff' } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [verifyUrl]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopied(true);
      toast.success('Verification link copied');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Could not copy');
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="no-print mb-4 flex flex-wrap justify-end gap-2">
        <Button variant="outline" size="sm" onClick={copy}>
          {copied ? <Check className="mr-1 h-4 w-4" /> : <Copy className="mr-1 h-4 w-4" />} Verification link
        </Button>
        <Button variant="primary" size="sm" onClick={() => window.print()}>
          <Printer className="mr-1 h-4 w-4" /> Print / save PDF
        </Button>
      </div>

      <motion.article
        initial={{ opacity: 0, y: 16, rotateX: 6 }}
        animate={{ opacity: 1, y: 0, rotateX: 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformPerspective: 1200 }}
        className="print-area relative overflow-hidden rounded-2xl border border-[var(--light-border)] bg-white shadow-[0_20px_60px_rgba(2,23,61,0.10)]"
      >
        {/* perforated top edge */}
        <div className="h-2 bg-[radial-gradient(circle_at_6px_-2px,transparent_5px,var(--agora-blue)_5.5px)] bg-[length:12px_8px]" />

        {r.voided && (
          <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
            <span className="-rotate-12 rounded-xl border-4 border-rose-500/70 px-6 py-2 text-5xl font-black tracking-widest text-rose-500/70">VOID</span>
          </div>
        )}

        <div className="p-6 sm:p-8">
          <header className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              {r.school.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.school.logo} alt="" className="h-12 w-12 rounded-lg object-contain" />
              ) : (
                <span className="grid h-12 w-12 place-items-center rounded-lg bg-[var(--agora-blue)] text-lg font-bold text-white">{r.school.name[0]}</span>
              )}
              <div>
                <h2 className="font-semibold leading-tight" style={{ fontSize: '1.05rem', fontFamily: 'var(--font-heading)' }}>{r.school.name}</h2>
                <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                  {[r.school.address, r.school.phone, r.school.email].filter(Boolean).join(' · ')}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="font-semibold uppercase tracking-widest text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-tiny)' }}>Receipt</p>
              <p className="tabular-money font-semibold" style={{ fontSize: 'var(--text-body)' }}>{r.number}</p>
              <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{formatDate(r.issuedAt, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            </div>
          </header>

          <div className="my-6 rounded-xl bg-[var(--light-surface)] p-5 text-center">
            <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>Amount received</p>
            <p className="tabular-money mt-1 text-4xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>{naira(r.amount)}</p>
            <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
              from <strong className="text-[var(--light-text-primary)]">{r.student.name}</strong>
              {r.student.className && ` · ${r.student.className}`}
              {r.student.publicId && ` · ${r.student.publicId}`}
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4" style={{ fontSize: 'var(--text-small)' }}>
            <Meta label="Paid on" value={formatDate(r.payment.paidAt)} />
            <Meta label="Method" value={r.payment.channelLabel} />
            <Meta label="Reference" value={r.payment.reference ?? '—'} />
            <Meta label="Paid by" value={r.payment.payerName ?? r.student.name} />
          </dl>

          <table className="mt-6 w-full" style={{ fontSize: 'var(--text-small)' }}>
            <thead>
              <tr className="border-b border-[var(--light-border)] text-left text-[var(--light-text-muted)]">
                <th className="py-2 font-medium">For</th>
                <th className="py-2 font-medium">Invoice</th>
                <th className="py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {r.lines.map((l, i) => (
                <tr key={i} className="border-b border-dashed border-[var(--light-border)]">
                  <td className="py-2">{l.description}</td>
                  <td className="py-2 text-[var(--light-text-muted)]">{l.invoiceNumber}</td>
                  <td className="tabular-money py-2 text-right">{naira(l.amount)}</td>
                </tr>
              ))}
              {r.unallocated > 0 && (
                <tr className="border-b border-dashed border-[var(--light-border)]">
                  <td className="py-2" colSpan={2}>Credit on account</td>
                  <td className="tabular-money py-2 text-right">{naira(r.unallocated)}</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2} className="pt-3 font-semibold">Total</td>
                <td className="tabular-money pt-3 text-right font-semibold">{naira(r.amount)}</td>
              </tr>
              <tr>
                <td colSpan={2} className="pt-1 text-[var(--light-text-muted)]">Balance after this payment</td>
                <td className="tabular-money pt-1 text-right text-[var(--light-text-muted)]">{naira(Math.max(0, r.balanceAfter))}</td>
              </tr>
            </tfoot>
          </table>

          <footer className="mt-8 flex items-end justify-between gap-6 border-t border-[var(--light-border)] pt-5">
            <div className="max-w-xs">
              <p className="flex items-center gap-1.5 font-medium" style={{ fontSize: 'var(--text-small)' }}>
                <ShieldCheck className="h-4 w-4 text-emerald-600" /> Verify this receipt
              </p>
              <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                Scan the code to confirm this receipt is genuine with Schoolbud. Code:{' '}
                <span className="font-mono font-semibold text-[var(--light-text-primary)]">{r.verifyCode}</span>
                {r.school.footer && <><br />{r.school.footer}</>}
              </p>
              {r.voided && r.voidReason && <p className="mt-2 text-rose-600" style={{ fontSize: 'var(--text-tiny)' }}>Voided: {r.voidReason}</p>}
            </div>
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt="Verification QR code" className="h-24 w-24" />
            ) : (
              <div className="h-24 w-24 animate-pulse rounded bg-[var(--light-card)]" />
            )}
          </footer>
          <p className="mt-4 text-center text-[var(--light-text-muted)]" style={{ fontSize: '10px' }}>Issued with Schoolbud</p>
        </div>
      </motion.article>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{label}</dt>
      <dd className="truncate font-medium">{value}</dd>
    </div>
  );
}
