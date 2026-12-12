'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Globe } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Checkbox } from '@/components/ui/Checkbox';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useGetSchoolShowcaseQuery, useUpdateSchoolShowcaseMutation } from '@/lib/store/api/schoolsApi';
import { cn } from '@/lib/utils';

const QUOTE_MAX = 280;

/**
 * Super admin: show a school on the public website (logo band, and its quote if it has one).
 * Off by default. Turning it on asks for confirmation that the school agreed.
 */
export function WebsiteShowcasePanel({ schoolId, schoolName }: { schoolId: string; schoolName: string }) {
  const { data, isLoading } = useGetSchoolShowcaseQuery(schoolId);
  const [save, { isLoading: saving }] = useUpdateSchoolShowcaseMutation();
  const current = data?.data;

  const [enabled, setEnabled] = useState(false);
  const [quote, setQuote] = useState('');
  const [quoteBy, setQuoteBy] = useState('');
  const [order, setOrder] = useState('');
  const [permission, setPermission] = useState(false);

  useEffect(() => {
    if (!current) return;
    setEnabled(current.showcaseOnWebsite);
    setQuote(current.showcaseQuote ?? '');
    setQuoteBy(current.showcaseQuoteBy ?? '');
    setOrder(current.showcaseOrder == null ? '' : String(current.showcaseOrder));
  }, [current]);

  if (isLoading || !current) {
    return (
      <div className="flex justify-center py-16">
        <LoadingSpinner />
      </div>
    );
  }

  const turningOn = enabled && !current.showcaseOnWebsite;
  const needsPermission = turningOn && !current.showcaseConsentAt;
  const quoteMissingName = quote.trim() && !quoteBy.trim();
  const canSave = !(needsPermission && !permission) && !quoteMissingName;

  const handleSave = async () => {
    try {
      const res = await save({
        id: schoolId,
        enabled,
        quote: quote.trim() || null,
        quoteBy: quoteBy.trim() || null,
        order: order.trim() === '' ? null : Math.max(0, parseInt(order, 10) || 0),
      }).unwrap();
      toast.success(res.message || 'Saved');
      setPermission(false);
    } catch (err: any) {
      toast.error(err?.data?.message || 'Couldn’t save. Check the fields and try again.');
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <Globe className="h-6 w-6 text-blue-600 dark:text-blue-400" />
          <CardTitle className="font-bold" style={{ fontSize: 'var(--text-section-title)' }}>
            Public website
          </CardTitle>
        </div>
        <p className="mt-2 text-light-text-secondary dark:text-dark-text-secondary" style={{ fontSize: 'var(--text-body)' }}>
          Shown schools appear on the home page with their name, logo and town. A quote, if added, can appear as a testimonial.
        </p>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="flex items-start justify-between gap-6 rounded-xl border border-[var(--light-border)] p-4 dark:border-[var(--dark-border)]">
          <div>
            <p className="font-semibold text-light-text-primary dark:text-dark-text-primary" style={{ fontSize: 'var(--text-card-title)' }}>
              Show {schoolName} on the website
            </p>
            <p className="mt-1" style={{ fontSize: 'var(--text-small)' }}>
              {current.showcaseConsentAt
                ? `Permission recorded ${new Date(current.showcaseConsentAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}.`
                : 'Only turn this on once the school has agreed.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label={`Show ${schoolName} on the website`}
            onClick={() => setEnabled((v) => !v)}
            className={cn('relative mt-1 h-5 w-9 shrink-0 rounded-full transition-colors', enabled ? 'bg-[var(--agora-blue)]' : 'bg-slate-300 dark:bg-slate-600')}
          >
            <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all', enabled ? 'left-[18px]' : 'left-0.5')} />
          </button>
        </div>

        {needsPermission && (
          <label className="flex items-start gap-3 rounded-xl bg-amber-50 p-4 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200" style={{ fontSize: 'var(--text-body)' }}>
            <Checkbox checked={permission} onCheckedChange={setPermission} className="mt-0.5" />
            <span>{schoolName} has given us permission to show its name and logo on the Schoolbud website.</span>
          </label>
        )}

        <div className="grid gap-4 md:grid-cols-[1fr_220px]">
          <div>
            <Textarea
              label="Quote (optional)"
              value={quote}
              maxLength={QUOTE_MAX}
              rows={3}
              placeholder="In the school’s own words, e.g. what changed after they started using Schoolbud"
              onChange={(e) => setQuote(e.target.value)}
            />
            <p className="mt-1 text-right" style={{ fontSize: 'var(--text-tiny)' }}>
              {quote.length}/{QUOTE_MAX}
            </p>
          </div>
          <div className="space-y-4">
            <Input
              label="Said by"
              value={quoteBy}
              maxLength={80}
              placeholder="Name, role"
              error={quoteMissingName ? 'Add who said it' : undefined}
              onChange={(e) => setQuoteBy(e.target.value)}
            />
            <Input
              label="Position on the page"
              type="number"
              min={0}
              value={order}
              placeholder="Any"
              helperText="Lower numbers show first"
              onChange={(e) => setOrder(e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end">
          <Button variant="primary" onClick={handleSave} disabled={!canSave || saving}>
            {saving ? 'Saving…' : 'Save website settings'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
