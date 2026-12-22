'use client';

import { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { ShieldCheck } from 'lucide-react';
import { useGetDowngradePreviewQuery, useDowngradeToFreeMutation } from '@/lib/store/api/subscriptionsApi';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { useCurrentAdminPermissions } from '@/hooks/usePermissions';

const card = 'rounded-2xl border border-light-border bg-light-card p-5 dark:border-dark-border dark:bg-dark-surface';
const muted = 'text-light-text-secondary dark:text-dark-text-secondary';
const strong = 'text-light-text-primary dark:text-dark-text-primary';

/**
 * The principal moves the school to Free instead of renewing. Nobody loses access: students,
 * teachers and staff keep signing in. Only the paid extras stop, admins beyond Free's seats
 * become view-only, and while the school is over Free's limits it can't grow or start a new term.
 */
export default function DowngradeToFreePage() {
  const { isPrincipal, isLoading: isLoadingAuth } = useCurrentAdminPermissions();
  const { data, isLoading, error, refetch } = useGetDowngradePreviewQuery(undefined, { skip: !isPrincipal });
  const preview = data?.data;
  const [confirmed, setConfirmed] = useState(false);
  const [downgrade, { isLoading: submitting }] = useDowngradeToFreeMutation();

  const runDowngrade = async () => {
    try {
      await downgrade({ keepEnrollmentIds: [] }).unwrap();
      toast.success('You are now on the Free plan');
      window.location.href = '/dashboard/school/subscription';
    } catch (e) {
      const message = (e as { data?: { message?: string } })?.data?.message;
      toast.error(message || 'Could not move to the Free plan. Try again.');
    }
  };

  if (isLoadingAuth || isLoading) {
    return <div className={`p-8 text-center ${muted}`}>Loading…</div>;
  }

  if (!isPrincipal) {
    return (
      <div className="mx-auto max-w-lg space-y-4 p-8 text-center">
        <ShieldCheck className="mx-auto h-12 w-12 text-light-text-muted dark:text-dark-text-muted" />
        <h1 className={`text-xl font-semibold ${strong}`}>Only school leaders can do this</h1>
        <p className={`text-sm ${muted}`}>Ask the owner, principal or head teacher to choose the school&apos;s plan.</p>
        <Link href="/dashboard/school" className="text-sm font-medium text-blue-600 hover:underline">
          Back to dashboard
        </Link>
      </div>
    );
  }

  if (error || !preview) {
    return (
      <div className="mx-auto max-w-lg space-y-4 p-8">
        <p className={strong}>
          Moving to Free opens once your paid plan and its grace time have ended. Until then you keep everything you
          paid for.
        </p>
        <div className="flex gap-2">
          <Link
            href="/dashboard/school/subscription"
            className="inline-flex items-center rounded-lg border border-light-border px-4 py-2 text-sm font-medium dark:border-dark-border"
          >
            Back to plan & billing
          </Link>
          <Button variant="ghost" onClick={() => refetch()}>
            Check again
          </Button>
        </div>
      </div>
    );
  }

  const viewOnly = preview.adminsToViewOnly ?? [];
  const over = !!preview.overFreeLimits;
  return (
    <div className="mx-auto max-w-3xl space-y-5 p-6">
      <div>
        <h1 className={`text-xl font-semibold ${strong}`}>Move to the Free plan</h1>
        <p className={`mt-1 text-sm ${muted}`}>
          Everyone keeps signing in and nothing is deleted. Renew any time and everything comes back at once.
        </p>
      </div>

      <section className={card}>
        <h2 className={`font-semibold ${strong}`}>What changes</h2>
        <ul className={`mt-3 list-disc space-y-2 pl-5 text-sm ${muted}`}>
          <li>Lois, Insights, auto-arrange and Bursary&apos;s extras switch off. Fee collection keeps running.</li>
          <li>
            Free covers <span className={strong}>{preview.freeMaxStudents}</span> students and{' '}
            <span className={strong}>{preview.freeMaxTeachers}</span> teachers. You have{' '}
            <span className={strong}>{preview.operationalStudentCount}</span> students
            {preview.teacherCount != null ? (
              <>
                {' '}and <span className={strong}>{preview.teacherCount}</span> teachers
              </>
            ) : null}
            .{' '}
            {over
              ? 'Everyone stays, but you can’t add students or staff, or start a new term, until you renew.'
              : 'Everyone fits.'}
          </li>
          <li>
            Free has <span className={strong}>{preview.freeMaxAdmins}</span> admin seats; principals and the owner always keep
            theirs.{' '}
            {viewOnly.length
              ? `${viewOnly.length === 1 ? 'This admin' : 'These admins'} can still look things up but not make changes:`
              : 'All your admins fit.'}
          </li>
        </ul>
        {viewOnly.length > 0 && (
          <ul className="mt-3 divide-y divide-light-border rounded-xl border border-light-border text-sm dark:divide-dark-border dark:border-dark-border">
            {viewOnly.map((a) => (
              <li key={a.id} className="flex items-center justify-between px-3 py-2">
                <span className={strong}>{a.name || 'Admin'}</span>
                <span className={`text-xs ${muted}`}>{a.role}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={card}>
        <label className={`flex items-start gap-2 text-sm ${muted}`}>
          <Checkbox checked={confirmed} onCheckedChange={(v) => setConfirmed(!!v)} />
          <span>I understand Lois and the paid extras stop until we renew.</span>
        </label>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button disabled={!confirmed || submitting} onClick={runDowngrade}>
            {submitting ? 'Moving to Free…' : 'Move to Free'}
          </Button>
          <Link href="/dashboard/school/subscription#pricing-plans" className="text-sm font-medium text-blue-600 hover:underline">
            Renew instead
          </Link>
        </div>
      </section>
    </div>
  );
}
