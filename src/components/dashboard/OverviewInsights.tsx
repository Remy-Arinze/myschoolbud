'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { naira } from '@/components/bursary/kit';
import { useGetOverviewInsightsQuery, type OverviewInsights } from '@/lib/store/api/overviewApi';

const SECTION_LABEL = { PRIMARY: 'Primary', SECONDARY: 'Secondary' } as const;
const pct = (n: number) => `${Math.round(n * 100)}%`;
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
/** Same rules as results: overall averages 2 places, subject averages 1 */
const avg2 = (n: number) => n.toFixed(2);
const avg1 = (n: number) => n.toFixed(1);

/** The Overview's Insights tab: how the chosen section is doing, one calm block per area. */
export function OverviewInsightsView({ schoolId, section }: { schoolId: string; section?: 'PRIMARY' | 'SECONDARY' }) {
  const { data, isLoading, isError, refetch } = useGetOverviewInsightsQuery({ schoolId, section }, { refetchOnMountOrArgChange: 60 });
  const d = data?.data;

  if (isLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-56 animate-pulse rounded-3xl bg-white/70 dark:bg-white/5" />
        ))}
      </div>
    );
  }
  if (isError || !d) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-3xl bg-white px-5 py-4 text-sm dark:bg-white/5">
        <span className="flex items-center gap-2 text-[var(--light-text-secondary)]">
          <AlertCircle className="h-4 w-4" /> Couldn&apos;t load insights.
        </span>
        <button type="button" onClick={() => refetch()} className="font-medium text-[var(--agora-blue)] hover:underline">
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--light-text-secondary)]">
        {SECTION_LABEL[d.section]}
        {d.term && (
          <>
            <span className="mx-1.5">·</span>
            {d.term.name} {d.term.session}
          </>
        )}
      </p>
      {d.students && <StudentsBlock s={d.students} />}
      {d.academics !== undefined && <AcademicsBlock a={d.academics} />}
      {d.staffing && <StaffingBlock s={d.staffing} section={d.section} />}
      {d.fees && <FeesBlock f={d.fees} />}
    </div>
  );
}

// ------------------------------------------------------------------ building blocks

