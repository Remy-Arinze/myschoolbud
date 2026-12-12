import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

/*
 * Product scenes for the feature tour. Each one is drawn in code from the real
 * screens, with clean sample data from a fictional school, so it stays sharp at
 * any size and weighs almost nothing.
 */

function AppFrame({ page, children }: { page: string; children: ReactNode }) {
  return (
    <div className="mk-paper overflow-hidden">
      <div className="flex items-center gap-2 border-b border-mk-rule bg-mk-paper px-4 py-2.5">
        <span className="grid h-5 w-5 place-items-center rounded-full bg-mk-blue text-[9px] font-bold text-white">GM</span>
        <span className="text-[12px] font-semibold text-mk-ink">Greenfield Model College</span>
        <span className="ml-auto text-[11px] text-mk-muted">{page}</span>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </div>
  );
}

/* 1. Results: the release chain */
const ARMS = [
  { arm: 'JSS 2A', step: 3, note: 'Released 16 Dec' },
  { arm: 'JSS 2B', step: 2, note: 'Ready to release' },
  { arm: 'JSS 2C', step: 1, note: 'With form teacher' },
  { arm: 'JSS 2D', step: 0, note: '2 score sheets left' },
];
const STEPS = ['Scores in', 'Checked', 'Released'];

export function ResultsScene() {
  return (
    <AppFrame page="Results, first term">
      <div className="flex items-baseline justify-between">
        <p className="text-[15px] font-bold text-mk-ink">JSS 2 report cards</p>
        <span className="mk-btn mk-btn-primary h-8 px-3 text-[12px]">Release JSS 2B</span>
      </div>
      <div className="mt-4 grid grid-cols-[72px_1fr_auto] gap-x-4 border-b border-mk-rule pb-2 text-[10px] text-mk-muted">
        <span>Class</span>
        <span className="grid grid-cols-3">{STEPS.map((s) => <span key={s}>{s}</span>)}</span>
        <span className="w-[112px] text-right">Status</span>
      </div>
      <ul>
        {ARMS.map((a) => (
          <li key={a.arm} className="grid grid-cols-[72px_1fr_auto] items-center gap-x-4 border-b border-mk-rule/70 py-3 text-[12px]">
            <span className="font-semibold text-mk-ink">{a.arm}</span>
            <span className="grid grid-cols-3 items-center">
              {STEPS.map((s, i) => (
                <span key={s} className="flex items-center">
                  <span
                    className={
                      i < a.step
                        ? 'grid h-5 w-5 place-items-center rounded-full bg-mk-blue text-white'
                        : i === a.step
                          ? 'h-5 w-5 rounded-full border-2 border-mk-blue bg-white'
                          : 'h-5 w-5 rounded-full border border-mk-rule bg-white'
                    }
                  >
                    {i < a.step && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                  {i < 2 && <span className={`h-[2px] flex-1 ${i < a.step - 1 ? 'bg-mk-blue' : 'bg-mk-rule'}`} />}
                </span>
              ))}
            </span>
            <span className={`w-[112px] text-right text-[11px] ${a.step === 3 ? 'font-semibold text-mk-green' : a.step === 2 ? 'font-semibold text-mk-blue' : 'text-mk-muted'}`}>
              {a.note}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[11px] leading-relaxed text-mk-muted">
        Positions, averages and principal comments are filled in from the scores. Students see their report the moment you release it.
      </p>
    </AppFrame>
  );
}

/* 2. Fees: a receipt with a check code */
const LINES = [
  ['Tuition', '150,000'],
  ['Development levy', '20,000'],
  ['Books and materials', '10,000'],
  ['PTA', '5,000'],
];

function QrMark() {
  // Decorative check-code glyph, deterministic so server and client match
  const cells = Array.from({ length: 81 }, (_, i) => ((i * 37 + (i >> 2) * 11) % 7) < 3);
  return (
    <svg viewBox="0 0 9 9" className="h-16 w-16" shapeRendering="crispEdges" aria-hidden>
      {cells.map((on, i) => (on ? <rect key={i} x={i % 9} y={Math.floor(i / 9)} width="1" height="1" fill="#0B1B3A" /> : null))}
      {[[0, 0], [6, 0], [0, 6]].map(([x, y]) => (
        <g key={`${x}${y}`}>
          <rect x={x} y={y} width="3" height="3" fill="#0B1B3A" />
          <rect x={x + 0.6} y={y + 0.6} width="1.8" height="1.8" fill="#fff" />
          <rect x={x + 1.1} y={y + 1.1} width="0.8" height="0.8" fill="#0B1B3A" />
        </g>
      ))}
    </svg>
  );
}

export function FeesScene() {
  return (
    <div className="grid items-start gap-5 sm:grid-cols-[1fr_200px]">
      <div className="mk-paper mk-tear px-5 pb-9 pt-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[13px] font-bold text-mk-ink">Greenfield Model College</p>
            <p className="text-[11px] text-mk-muted">Official receipt</p>
          </div>
          <p className="mk-num text-right text-[11px] text-mk-muted">MSB-0193<br />9 Jan 2027</p>
        </div>
        <p className="mt-4 text-[12px] text-mk-body">
          Received from <span className="font-semibold text-mk-ink">Adaeze Okafor, JSS 2B</span>
        </p>
        <table className="mk-num mt-3 w-full text-[12px]">
          <tbody>
            {LINES.map(([label, amt]) => (
              <tr key={label} className="border-b border-dashed border-mk-rule">
                <td className="py-1.5 text-mk-body">{label}</td>
                <td className="py-1.5 text-right text-mk-ink">₦{amt}</td>
              </tr>
            ))}
            <tr>
              <td className="pt-2.5 font-bold text-mk-ink">Total paid</td>
              <td className="pt-2.5 text-right text-base font-bold text-mk-ink">₦185,000</td>
            </tr>
          </tbody>
        </table>
        <div className="mt-4 flex items-end justify-between gap-4">
          <div className="text-[11px] leading-relaxed text-mk-muted">
            <p className="font-semibold text-mk-green">Paid online by bank transfer</p>
            <p>Scan to check this receipt is genuine.</p>
          </div>
          <QrMark />
        </div>
      </div>

      <div className="mk-paper p-4">
        <p className="text-[12px] font-semibold text-mk-ink">JSS 2 fees, first term</p>
        <p className="mk-num mt-3 text-2xl font-bold text-mk-ink">34<span className="text-sm font-medium text-mk-muted"> of 41 paid</span></p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-mk-rule">
          <div className="h-full w-[83%] rounded-full bg-mk-green" />
        </div>
        <ul className="mt-4 space-y-2 text-[11px]">
          <li className="flex justify-between"><span className="text-mk-body">Reminder sent</span><span className="text-mk-muted">7 families</span></li>
          <li className="flex justify-between"><span className="text-mk-body">Next reminder</span><span className="mk-num text-mk-muted">12 Jan</span></li>
          <li className="flex justify-between"><span className="text-mk-body">Proofs to review</span><span className="font-semibold text-mk-blue">2</span></li>
        </ul>
      </div>
    </div>
  );
}

/* 3. Timetables: drag a subject, clashes are caught */
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const GRID: (string | null)[][] = [
  ['Maths', 'English', 'B. Science', 'Maths', 'Civic'],
  ['English', 'Maths', 'Agric', 'Bus. Studies', 'English'],
  ['B. Tech', 'CRS', 'Maths', 'English', null],
  ['French', 'B. Science', 'Computer', 'PHE', 'Maths'],
];
const TIMES = ['8:00', '8:40', '9:20', '10:30'];

export function TimetableScene() {
  return (
    <AppFrame page="Timetables">
      <div className="flex items-baseline justify-between">
        <p className="text-[15px] font-bold text-mk-ink">JSS 2B weekly timetable</p>
        <p className="text-[11px] text-mk-muted">Second term</p>
      </div>
      <div className="relative mt-4 overflow-hidden rounded-md border border-mk-rule">
        <div className="grid grid-cols-[44px_repeat(5,1fr)] bg-mk-paper text-[10px] font-semibold text-mk-muted">
          <span className="px-2 py-2" />
          {DAYS.map((d) => <span key={d} className="border-l border-mk-rule px-2 py-2">{d}</span>)}
        </div>
        {GRID.map((row, r) => (
          <div key={r} className="grid grid-cols-[44px_repeat(5,1fr)] border-t border-mk-rule text-[11px]">
            <span className="mk-num px-2 py-3 text-[10px] text-mk-muted">{TIMES[r]}</span>
            {row.map((cell, c) => {
              const clash = r === 2 && c === 4;
              return (
                <span
                  key={c}
                  className={`border-l border-mk-rule px-2 py-3 ${
                    clash ? 'bg-amber-50 font-semibold text-amber-700 outline outline-2 -outline-offset-2 outline-amber-400' : cell === 'Maths' ? 'bg-mk-wash text-mk-deep' : 'text-mk-ink'
                  }`}
                >
                  {clash ? 'Maths' : cell}
                </span>
              );
            })}
          </div>
        ))}
        <div className="absolute bottom-3 right-3 max-w-[210px] rounded-md bg-mk-ink px-3 py-2 text-[11px] leading-snug text-white shadow-lg">
          Mr Bello already teaches JSS 3A at 9:20 on Friday.
        </div>
      </div>
      <p className="mt-3 text-[11px] text-mk-muted">Fill the week automatically, then drag to adjust.</p>
    </AppFrame>
  );
}

/* 4. Admissions: the school's own application page */
export function AdmissionsScene() {
  return (
    <div className="relative">
      <div className="mk-paper overflow-hidden">
        <div className="flex items-center gap-2 border-b border-mk-rule bg-mk-paper px-3 py-2">
          <span className="flex gap-1">
            {[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 rounded-full bg-mk-rule" />)}
          </span>
          <span className="mx-auto rounded bg-white px-3 py-1 text-[11px] text-mk-body ring-1 ring-mk-rule">greenfield.myschoolbud.com/apply</span>
        </div>
        <div className="p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full border-2 border-mk-blue text-[12px] font-extrabold text-mk-blue">GM</span>
            <div>
              <p className="text-[15px] font-bold text-mk-ink">Apply to Greenfield Model College</p>
              <p className="text-[11px] text-mk-muted">Admissions for 2027/2028 are open</p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 text-[11px]">
            {[
              ['Child’s full name', 'Tobi Adeyemi'],
              ['Date of birth', '14 / 03 / 2016'],
              ['Class applying for', 'JSS 1'],
              ['Parent’s phone', '0803 555 0142'],
            ].map(([label, value]) => (
              <label key={label} className="block">
                <span className="text-mk-muted">{label}</span>
                <span className="mt-1 block rounded-md border border-mk-rule px-2.5 py-2 text-[12px] text-mk-ink">{value}</span>
              </label>
            ))}
          </div>
          <span className="mk-btn mk-btn-primary mt-5 h-9 w-full text-[12px]">Submit application</span>
        </div>
      </div>
      <div className="mk-paper absolute -bottom-6 -right-2 w-[220px] p-3 sm:-right-6">
        <p className="text-[11px] font-semibold text-mk-ink">New applications</p>
        <ul className="mt-2 space-y-1.5 text-[11px]">
          {[['Tobi Adeyemi', 'JSS 1', 'New'], ['Halima Yusuf', 'JSS 1', 'Reviewing'], ['Chidera Eze', 'SS 1', 'Accepted']].map(([n, c, s]) => (
            <li key={n} className="flex items-center justify-between gap-2">
              <span className="text-mk-body">{n} <span className="text-mk-muted">{c}</span></span>
              <span className={s === 'New' ? 'font-semibold text-mk-blue' : s === 'Accepted' ? 'text-mk-green' : 'text-mk-muted'}>{s}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* 5. Teaching: curriculum and scheme of work */
const WEEKS = [
  { w: 1, topic: 'Whole numbers and place value', state: 'Taught' },
  { w: 2, topic: 'LCM and HCF', state: 'Taught' },
  { w: 3, topic: 'Fractions and decimals', state: 'Taught' },
  { w: 4, topic: 'Algebraic expressions', state: 'This week' },
  { w: 5, topic: 'Simple equations', state: 'Planned' },
  { w: 6, topic: 'Mid-term test', state: 'Planned' },
];

export function TeachingScene() {
  return (
    <AppFrame page="Scheme of work">
      <div className="flex items-baseline justify-between">
        <p className="text-[15px] font-bold text-mk-ink">Mathematics, JSS 2</p>
        <p className="text-[11px] text-mk-muted">NERDC curriculum</p>
      </div>
      <ol className="mt-4">
        {WEEKS.map((x) => (
          <li key={x.w} className={`grid grid-cols-[56px_1fr_auto] items-center gap-3 border-b border-mk-rule/70 py-2.5 text-[12px] ${x.state === 'This week' ? 'bg-mk-wash/60 -mx-2 px-2 rounded' : ''}`}>
            <span className="mk-num text-mk-muted">Week {x.w}</span>
            <span className="text-mk-ink">{x.topic}</span>
            <span className={`text-[11px] ${x.state === 'Taught' ? 'text-mk-green' : x.state === 'This week' ? 'font-semibold text-mk-blue' : 'text-mk-muted'}`}>
              {x.state}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap gap-2">
        <span className="mk-btn mk-btn-quiet h-8 px-3 text-[12px]">Draft a lesson note</span>
        <span className="mk-btn mk-btn-quiet h-8 px-3 text-[12px]">Set a 20-question test</span>
      </div>
    </AppFrame>
  );
}

/* 5b. Assessments: questions drafted, essays marked, integrity kept */
const RUBRIC = [
  ['Content and ideas', 5, 6],
  ['Organisation', 4, 5],
  ['Expression', 3, 5],
  ['Spelling and grammar', 2, 4],
] as const;

export function AssessmentsScene() {
  return (
    <div className="grid items-start gap-5 sm:grid-cols-[1.05fr_1fr]">
      <AppFrame page="New assessment">
        <p className="text-[12px] text-mk-muted">Lois drafted 20 questions from weeks 1 to 5</p>
        <p className="mt-1 text-[15px] font-bold text-mk-ink">JSS 2 Mathematics, mid-term test</p>
        <div className="mt-4 rounded-md border border-mk-rule p-3">
          <p className="text-[11px] text-mk-muted">Question 7 of 20, medium</p>
          <p className="mt-1.5 text-[12px] font-medium text-mk-ink">Simplify 3(2x + 4) − 2(x − 1).</p>
          <ul className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
            {['4x + 14', '4x + 10', '8x + 14', '4x + 12'].map((o, i) => (
              <li key={o} className={`rounded border px-2 py-1.5 ${i === 0 ? 'border-mk-green bg-emerald-50 font-semibold text-mk-green' : 'border-mk-rule text-mk-body'}`}>
                {String.fromCharCode(65 + i)}. {o}
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
          <span className="rounded-full border border-mk-rule px-2.5 py-1 text-mk-body">Swap question</span>
          <span className="rounded-full border border-mk-rule px-2.5 py-1 text-mk-body">Make it harder</span>
          <span className="rounded-full border border-mk-rule px-2.5 py-1 text-mk-body">Edit</span>
        </div>
        <p className="mt-4 border-t border-mk-rule pt-3 text-[11px] text-mk-muted">
          CBT mode on: students must stay in fullscreen, and every exit is logged.
        </p>
      </AppFrame>

      <div className="mk-paper p-4 sm:mt-10">
        <p className="text-[11px] text-mk-muted">Essay, “A day I will never forget”</p>
        <div className="mt-1 flex items-baseline justify-between">
          <p className="text-[13px] font-semibold text-mk-ink">Tolu Adebayo, JSS 2B</p>
          <p className="mk-num text-xl font-bold text-mk-ink">14<span className="text-sm font-medium text-mk-muted">/20</span></p>
        </div>
        <ul className="mt-3 space-y-2">
          {RUBRIC.map(([label, got, max]) => (
            <li key={label} className="text-[11px]">
              <div className="flex justify-between text-mk-body">
                <span>{label}</span>
                <span className="mk-num text-mk-ink">{got}/{max}</span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-mk-rule">
                <div className="h-full rounded-full bg-mk-blue" style={{ width: `${(got / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 rounded-md bg-mk-paper p-2.5 text-[11px] leading-relaxed text-mk-body">
          Vivid opening and a clear sequence of events. Watch tense changes in the middle paragraphs.
        </p>
        <div className="mt-3 flex gap-2">
          <span className="mk-btn mk-btn-primary h-8 flex-1 px-3 text-[12px]">Approve mark</span>
          <span className="mk-btn mk-btn-quiet h-8 px-3 text-[12px]">Adjust</span>
        </div>
      </div>
    </div>
  );
}
