'use client';

import { useEffect, useRef, useState, type ComponentType } from 'react';
import { cn } from '@/lib/utils';
import { AdmissionsScene, AssessmentsScene, FeesScene, ResultsScene, TeachingScene, TimetableScene } from './TourScenes';

type Chapter = {
  id: string;
  label: string;
  title: string;
  body: string;
  points: string[];
  Scene: ComponentType;
};

const CHAPTERS: Chapter[] = [
  {
    id: 'results',
    label: 'Results',
    title: 'Report cards without the end-of-term rush',
    body: 'Teachers enter scores, form teachers check them and add comments, and the principal releases a whole class at once. Totals, averages, grades and positions work themselves out.',
    points: ['Uses your school’s own score columns', 'Class positions on or off, your choice', 'Students see their report the moment it’s released'],
    Scene: ResultsScene,
  },
  {
    id: 'fees',
    label: 'Fees',
    title: 'School fees billed, collected and receipted',
    body: 'Set up a fee plan once and every student in those classes is billed each term. Families pay by card, bank transfer or USSD, and the money goes straight to your school’s bank account.',
    points: ['Reminders go out before and after the due date', 'Every receipt can be checked with a scan', 'Paid at the bank? Families upload proof for you to approve'],
    Scene: FeesScene,
  },
  {
    id: 'timetables',
    label: 'Timetables',
    title: 'A clash-free timetable in an afternoon',
    body: 'Fill a class’s week automatically, then drag subjects to adjust. If a teacher is already booked somewhere else at that time, you’ll know before you save.',
    points: ['Class timetables and exam timetables', 'Breaks and period lengths set once for the school', 'Teachers see their own week on their dashboard'],
    Scene: TimetableScene,
  },
  {
    id: 'admissions',
    label: 'Admissions',
    title: 'Take applications on your own school page',
    body: 'Every school gets its own web address, or you can connect your own domain. Parents apply online, and every application lands in one list for you to review.',
    points: ['Your logo and school name on the page', 'Review, accept or decline from one list', 'Applications left waiting show up in your morning briefing'],
    Scene: AdmissionsScene,
  },
  {
    id: 'assessments',
    label: 'Assessments',
    title: 'Tests set in minutes, marked before the bell',
    body: 'Pick the topics and Lois drafts the questions from what the class has actually covered. Objective questions mark themselves, and essays come back with a rubric score and feedback for the teacher to approve or adjust.',
    points: ['Swap, edit or toughen any question before it goes out', 'CBT exams in fullscreen, with every exit logged', 'Teachers can review and change any mark'],
    Scene: AssessmentsScene,
  },
  {
    id: 'teaching',
    label: 'Teaching',
    title: 'Lesson plans that follow the curriculum',
    body: 'Start from the NERDC curriculum or upload your own. Schoolbud turns it into a week-by-week scheme of work, and teachers tick off each topic as they teach it.',
    points: ['Lesson notes drafted in minutes', 'Heads of department see which classes are behind', 'Topics that slip past their week get flagged'],
    Scene: TeachingScene,
  },
];

export function FeatureTour() {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
        }
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <section id="tour" aria-labelledby="tour-title" className="bg-mk-paper py-24 md:py-32">
      <div className="mk-wrap">
        <div className="max-w-2xl">
          <h2 id="tour-title" className="text-[2rem] font-extrabold leading-[1.08] text-mk-ink md:text-[2.75rem]">
            Everything your school runs on, in one place
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-mk-body">
            Results, fees, timetables, admissions and teaching all share the same student records, so nothing gets typed twice and nothing falls out of step.
          </p>
        </div>

        <div className="mt-10 lg:mt-4 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div>
            {CHAPTERS.map((c, i) => (
              <article
                key={c.id}
                id={c.id}
                data-index={i}
                ref={(el) => { refs.current[i] = el; }}
                aria-labelledby={`${c.id}-title`}
                className="border-t border-mk-rule py-14 first:border-t-0 lg:flex lg:min-h-[82vh] lg:flex-col lg:justify-center lg:border-t-0 lg:py-0"
              >
                <h3 id={`${c.id}-title`} className="text-[1.6rem] font-bold leading-tight text-mk-ink md:text-[1.9rem]">
                  {c.title}
                </h3>
                <p className="mt-4 max-w-[34rem] text-[1.05rem] leading-relaxed text-mk-body">{c.body}</p>
                <ul className="mt-6 space-y-2.5">
                  {c.points.map((p) => (
                    <li key={p} className="flex gap-3 text-[0.98rem] text-mk-ink">
                      <span aria-hidden className="mt-[0.6em] h-[2px] w-3 shrink-0 bg-mk-blue" />
                      {p}
                    </li>
                  ))}
                </ul>
                <div className="mt-10 lg:hidden" aria-hidden>
                  <c.Scene />
                </div>
              </article>
            ))}
          </div>

          <div className="hidden lg:block" aria-hidden>
            <div className="sticky top-[max(96px,calc(50vh-320px))]">
              <nav className="flex gap-1 border-b border-mk-rule" aria-label="Product tour">
                {CHAPTERS.map((c, i) => (
                  <a
                    key={c.id}
                    href={`#${c.id}`}
                    tabIndex={-1}
                    className={cn(
                      '-mb-px border-b-2 px-3 pb-3 text-[0.92rem] transition-colors',
                      i === active ? 'border-mk-blue font-semibold text-mk-ink' : 'border-transparent text-mk-muted hover:text-mk-ink',
                    )}
                  >
                    {c.label}
                  </a>
                ))}
              </nav>
              <div className="relative mt-6 h-[min(560px,calc(100vh-170px))]">
                {CHAPTERS.map((c, i) => (
                  <div key={c.id} className="mk-scene absolute inset-0 flex items-center" data-active={i === active}>
                    <div className="w-full">
                      <c.Scene />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