function Block({ title, href, linkLabel, children }: { title: string; href?: string; linkLabel?: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl bg-white p-5 md:p-6 dark:bg-white/5">
      <header className="mb-5 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-[var(--light-text-primary)] dark:text-white">{title}</h2>
        {href && (
          <Link href={href} className="inline-flex items-center gap-1 text-xs font-medium text-[var(--light-text-secondary)] hover:text-[var(--agora-blue)]">
            {linkLabel} <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

/** A row of headline figures with hairline dividers between them. */
function Figures({ items }: { items: { label: string; value: ReactNode; note?: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-y-5 md:grid-cols-4 md:divide-x md:divide-slate-100 dark:md:divide-white/10">
      {items.map((f, i) => (
        <div key={f.label} className={cn('min-w-0', i > 0 && 'md:pl-5')}>
          <dt className="text-xs text-[var(--light-text-secondary)]">{f.label}</dt>
          <dd className="mt-1 truncate text-2xl font-semibold tracking-tight tabular-nums text-[var(--light-text-primary)] dark:text-white">{f.value}</dd>
          {f.note && <dd className="mt-0.5 truncate text-xs text-[var(--light-text-secondary)]">{f.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

function SubHead({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-2">
      <h3 className="text-xs font-medium uppercase tracking-wide text-[var(--light-text-secondary)]">{children}</h3>
      {aside && <span className="text-xs text-[var(--light-text-secondary)]">{aside}</span>}
    </div>
  );
}

/** Horizontal bars with the value written at the end; one hue, with an optional marker line. */
function Bars({
  rows,
  max,
  marker,
  suffix = '',
  lowBelow,
  format = fmt,
}: {
  rows: { label: string; value: number; hint?: string }[];
  max: number;
  marker?: { at: number; label: string };
  suffix?: string;
  lowBelow?: number;
  format?: (n: number) => string;
}) {
  const reduce = useReducedMotion();
  const top = Math.max(max, 1);
  return (
    <ul className="space-y-2.5">
      {rows.map((r, i) => {
        const low = lowBelow !== undefined && r.value < lowBelow;
        return (
          <li key={r.label} className="group grid grid-cols-[minmax(0,12rem)_1fr_auto] items-center gap-3" title={r.hint ?? `${r.label}: ${format(r.value)}${suffix}`}>
            <span className="truncate text-sm text-[var(--light-text-primary)] dark:text-slate-200">{r.label}</span>
            <span className="relative h-2 rounded-full bg-slate-100 dark:bg-white/10">
              <motion.span
                className={cn('absolute inset-y-0 left-0 rounded-full', low ? 'bg-rose-400' : 'bg-[var(--agora-blue)] group-hover:brightness-110')}
                initial={reduce ? false : { width: 0 }}
                animate={{ width: `${Math.min(100, (r.value / top) * 100)}%` }}
                transition={{ duration: 0.6, delay: i * 0.04, ease: 'easeOut' }}
              />
              {marker && (
                <span
                  className="absolute -top-1 bottom-[-4px] w-px bg-slate-400/70"
                  style={{ left: `${Math.min(100, (marker.at / top) * 100)}%` }}
                  aria-hidden
                />
              )}
            </span>
            <span className={cn('w-14 text-right text-sm tabular-nums', low ? 'text-rose-600 dark:text-rose-300' : 'text-[var(--light-text-primary)] dark:text-white')}>
              {format(r.value)}
              {suffix}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-[var(--light-text-secondary)] dark:bg-white/5">{children}</p>;
}

const Divider = () => <div className="my-6 h-px bg-slate-100 dark:bg-white/10" />;

// ------------------------------------------------------------------ students

function StudentsBlock({ s }: { s: NonNullable<OverviewInsights['students']> }) {
  const unrecorded = s.total - s.female - s.male;
  const biggest = Math.max(0, ...s.classes.map((c) => c.students));
  const termMax = Math.max(1, ...s.byTerm.map((t) => t.students));
  const reduce = useReducedMotion();
  return (
    <Block title="Students" href="/dashboard/school/students" linkLabel="All students">
      <Figures
        items={[
          { label: 'Enrolled', value: s.total },
          { label: 'New this term', value: s.newThisTerm },
          { label: 'Girls · Boys', value: `${s.female} · ${s.male}`, note: unrecorded > 0 ? `${unrecorded} not recorded` : undefined },
          { label: 'Average class size', value: s.classes.length ? fmt(Math.round((s.total / s.classes.length) * 10) / 10) : '–', note: `${s.classes.length} classes with students` },
        ]}
      />
      <Divider />
      <div className="grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <SubHead>Class sizes</SubHead>
          {s.classes.length ? (
            <Bars
              max={biggest}
              rows={s.classes.map((c) => ({ label: c.name, value: c.students, hint: `${c.name}: ${c.students} students (${c.female} girls, ${c.male} boys)` }))}
            />
          ) : (
            <Empty>No students in this section yet.</Empty>
          )}
        </div>
        <div className="lg:col-span-2">
          <SubHead>Students per term</SubHead>
          <div className="flex h-36 items-end gap-3">
            {s.byTerm.map((t, i) => (
              <div key={t.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={`${t.label}: ${t.students} students`}>
                <span className="text-xs tabular-nums text-[var(--light-text-primary)] dark:text-white">{t.students}</span>
                <motion.span
                  className={cn('w-full max-w-10 rounded-t-md', t.current ? 'bg-[var(--agora-blue)]' : 'bg-[var(--agora-blue)]/30')}
                  initial={reduce ? false : { height: 0 }}
                  animate={{ height: `${Math.max(4, (t.students / termMax) * 100)}%` }}
                  transition={{ duration: 0.6, delay: i * 0.05, ease: 'easeOut' }}
                />
                <span className="text-[11px] text-[var(--light-text-secondary)]">{t.label}</span>
              </div>
            ))}
          </div>
          {s.byTerm.length < 2 && <p className="mt-3 text-xs text-[var(--light-text-secondary)]">Builds up as terms pass.</p>}
        </div>
      </div>
    </Block>
  );
}

// ------------------------------------------------------------------ academics

function AcademicsBlock({ a }: { a: OverviewInsights['academics'] }) {
  if (!a) {
    return (
      <Block title="Academics" href="/dashboard/school/results" linkLabel="Results">
        <Empty>No released results in this section yet. Figures appear here once a class&apos;s results are released.</Empty>
      </Block>
    );
  }
  const best = a.subjects[0];
  const weakest = a.subjects.length > 1 ? a.subjects[a.subjects.length - 1] : null;
  return (
    <Block title="Academics" href="/dashboard/school/results" linkLabel="Results">
      <Figures
        items={[
          { label: 'Average score', value: avg2(a.average), note: a.term },
          { label: 'Passed', value: pct(a.passRate), note: `Average of ${fmt(a.passMark)} or more` },
          { label: 'Strongest subject', value: <span className="text-lg">{best?.name ?? '–'}</span>, note: best ? `Average ${avg1(best.average)}` : undefined },
          { label: 'Needs attention', value: <span className="text-lg">{weakest?.name ?? '–'}</span>, note: weakest ? `Average ${avg1(weakest.average)}` : undefined },
        ]}
      />
      <Divider />
      <div className="grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <SubHead aside={<span className="inline-flex items-center gap-1.5"><span className="h-3 w-px bg-slate-400" /> pass mark {fmt(a.passMark)}</span>}>
            Subject averages
          </SubHead>
          <Bars max={100} format={avg1} marker={{ at: a.passMark, label: 'Pass mark' }} lowBelow={a.passMark} rows={a.subjects.map((x) => ({ label: x.name, value: x.average, hint: `${x.name}: average ${avg1(x.average)} across ${x.takers} students` }))} />
        </div>
        <div className="lg:col-span-2">
          <SubHead aside={`${a.classesReleased} released`}>Classes</SubHead>
          <Bars max={100} format={avg2} lowBelow={a.passMark} rows={a.classes.map((c) => ({ label: c.name, value: c.average, hint: `${c.name}: average ${avg2(c.average)} (${c.students} students)` }))} />
        </div>
      </div>
    </Block>
  );
}

// ------------------------------------------------------------------ staffing

function Coverage({ covered, total }: { covered: number; total: number }) {
  if (!total) return <>–</>;
  return (
    <>
      {covered}
      <span className="text-base font-normal text-[var(--light-text-secondary)]"> / {total}</span>
    </>
  );
}

function StaffingBlock({ s, section }: { s: NonNullable<OverviewInsights['staffing']>; section: 'PRIMARY' | 'SECONDARY' }) {
  const noTimetable = s.busiest.every((t) => t.periods === 0);
  const items = [
    { label: 'Teachers', value: s.teachers },
    { label: 'Students per teacher', value: s.studentsPerTeacher != null ? fmt(s.studentsPerTeacher) : '–' },
    {
      label: section === 'PRIMARY' ? 'Classes with a class teacher' : 'Classes with a form teacher',
      value: <Coverage {...s.classTeachers} />,
      note: s.classTeachers.total && s.classTeachers.covered < s.classTeachers.total ? `${s.classTeachers.total - s.classTeachers.covered} still need one` : undefined,
    },
  ];
  if (s.plan) {
    items.push({
      label: 'Subjects with a teacher',
      value: <Coverage {...s.plan} />,
      note: s.plan.total && s.plan.covered < s.plan.total ? `${s.plan.total - s.plan.covered} compulsory subjects uncovered` : undefined,
    });
  }
  return (
    <Block title="Staffing" href="/dashboard/school/subjects?view=teachers" linkLabel="Who teaches what">
      <Figures items={items} />
      <Divider />
      <SubHead aside={noTimetable ? 'Periods show once lessons are on the timetable' : 'Periods a week'}>Busiest teachers</SubHead>
      {s.busiest.length ? (
        <ul className="divide-y divide-slate-100 dark:divide-white/10">
          {s.busiest.map((t) => (
            <li key={t.name} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="truncate text-[var(--light-text-primary)] dark:text-white">{t.name}</span>
              <span className="flex shrink-0 gap-5 tabular-nums text-[var(--light-text-secondary)]">
                <span>
                  {t.subjects} {t.subjects === 1 ? 'class subject' : 'class subjects'}
                </span>
                {!noTimetable && <span className="w-20 text-right text-[var(--light-text-primary)] dark:text-white">{t.periods} periods</span>}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No teaching assignments yet this session.</Empty>
      )}
    </Block>
  );
}

// ------------------------------------------------------------------ fees

function FeesBlock({ f }: { f: NonNullable<OverviewInsights['fees']> }) {
  const reduce = useReducedMotion();
  return (
    <Block title="Fees" href="/dashboard/school/bursary/insights" linkLabel="Bursary insights">
      {f.billed === 0 ? (
        <Empty>Nothing billed for {f.term} yet.</Empty>
      ) : (
        <>
          <Figures
            items={[
              { label: 'Collected', value: naira(f.collected, { compact: true }), note: `${pct(f.rate)} of what was billed` },
              { label: 'Billed', value: naira(f.billed, { compact: true }), note: `${f.term} · whole school` },
              { label: 'Outstanding', value: naira(f.outstanding, { compact: true }) },
              { label: 'Students owing', value: f.studentsOwing },
            ]}
          />
          <div className="mt-6 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10" role="img" aria-label={`${pct(f.rate)} collected`}>
            <motion.div
              className="h-full rounded-full bg-[var(--agora-blue)]"
              initial={reduce ? false : { width: 0 }}
              animate={{ width: pct(Math.min(1, f.rate)) }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
            />
          </div>
        </>
      )}
    </Block>
  );
}
