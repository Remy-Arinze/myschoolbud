import type { CSSProperties } from 'react';

/**
 * Hero centrepiece: an end-of-term report sheet, the one document every Nigerian
 * parent knows. Scores write in once on load; the "released" stamp lands last.
 * Pure CSS animation (see .mk-ink / .mk-stamp in globals.css), so it's server-rendered
 * and the text is there for crawlers and no-JS visitors.
 */

const ROWS = [
  { subject: 'English Language', ca: 34, exam: 52, grade: 'A' },
  { subject: 'Mathematics', ca: 36, exam: 55, grade: 'A' },
  { subject: 'Basic Science', ca: 31, exam: 48, grade: 'A' },
  { subject: 'Civic Education', ca: 28, exam: 45, grade: 'A' },
  { subject: 'Business Studies', ca: 27, exam: 41, grade: 'B' },
  { subject: 'Basic Technology', ca: 30, exam: 44, grade: 'A' },
];

const START = 350;
const STEP = 120;

export function ReportCardScene() {
  const total = ROWS.reduce((s, r) => s + r.ca + r.exam, 0);
  const average = (total / ROWS.length).toFixed(1);
  const after = START + ROWS.length * STEP;

  return (
    <div
      role="img"
      aria-label={`Sample report sheet for Adaeze Okafor, JSS 2B, first term 2026/2027: total ${total}, average ${average}%, 3rd of 41 in class.`}
      className="relative mx-auto w-full max-w-[520px]"
    >
      {/* Receipt peeking out behind: the same school also collects fees here */}
      <div aria-hidden className="absolute -right-3 bottom-10 hidden w-[210px] rotate-[5deg] sm:block lg:-right-10">
        <div className="mk-paper mk-tear px-4 pb-6 pt-4">
          <p className="text-[11px] text-mk-muted">Receipt MSB-0193</p>
          <p className="mk-num mt-1 text-lg font-bold text-mk-ink">₦185,000</p>
          <p className="mt-1 text-[11px] font-semibold text-mk-green">Paid by bank transfer</p>
        </div>
      </div>

      <div aria-hidden className="mk-paper relative overflow-hidden p-5 sm:p-7 lg:-rotate-[1.2deg]">
        {/* Letterhead */}
        <div className="flex items-start gap-3 border-b-2 border-mk-ink pb-4">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-mk-blue text-[13px] font-extrabold text-mk-blue">
            GM
          </div>
          <div className="min-w-0">
            <p className="text-[15px] font-extrabold leading-tight tracking-[-0.01em] text-mk-ink sm:text-base">Greenfield Model College</p>
            <p className="text-[11px] text-mk-muted">Opebi Road, Ikeja, Lagos</p>
          </div>
          <div className="ml-auto text-right">
            <p className="text-[11px] font-semibold text-mk-ink">First term report</p>
            <p className="mk-num text-[11px] text-mk-muted">2026/2027 session</p>
          </div>
        </div>

        {/* Student */}
        <dl className="grid grid-cols-3 gap-3 py-4 text-[11px]">
          <div>
            <dt className="text-mk-muted">Student</dt>
            <dd className="mt-0.5 font-semibold text-mk-ink">Adaeze Okafor</dd>
          </div>
          <div>
            <dt className="text-mk-muted">Class</dt>
            <dd className="mt-0.5 font-semibold text-mk-ink">JSS 2B</dd>
          </div>
          <div>
            <dt className="text-mk-muted">Attendance</dt>
            <dd className="mk-num mt-0.5 font-semibold text-mk-ink">58 of 60 days</dd>
          </div>
        </dl>

        {/* Scores */}
        <table className="w-full text-[12px] sm:text-[13px]">
          <thead>
            <tr className="border-y border-mk-rule text-[10px] text-mk-muted sm:text-[11px]">
              <th className="py-2 text-left font-medium">Subject</th>
              <th className="py-2 text-right font-medium">CA /40</th>
              <th className="py-2 text-right font-medium">Exam /60</th>
              <th className="py-2 text-right font-medium">Total</th>
              <th className="py-2 pl-3 text-right font-medium">Grade</th>
            </tr>
          </thead>
          <tbody className="mk-num">
            {ROWS.map((r, i) => {
              const d = { '--d': `${START + i * STEP}ms` } as CSSProperties;
              return (
                <tr key={r.subject} className="border-b border-mk-rule/70">
                  <td className="py-[7px] text-mk-ink">{r.subject}</td>
                  <td className="py-[7px] text-right text-mk-body"><span className="mk-ink" style={d}>{r.ca}</span></td>
                  <td className="py-[7px] text-right text-mk-body"><span className="mk-ink" style={d}>{r.exam}</span></td>
                  <td className="py-[7px] text-right font-semibold text-mk-ink"><span className="mk-ink" style={d}>{r.ca + r.exam}</span></td>
                  <td className="py-[7px] pl-3 text-right font-bold text-mk-blue"><span className="mk-ink" style={d}>{r.grade}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Summary */}
        <div className="mk-num grid grid-cols-3 gap-3 border-b border-mk-rule py-4">
          <div>
            <p className="text-[10px] text-mk-muted sm:text-[11px]">Total</p>
            <p className="mk-ink text-lg font-bold text-mk-ink" style={{ '--d': `${after}ms` } as CSSProperties}>{total}</p>
          </div>
          <div>
            <p className="text-[10px] text-mk-muted sm:text-[11px]">Average</p>
            <p className="mk-ink text-lg font-bold text-mk-ink" style={{ '--d': `${after + 120}ms` } as CSSProperties}>{average}%</p>
          </div>
          <div>
            <p className="text-[10px] text-mk-muted sm:text-[11px]">Position</p>
            <p className="mk-ink text-lg font-bold text-mk-gold" style={{ '--d': `${after + 240}ms` } as CSSProperties}>
              3rd <span className="text-[12px] font-medium text-mk-muted">of 41</span>
            </p>
          </div>
        </div>

        {/* Comments */}
        <div className="space-y-2.5 pt-4 text-[11px] leading-relaxed sm:text-[12px]">
          <p className="text-mk-body">
            <span className="font-semibold text-mk-ink">Form teacher: </span>
            Adaeze is focused and helps others in class. More practice in Business Studies will lift her further.
          </p>
          <p className="text-mk-body">
            <span className="font-semibold text-mk-ink">Principal: </span>
            An excellent term. Keep it up.
          </p>
        </div>

        {/* Release stamp */}
        <div
          className="mk-stamp pointer-events-none absolute bottom-6 right-5 rounded-md border-[2.5px] border-mk-blue/80 px-3 py-1.5 text-center text-mk-blue/90 sm:right-7"
          style={{ '--d': `${after + 520}ms` } as CSSProperties}
        >
          <p className="text-[13px] font-extrabold leading-none tracking-[0.04em]">RELEASED</p>
          <p className="mk-num mt-1 text-[10px] font-semibold leading-none">18 DEC 2026</p>
        </div>
      </div>
    </div>
  );
}
