/*
 * Performance tracking + Lois's morning briefing. The briefing items mirror the
 * insight types the backend actually raises (academic risk, student drops,
 * attendance, scheme-of-work gaps, fee arrears).
 */

const TERMS = ['JSS 1\n1st', 'JSS 1\n2nd', 'JSS 1\n3rd', 'JSS 2\n1st', 'JSS 2\n2nd'];
const STUDENT = [74, 77, 79, 71, 62];
const CLASS_AVG = [63, 64, 62, 63, 61];

const X0 = 48;
const STEP = 118;
const y = (v: number) => 205 - (v - 45) * 4.4;
const path = (vals: number[]) => vals.map((v, i) => `${i ? 'L' : 'M'} ${X0 + i * STEP} ${y(v).toFixed(1)}`).join(' ');

function TrendChart() {
  const last = STUDENT.length - 1;
  return (
    <div className="mk-paper p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[12px] text-mk-muted">Term average, all subjects</p>
          <p className="text-[17px] font-bold text-mk-ink">Kemi Balogun, JSS 2A</p>
        </div>
        <div className="flex gap-4 text-[11px] text-mk-body">
          <span className="flex items-center gap-1.5"><span className="h-[3px] w-4 rounded bg-mk-blue" />Kemi</span>
          <span className="flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dashed border-mk-muted" />Class average</span>
        </div>
      </div>

      <svg viewBox="0 0 560 250" className="mt-4 w-full" aria-hidden>
        {[50, 60, 70, 80].map((v) => (
          <g key={v}>
            <line x1="30" x2="548" y1={y(v)} y2={y(v)} stroke="#DDE4EE" strokeWidth="1" />
            <text x="22" y={y(v) + 4} textAnchor="end" fontSize="11" fill="#6B7A93">{v}</text>
          </g>
        ))}
        <path d={path(CLASS_AVG)} fill="none" stroke="#6B7A93" strokeWidth="2" strokeDasharray="5 5" />
        <path d={path(STUDENT)} fill="none" stroke="#007FFF" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {STUDENT.map((v, i) => (
          <circle key={i} cx={X0 + i * STEP} cy={y(v)} r={i === last ? 7 : 4.5} fill={i === last ? '#fff' : '#007FFF'} stroke={i === last ? '#D97706' : '#007FFF'} strokeWidth={i === last ? 3 : 0} />
        ))}
        {TERMS.map((t, i) => (
          <text key={t} x={X0 + i * STEP} y="236" textAnchor="middle" fontSize="11" fill="#6B7A93">
            {t.replace('\n', ', ')}
          </text>
        ))}
      </svg>

      <div className="mt-3 flex gap-3 rounded-md bg-amber-50 p-3 text-[12px] leading-relaxed text-amber-900">
        <span aria-hidden className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-500" />
        <p>
          <span className="font-semibold">Down 9 points since last term.</span> Mathematics and Basic Science fell the most, and she missed 4 days in November.
        </p>
      </div>
    </div>
  );
}

const BRIEFING = [
  { area: 'Grades', tone: 'text-amber-700', text: 'Kemi Balogun’s average fell 9 points since last term.' },
  { area: 'Grades', tone: 'text-amber-700', text: '6 students in SS 1 are averaging under 45% in Mathematics.' },
  { area: 'Attendance', tone: 'text-rose-700', text: 'Ibrahim Musa, JSS 3A, has missed 5 of the last 10 school days.' },
  { area: 'Teaching', tone: 'text-mk-blue', text: 'Week 4 of JSS 1 Agricultural Science hasn’t been taught yet.' },
  { area: 'Fees', tone: 'text-mk-green', text: '₦1.2m is still outstanding in SS 2, across 11 students.' },
];

function MorningBriefing() {
  return (
    <div className="mk-paper overflow-hidden">
      <div className="flex items-center gap-2.5 border-b border-mk-rule px-5 py-3.5">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-mk-ink text-[11px] font-bold text-white">L</span>
        <div>
          <p className="text-[13px] font-semibold text-mk-ink">Good morning. 5 things need attention.</p>
          <p className="text-[11px] text-mk-muted">Lois, Tuesday 13 January</p>
        </div>
      </div>
      <ul>
        {BRIEFING.map((b) => (
          <li key={b.text} className="grid grid-cols-[84px_1fr] gap-3 border-b border-mk-rule/70 px-5 py-3 text-[12px] last:border-b-0">
            <span className={`font-semibold ${b.tone}`}>{b.area}</span>
            <span className="leading-relaxed text-mk-ink">{b.text}</span>
          </li>
        ))}
      </ul>
      <div className="border-t border-mk-rule bg-mk-paper px-5 py-3">
        <p className="rounded-lg border border-mk-rule bg-white px-3 py-2.5 text-[12px] text-mk-muted">Ask Lois about any class or student…</p>
      </div>
    </div>
  );
}

export function InsightsSection() {
  return (
    <section id="insights" aria-labelledby="insights-title" className="scroll-mt-20 py-24 md:py-32">
      <div className="mk-wrap">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <h2 id="insights-title" className="text-[2rem] font-extrabold leading-[1.08] text-mk-ink md:text-[2.75rem]">
            See who’s slipping before the report card does
          </h2>
          <div>
            <p className="max-w-[40rem] text-lg leading-relaxed text-mk-body">
              Schoolbud follows every student’s scores and attendance from term to term. Each morning, Lois reads your school’s records and tells
              you what needs attention, from a student whose grades are falling to a class that’s behind on the syllabus.
            </p>
            <ul className="mt-6 grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
              {[
                'Every student’s trend, by term and by subject',
                'Early warnings for falling grades and missed days',
                'Ask about any class or student in plain English',
                'Each person only sees what their role allows',
              ].map((p) => (
                <li key={p} className="flex gap-3 text-[0.98rem] text-mk-ink">
                  <span aria-hidden className="mt-[0.6em] h-[2px] w-3 shrink-0 bg-mk-blue" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div aria-hidden className="mt-14 grid items-start gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <TrendChart />
          <MorningBriefing />
        </div>
      </div>
    </section>
  );
}
