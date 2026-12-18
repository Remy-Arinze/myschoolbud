'use client';

import Link from 'next/link';
import Image from 'next/image';
import { AlertCircle, ArrowUpRight, UserX } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PersonHover } from '@/components/people/PersonHover';
import { useGetClassTeachingQuery, type ClassSubjectRow, type TeacherBrief } from '@/lib/store/api/classesApi';

const KIND_LABEL: Record<string, string> = {
  ELECTIVE: 'Elective',
  TRADE: 'Trade',
  FAITH: 'Religious',
  LANGUAGE: 'Language',
  OPTIONAL: 'Optional',
};

function Avatar({ t, size = 32 }: { t: TeacherBrief; size?: number }) {
  const initials = t.name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  return t.photo ? (
    <Image src={t.photo} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-blue-50 text-[11px] font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
      style={{ width: size, height: size }}
      aria-hidden
    >
      {initials}
    </span>
  );
}

/**
 * Who teaches what in one class: the form or class teacher, then each subject the class takes
 * this session with its teacher and lessons a week. Reads the same record as the who-teaches
 * board, so every screen agrees.
 */
export function ClassTeachingPanel({
  schoolId,
  classId,
  editable = false,
  onSetFormTeacher,
  onRemoveFormTeacher,
  showPeriods = true,
}: {
  schoolId: string;
  classId: string;
  /** Admin: show the change links */
  editable?: boolean;
  onSetFormTeacher?: () => void;
  onRemoveFormTeacher?: () => void;
  showPeriods?: boolean;
}) {
  const { data, isLoading, isError, refetch } = useGetClassTeachingQuery({ schoolId, classId });
  const t = data?.data;

  if (isLoading) {
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="h-20 animate-pulse rounded-3xl bg-white/70 dark:bg-white/5" />
        <div className="h-72 animate-pulse rounded-3xl bg-white/70 dark:bg-white/5" />
      </div>
    );
  }
  if (isError || !t) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-3xl bg-white px-5 py-4 text-sm dark:bg-white/5">
        <span className="flex items-center gap-2 text-[var(--light-text-secondary)]">
          <AlertCircle className="h-4 w-4" /> Couldn&apos;t load who teaches this class.
        </span>
        <button type="button" onClick={() => refetch()} className="font-medium text-[var(--agora-blue)] hover:underline">
          Try again
        </button>
      </div>
    );
  }

  const roleWord = t.section === 'PRIMARY' ? 'Class teacher' : 'Form teacher';
  // Every class needs its compulsory subjects covered. Electives and options depend on who
  // picks them, so the untaught ones are listed quietly rather than flagged.
  const needsTeacher = (s: ClassSubjectRow) => s.kind === 'COMPULSORY' || !!s.block;
  const rows = t.subjects.filter((s) => s.teacher || needsTeacher(s));
  const untaughtOptions = t.subjects.filter((s) => !s.teacher && !needsTeacher(s));
  const uncovered = rows.filter((s) => !s.teacher).length;
  const totalPeriods = t.subjects.filter((s) => s.kind === 'COMPULSORY').reduce((n, s) => n + s.periods, 0);

  return (
    <div className="space-y-4">
      {/* Form / class teacher */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white px-5 py-4 dark:bg-white/5">
        <div className="flex min-w-0 items-center gap-3">
          {t.formTeacher ? (
            <Avatar t={t.formTeacher} size={40} />
          ) : (
            <span className="grid h-10 w-10 place-items-center rounded-full bg-rose-50 text-rose-500 dark:bg-rose-500/10">
              <UserX className="h-4 w-4" />
            </span>
          )}
          <div className="min-w-0">
            <p className="text-xs text-[var(--light-text-secondary)]">{roleWord}</p>
            {t.formTeacher ? (
              <PersonHover kind="teacher" id={t.formTeacher.id}>
                {editable ? (
                  <Link href={`/dashboard/school/staff/${t.formTeacher.id}`} className="truncate font-semibold text-[var(--light-text-primary)] hover:text-[var(--agora-blue)] dark:text-white">
                    {t.formTeacher.name}
                  </Link>
                ) : (
                  <p className="truncate font-semibold text-[var(--light-text-primary)] dark:text-white">{t.formTeacher.name}</p>
                )}
              </PersonHover>
            ) : (
              <p className="font-semibold text-rose-600 dark:text-rose-300">Not assigned yet</p>
            )}
          </div>
        </div>
        {editable && (
          <div className="flex items-center gap-2 text-sm">
            {t.formTeacher && onRemoveFormTeacher && (
              <button type="button" onClick={onRemoveFormTeacher} className="rounded-full px-3 py-1.5 text-[var(--light-text-secondary)] hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-white/10">
                Remove
              </button>
            )}
            {onSetFormTeacher && (
              <button type="button" onClick={onSetFormTeacher} className="rounded-full bg-blue-50 px-3 py-1.5 font-medium text-blue-700 hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-300">
                {t.formTeacher ? 'Change' : `Assign ${roleWord.toLowerCase()}`}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Subjects */}
      <section className="rounded-3xl bg-white p-5 dark:bg-white/5">
        <header className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[var(--light-text-primary)] dark:text-white">Who teaches what</h3>
            <p className="text-xs text-[var(--light-text-secondary)]">
              {rows.length} subject{rows.length === 1 ? '' : 's'}{showPeriods && totalPeriods ? ` · ${totalPeriods} core lessons a week` : ''}
              {t.session ? ` · ${t.session.name}` : ''}
              {uncovered > 0 && <span className="text-rose-600 dark:text-rose-300"> · {uncovered} without a teacher</span>}
            </p>
          </div>
          {editable && (
            <Link href="/dashboard/school/subjects?view=teachers" className="inline-flex items-center gap-1 text-xs font-medium text-[var(--light-text-secondary)] hover:text-[var(--agora-blue)]">
              Change on Who teaches <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </header>

        {t.subjects.length === 0 ? (
          <p className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-[var(--light-text-secondary)] dark:bg-white/5">
            {editable ? (
              <>
                This class&apos;s level has no weekly plan yet.{' '}
                <Link href="/dashboard/school/subjects?view=plan" className="font-medium text-[var(--agora-blue)] hover:underline">
                  Set its subjects
                </Link>
              </>
            ) : (
              'Subjects for this class haven’t been set yet.'
            )}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-white/10">
            {rows.map((s) => (
              <SubjectRow key={s.subjectId} s={s} showPeriods={showPeriods} classTeacherWord={roleWord.toLowerCase()} />
            ))}
          </ul>
        )}
        {untaughtOptions.length > 0 && (
          <p className="mt-3 border-t border-slate-100 pt-3 text-xs text-[var(--light-text-secondary)] dark:border-white/10">
            <span className="font-medium text-[var(--light-text-primary)] dark:text-slate-200">
              {editable ? 'Offered, no teacher here yet: ' : 'Also offered: '}
            </span>
            {untaughtOptions.map((s) => s.name).join(', ')}
          </p>
        )}
      </section>
    </div>
  );
}

function SubjectRow({ s, showPeriods, classTeacherWord }: { s: ClassSubjectRow; showPeriods: boolean; classTeacherWord: string }) {
  const note = s.block ? `In ${s.block}` : KIND_LABEL[s.kind];
  const short = showPeriods && s.scheduled > 0 && s.scheduled < s.periods;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto]">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-[var(--light-text-primary)] dark:text-white">{s.name}</p>
        {note && <p className="text-[11px] text-[var(--light-text-secondary)]">{note}</p>}
      </div>
      <div className="order-3 col-span-2 flex min-w-0 items-center gap-2 sm:order-none sm:col-span-1">
        {s.teacher ? (
          <>
            <PersonHover kind="teacher" id={s.teacher.id} className="items-center gap-2">
              <Avatar t={s.teacher} size={26} />
              <span className="truncate text-sm text-[var(--light-text-primary)] dark:text-slate-200">{s.teacher.name}</span>
            </PersonHover>
            {s.viaClassTeacher && <span className="shrink-0 text-[11px] text-[var(--light-text-secondary)]">{classTeacherWord}</span>}
          </>
        ) : (
          <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">No teacher</span>
        )}
      </div>
      {showPeriods && (
        <span
          className={cn('text-right text-xs tabular-nums', short ? 'text-amber-700 dark:text-amber-300' : 'text-[var(--light-text-secondary)]')}
          title={s.scheduled ? `${s.scheduled} of ${s.periods} lessons on this term's timetable` : 'Not on the timetable yet'}
        >
          {s.periods} a week
          {short && <span className="block text-[11px]">{s.scheduled} timetabled</span>}
        </span>
      )}
    </li>
  );
}
