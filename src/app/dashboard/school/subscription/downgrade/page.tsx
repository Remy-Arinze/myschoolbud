'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Search, ShieldCheck, Users } from 'lucide-react';
import {
  useGetDowngradePreviewQuery,
  useDowngradeToFreeMutation,
  type DowngradePreviewEnrollmentDto,
} from '@/lib/store/api/subscriptionsApi';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { useCurrentAdminPermissions } from '@/hooks/usePermissions';

const card = 'rounded-2xl border border-light-border bg-light-card p-5 dark:border-dark-border dark:bg-dark-surface';
const muted = 'text-light-text-secondary dark:text-dark-text-secondary';
const strong = 'text-light-text-primary dark:text-dark-text-primary';

export default function DowngradeToFreePage() {
  const { isPrincipal, isLoading: isLoadingAuth } = useCurrentAdminPermissions();
  const { data, isLoading, error, refetch } = useGetDowngradePreviewQuery(undefined, { skip: !isPrincipal });
  const preview = data?.data;
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [downgrade, { isLoading: submitting }] = useDowngradeToFreeMutation();

  const pickExactly = preview?.pickExactly ?? 0;
  const requiresPick = preview?.requiresStudentPick ?? false;
  const room = pickExactly - selected.size;

  // Students grouped by class, classes in name order, students by name
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const byClass = new Map<string, DowngradePreviewEnrollmentDto[]>();
    for (const e of preview?.enrollments ?? []) {
      if (q && !e.name.toLowerCase().includes(q) && !(e.publicId ?? '').toLowerCase().includes(q)) continue;
      const key = e.className || 'No class';
      byClass.set(key, [...(byClass.get(key) ?? []), e]);
    }
    return [...byClass.entries()]
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
      .map(([name, list]) => ({ name, list: list.sort((a, b) => a.name.localeCompare(b.name)) }));
  }, [preview?.enrollments, query]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < pickExactly) next.add(id);
      return next;
    });

  const toggleClass = (list: DowngradePreviewEnrollmentDto[]) =>
    setSelected((prev) => {
      const next = new Set(prev);
      const allIn = list.every((e) => next.has(e.enrollmentId));
      if (allIn) list.forEach((e) => next.delete(e.enrollmentId));
      else {
        for (const e of list) {
          if (next.size >= pickExactly) break;
          next.add(e.enrollmentId);
        }
      }
      return next;
    });

  const ready = (!requiresPick || selected.size === pickExactly) && confirmed;

  const runDowngrade = async () => {
    try {
      await downgrade({ keepEnrollmentIds: requiresPick ? Array.from(selected) : [] }).unwrap();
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

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-6">
      <div>
        <h1 className={`text-xl font-semibold ${strong}`}>Move to the Free plan</h1>
        <p className={`mt-1 text-sm ${muted}`}>
          Nothing is deleted. Anyone who can&apos;t stay active on Free gets their access back the moment you upgrade
          again.
        </p>
      </div>

      <section className={card}>
        <h2 className={`font-semibold ${strong}`}>What changes</h2>
        <ul className={`mt-3 space-y-2 text-sm ${muted}`}>
          <li>
            Students: you have <span className={strong}>{preview.operationalStudentCount}</span>, Free allows{' '}
            <span className={strong}>{preview.freeMaxStudents}</span>.{' '}
            {requiresPick
              ? `Choose ${pickExactly} to stay active below. The other ${preview.studentsToLockIfNoSelection} can't sign in until you upgrade.`
              : 'Everyone stays active.'}
          </li>
          <li>
            Staff: Free allows {preview.freeMaxTeachers} teachers and {preview.freeMaxAdmins} admins.{' '}
            {preview.staffToPause.length === 0
              ? 'All your staff stay active.'
              : `${preview.staffToPause.length} of your most recently added staff will be paused.`}
          </li>
          <li>Schoolbud AI switches off. Unused credits wait for you if you upgrade again.</li>
        </ul>
        {preview.staffToPause.length > 0 && (
          <div className="mt-4">
            <p className={`text-xs font-medium uppercase tracking-wide ${muted}`}>Staff who will be paused</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {preview.staffToPause.map((s) => (
                <span
                  key={s.id}
                  className="rounded-full border border-light-border bg-light-bg px-2.5 py-1 text-xs dark:border-dark-border dark:bg-dark-bg"
                >
                  {s.name} <span className={muted}>· {s.role}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {requiresPick && (
        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className={`font-semibold ${strong}`}>Students who stay active</h2>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${
                room === 0
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400'
                  : 'bg-light-bg text-light-text-secondary dark:bg-dark-bg dark:text-dark-text-secondary'
              }`}
            >
              {selected.size} of {pickExactly} chosen
            </span>
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-light-border px-3 py-2 dark:border-dark-border">
            <Search className="h-4 w-4 text-light-text-muted dark:text-dark-text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or ID"
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>
          {selected.size > 0 && (
            <button type="button" onClick={() => setSelected(new Set())} className="mt-2 text-xs font-medium text-blue-600 hover:underline">
              Clear choices
            </button>
          )}
          <div className="mt-3 max-h-[28rem] space-y-3 overflow-y-auto pr-1">
            {groups.length === 0 && <p className={`py-6 text-center text-sm ${muted}`}>No students match.</p>}
            {groups.map(({ name, list }) => {
              const inClass = list.filter((e) => selected.has(e.enrollmentId)).length;
              const all = inClass === list.length;
              return (
                <div key={name} className="rounded-xl border border-light-border dark:border-dark-border">
                  <div className="flex items-center justify-between gap-3 border-b border-light-border px-3 py-2 dark:border-dark-border">
                    <span className={`flex items-center gap-2 text-sm font-medium ${strong}`}>
                      <Users className="h-4 w-4 text-light-text-muted dark:text-dark-text-muted" />
                      {name}
                      <span className={`text-xs font-normal ${muted}`}>
                        {inClass}/{list.length}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleClass(list)}
                      disabled={!all && room === 0}
                      className="text-xs font-medium text-blue-600 hover:underline disabled:cursor-not-allowed disabled:text-light-text-muted disabled:no-underline"
                    >
                      {all ? 'Remove class' : room < list.length - inClass ? `Add ${room} more` : 'Keep whole class'}
                    </button>
                  </div>
                  <div className="divide-y divide-light-border dark:divide-dark-border">
                    {list.map((e) => {
                      const on = selected.has(e.enrollmentId);
                      return (
                        <label
                          key={e.enrollmentId}
                          className={`flex items-center gap-3 px-3 py-2 text-sm ${!on && room === 0 ? 'opacity-50' : 'cursor-pointer'}`}
                        >
                          <Checkbox checked={on} disabled={!on && room === 0} onCheckedChange={() => toggle(e.enrollmentId)} />
                          <span className={`flex-1 ${strong}`}>{e.name}</span>
                          {e.publicId && <span className={`text-xs ${muted}`}>{e.publicId}</span>}
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className={card}>
        <label className={`flex items-start gap-2 text-sm ${muted}`}>
          <Checkbox checked={confirmed} onCheckedChange={(v) => setConfirmed(!!v)} />
          <span>
            I understand that {requiresPick ? 'students not chosen and ' : ''}the paused staff above lose access until we
            upgrade again.
          </span>
        </label>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button disabled={!ready || submitting} onClick={runDowngrade}>
            {submitting ? 'Moving to Free…' : 'Move to Free'}
          </Button>
          <Link href="/dashboard/school/subscription#pricing-plans" className="text-sm font-medium text-blue-600 hover:underline">
            Renew instead
          </Link>
          {requiresPick && room > 0 && <span className={`text-xs ${muted}`}>Choose {room} more student{room === 1 ? '' : 's'} first.</span>}
        </div>
      </section>
    </div>
  );
}
