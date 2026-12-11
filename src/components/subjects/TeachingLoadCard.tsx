'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useGetTeachingBoardQuery, type TeachingBoard } from '@/lib/store/api/schoolAdminApi';

/** One plain sentence about teaching load, most important first. Shared with the board's card. */
export function loadSummary(board: TeachingBoard) {
  const a = board.analysis;
  const name = (id: string) => board.teachers.find((t) => t.id === id)?.name ?? 'A teacher';
  const over = a.teachers.filter((t) => t.state === 'OVER');
  const parts: string[] = [];
  if (over.length)
    parts.push(over.length === 1 ? `${name(over[0].teacherId)} has more lessons than their weekly limit` : `${over.length} teachers have more lessons than their weekly limit`);
  if (a.summary.teachersNeeded)
    parts.push(`about ${a.summary.teachersNeeded} more teacher${a.summary.teachersNeeded === 1 ? '' : 's'} needed to cover every lesson`);
  else if (a.gaps.length) parts.push(`${a.gaps.length} subject${a.gaps.length === 1 ? '' : 's'} short of teachers`);
  const text = parts.join(', and ');
  return {
    tone: (over.length ? 'red' : parts.length ? 'amber' : 'green') as 'red' | 'amber' | 'green',
    sentence: parts.length ? text.charAt(0).toUpperCase() + text.slice(1) + '.' : 'Every teacher is within their weekly limit.',
  };
}

/** Dashboard card: where teaching load stands, with a way into Who teaches. Secondary only. */
export function TeachingLoadCard({ schoolId, schoolType }: { schoolId: string; schoolType: string | null | undefined }) {
  const secondary = schoolType === 'SECONDARY';
  const { data } = useGetTeachingBoardQuery({ schoolId, schoolType: 'SECONDARY' }, { skip: !schoolId || !secondary });
  const board = data?.data;
  if (!secondary || !board || board.teachers.length === 0 || board.plan.length === 0) return null;
  const { tone, sentence } = loadSummary(board);
  const s = board.analysis.summary;
  const stats = [
    { label: 'Too many lessons', value: s.over },
    { label: 'Nearly full', value: s.nearFull },
    { label: 'Free time', value: s.under },
    { label: 'Lessons with no teacher', value: s.unstaffedLessons },
  ];
  return (
    <section className="rounded-3xl border border-light-border bg-white p-5 dark:border-white/10 dark:bg-dark-surface">
      <div className="flex items-start gap-3">
        <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', tone === 'red' ? 'bg-red-500' : tone === 'amber' ? 'bg-amber-500' : 'bg-emerald-500')} />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-light-text-primary dark:text-dark-text-primary">Teaching load</h3>
          <p className="text-[13px] text-light-text-secondary dark:text-dark-text-secondary">{sentence}</p>
        </div>
        <Link href="/dashboard/school/subjects?view=teachers" className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-blue-600 hover:underline dark:text-blue-400">
          Who teaches <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((x) => (
          <div key={x.label}>
            <dt className="text-[11px] text-light-text-muted dark:text-dark-text-muted">{x.label}</dt>
            <dd className="text-lg font-semibold tabular-nums text-light-text-primary dark:text-dark-text-primary">{x.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
