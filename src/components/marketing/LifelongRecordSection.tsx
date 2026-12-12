import { Download } from 'lucide-react';

/*
 * The student's record across schools. The timeline line draws itself as the
 * section scrolls through view (CSS scroll-driven animation, see .mk-timeline-fill);
 * browsers without support, and reduced-motion visitors, see the finished line.
 */

const STOPS = [
  {
    kind: 'school' as const,
    when: '2019 to 2025',
    title: 'Sunrise Primary School, Yaba',
    detail: 'Primary 1 to 6. Eighteen terms of results and report cards.',
  },
  {
    kind: 'transfer' as const,
    when: 'July 2025',
    title: 'Transfer code issued',
    detail: 'Entered by the new school. The record moved the same week.',
  },
  {
    kind: 'school' as const,
    when: '2025 to now',
    title: 'Greenfield Model College, Ikeja',
    detail: 'JSS 1 to JSS 2. Same login, history intact.',
  },
  {
    kind: 'transcript' as const,
    when: 'Any time',
    title: 'Full transcript',
    detail: 'Every school and every term, in one document.',
  },
];

const FACTS = [
  {
    title: 'Transfers in days, not weeks',
    body: 'The old school issues a one-time transfer code. The new school enters it, and the student’s grades, report cards and records arrive with them.',
  },
  {
    title: 'One login for life',
    body: 'Students keep the same account from their first school to their last, with each school’s records kept in order.',
  },
  {
    title: 'Private where it should be',
    body: 'The new school receives academic records only. Fees and balances from the old school never travel with the student.',
  },
];

function StopMarker({ kind }: { kind: (typeof STOPS)[number]['kind'] }) {
  if (kind === 'transfer') {
    return <span className="mk-timeline-node block h-4 w-4 rotate-45 rounded-[3px] border-2 border-mk-blue bg-mk-ink" />;
  }
  if (kind === 'transcript') {
    return <span className="mk-timeline-node block h-4 w-4 rounded-full border-2 border-white bg-mk-ink" />;
  }
  return <span className="mk-timeline-node block h-4 w-4 rounded-full bg-mk-blue ring-4 ring-mk-blue/25" />;
}

export function LifelongRecordSection() {
  return (
    <section id="records" aria-labelledby="records-title" className="scroll-mt-20 bg-mk-ink py-24 text-white md:py-32">
      <div className="mk-wrap">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <h2 id="records-title" className="text-[2rem] font-extrabold leading-[1.08] md:text-[2.75rem]">
            One record that follows every student, for life
          </h2>
          <p className="max-w-[40rem] text-lg leading-relaxed text-white/75">
            Every term a student completes is kept on their Schoolbud record. When they move to another school on Schoolbud, their history moves with them,
            and they can download a full transcript whenever they need one, for a new school, a scholarship or university.
          </p>
        </div>

        {/* Timeline */}
        <ol className="relative mt-16 grid gap-10 pl-8 lg:mt-20 lg:grid-cols-4 lg:gap-8 lg:pl-0 lg:pt-12">
          {/* Track and its fill: vertical on small screens, horizontal on large */}
          <span aria-hidden className="absolute bottom-2 left-[7px] top-2 w-[2px] bg-white/15 lg:bottom-auto lg:left-2 lg:right-2 lg:top-[7px] lg:h-[2px] lg:w-auto" />
          <span aria-hidden className="mk-timeline-fill absolute bottom-2 left-[7px] top-2 w-[2px] bg-mk-blue lg:bottom-auto lg:left-2 lg:right-2 lg:top-[7px] lg:h-[2px] lg:w-auto" />

          {STOPS.map((s) => (
            <li key={s.title} className="relative">
              <span className="absolute -left-8 top-1 lg:-top-12 lg:left-0">
                <StopMarker kind={s.kind} />
              </span>
              <p className="mk-num text-sm text-white/55">{s.when}</p>
              <h3 className="mt-1.5 text-[1.2rem] font-bold leading-snug">{s.title}</h3>

              {s.kind === 'transfer' ? (
                <p className="mk-num mt-3 inline-block rounded-md border border-mk-blue/60 bg-mk-blue/10 px-3 py-1.5 font-mono text-[0.9rem] font-semibold tracking-[0.06em] text-white">
                  TAC-7F3A91C2-4B0E
                </p>
              ) : null}
              {s.kind === 'transcript' ? (
                <p className="mt-3 inline-flex items-center gap-2 rounded-md bg-white px-3 py-1.5 text-[0.9rem] font-semibold text-mk-ink">
                  <Download aria-hidden className="h-4 w-4" />
                  Transcript, 2019 to 2027 (PDF)
                </p>
              ) : null}

              <p className="mt-3 max-w-[22rem] leading-relaxed text-white/70">{s.detail}</p>
            </li>
          ))}
        </ol>

        <div className="mt-20 grid gap-x-12 gap-y-10 border-t border-white/15 pt-12 md:grid-cols-3">
          {FACTS.map((f) => (
            <div key={f.title}>
              <h3 className="text-[1.15rem] font-bold">{f.title}</h3>
              <p className="mt-3 leading-relaxed text-white/70">{f.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
