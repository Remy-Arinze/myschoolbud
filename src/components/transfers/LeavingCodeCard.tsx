'use client';

import { useState } from 'react';
import { GraduationCap, KeyRound, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { formatDate } from '@/components/bursary/kit';
import { CodeBox, WhatsAppButton } from '@/components/admissions/shared';
import { IssuedLeavingCode, LeavingSchool, useGetMyLeavingCodesQuery, useIssueMyLeavingCodeMutation } from '@/lib/store/api/leavingCodeApi';

/**
 * For a student who graduated or left and is in no school now: the code they give their next school or
 * university, which takes their records with them. Renders nothing for anyone else.
 */
export function LeavingCodeCard({ showEmpty = false }: { showEmpty?: boolean }) {
  const { data, isLoading } = useGetMyLeavingCodesQuery();
  const rows = data?.data ?? [];
  if (isLoading) return showEmpty ? <div className="h-40 animate-pulse rounded-2xl bg-[var(--light-surface)]" /> : null;
  if (!rows.length) {
    return showEmpty ? (
      <div className="rounded-2xl border border-[var(--light-border)] bg-[var(--light-surface)] p-6 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-body)' }}>
        Leaving codes are for students who have graduated or left their school. While you are in a school, ask your school office for a transfer code if you are moving.
      </div>
    ) : null;
  }
  return (
    <div className="space-y-4">
      {rows.map((s) => (
        <One key={s.schoolId} s={s} />
      ))}
    </div>
  );
}

function One({ s }: { s: LeavingSchool }) {
  const [issue, { isLoading }] = useIssueMyLeavingCodeMutation();
  const [blocked, setBlocked] = useState<string | null>(null);
  const [issued, setIssued] = useState<IssuedLeavingCode | null>(null);
  const code = issued ? { tac: issued.tac, expiresAt: issued.expiresAt } : s.code;
  const number = issued?.studentId ?? s.studentNumber;

  const get = async (fresh = false) => {
    try {
      const res = await issue({ schoolId: s.schoolId, fresh }).unwrap();
      setIssued(res.data);
      setBlocked(null);
      toast.success(fresh ? 'New code ready. The old one no longer works.' : 'Your leaving code is ready');
    } catch (e: any) {
      if (e?.data?.error?.code === 'ASK_SCHOOL' || e?.status === 409) setBlocked(e?.data?.message ?? `Please contact ${s.schoolName} to get your code.`);
      else toast.error(e?.data?.message || 'Could not get your code');
    }
  };

  const shareText =
    code &&
    `My leaving code from ${s.schoolName}: ${code.tac}${number ? `\nStudent number: ${number}` : ''}\nGive both to the new school.${code.expiresAt ? ` Valid until ${formatDate(code.expiresAt)}.` : ''}`;

  return (
    <section className="overflow-hidden rounded-2xl border border-[var(--light-border)] bg-[var(--light-surface)]">
      <div className="flex items-start gap-3 border-b border-[var(--light-border)] p-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--agora-blue)_10%,white)] text-[var(--agora-blue)]">
          <GraduationCap className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="font-semibold" style={{ fontSize: 'var(--text-card-title)' }}>
            {s.reason === 'GRADUATED' ? `You graduated from ${s.schoolName}` : `You left ${s.schoolName}`}
          </p>
          <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
            {[s.lastClass, formatDate(s.leftOn)].filter(Boolean).join(' · ')}. Your new school or university enters your leaving code to take you over with
            your records.
          </p>
        </div>
      </div>
      <div className="space-y-4 p-5">
        {blocked ? (
          <p className="rounded-xl bg-amber-50 p-3 text-amber-900" style={{ fontSize: 'var(--text-small)' }}>
            {blocked}
          </p>
        ) : code ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <CodeBox label="Leaving code" value={code.tac} />
              {number && <CodeBox label="Student number" value={number} />}
            </div>
            <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
              {code.expiresAt ? `Works once, until ${formatDate(code.expiresAt)}.` : 'Works once.'} It was also emailed to you and your parents.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {shareText && <WhatsAppButton text={shareText} label="Share on WhatsApp" />}
              <Button variant="outline" size="sm" isLoading={isLoading} onClick={() => get(true)}>
                <RefreshCw className="mr-1.5 h-4 w-4" /> Get a new code
              </Button>
            </div>
          </>
        ) : (
          <Button variant="primary" isLoading={isLoading} onClick={() => get(false)}>
            <KeyRound className="mr-1.5 h-4 w-4" /> Get my leaving code
          </Button>
        )}
      </div>
    </section>
  );
}
