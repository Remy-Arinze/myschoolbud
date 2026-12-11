'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { DayOfWeek, TimetablePeriod } from '@/lib/store/api/schoolAdminApi';

const DAY_LABEL: Record<string, string> = {
  MONDAY: 'Monday', TUESDAY: 'Tuesday', WEDNESDAY: 'Wednesday', THURSDAY: 'Thursday',
  FRIDAY: 'Friday', SATURDAY: 'Saturday', SUNDAY: 'Sunday',
};
const GAP_LABEL: Record<string, string> = { BREAK: 'Break', LUNCH: 'Lunch', ASSEMBLY: 'Assembly' };

export type PrintSheet = {
  /** e.g. "JSS 1 A" or "Ada Obi" */
  title: string;
  /** Class sheets show the teacher under each subject; teacher sheets show the class. */
  kind: 'class' | 'teacher';
  periods: TimetablePeriod[];
  /** For teacher sheets: the class each period belongs to. */
  classLabel?: (p: TimetablePeriod) => string;
};

interface TimetablePrintProps {
  sheets: PrintSheet[];
  schoolName?: string;
  termLabel?: string;
  days: DayOfWeek[];
  /** Called once the print dialog closes (printed, saved as PDF or cancelled). */
  onDone: () => void;
}

/**
 * Clean A4 pages, one timetable per page, sent straight to the browser's print dialog
 * (which also offers "Save as PDF"). Nothing else on the screen is printed.
 */
export function TimetablePrint({ sheets, schoolName, termLabel, days, onDone }: TimetablePrintProps) {
  const [host] = useState(() => {
    if (typeof document === 'undefined') return null;
    const el = document.createElement('div');
    el.id = 'timetable-print';
    return el;
  });
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    if (!host) return;
    document.body.appendChild(host);
    const finish = () => done.current();
    window.addEventListener('afterprint', finish);
    // Let the pages render before the dialog opens
    const t = window.setTimeout(() => window.print(), 150);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('afterprint', finish);
      host.remove();
    };
  }, [host]);

  if (!host) return null;
  const printed = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  return createPortal(
    <>
      <style>{`
        #timetable-print { display: none; }
        @media print {
          @page { size: A4 landscape; margin: 10mm; }
          body > *:not(#timetable-print) { display: none !important; }
          #timetable-print { display: block !important; color: #000; font-family: system-ui, sans-serif; }
          #timetable-print .sheet { break-after: page; page-break-after: always; }
          #timetable-print .sheet:last-child { break-after: auto; page-break-after: auto; }
          #timetable-print table { width: 100%; border-collapse: collapse; table-layout: fixed; }
          #timetable-print th, #timetable-print td { border: 1px solid #999; padding: 4px 6px; vertical-align: top; font-size: 10.5px; }
          #timetable-print th { background: #f1f1f1; text-align: left; font-weight: 600; }
          #timetable-print td.time { width: 68px; white-space: nowrap; color: #333; }
          #timetable-print tr.gap td { background: #f6f6f6; text-align: center; color: #444; font-size: 9.5px; letter-spacing: .06em; text-transform: uppercase; padding: 2px; }
          #timetable-print .subj { font-weight: 600; }
          #timetable-print .sub { color: #444; font-size: 9.5px; }
          #timetable-print td.closed { background: #fafafa; }
        }
      `}</style>
      {sheets.map((sheet, i) => (
        <section key={i} className="sheet">
          <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 8 }}>
            <div>
              {schoolName && <div style={{ fontSize: 11, color: '#444' }}>{schoolName}</div>}
              <div style={{ fontSize: 18, fontWeight: 700 }}>{sheet.title}</div>
            </div>
            <div style={{ fontSize: 11, color: '#444', textAlign: 'right' }}>
              {termLabel && <div>{termLabel}</div>}
              <div>Printed {printed}</div>
            </div>
          </header>
          <SheetTable sheet={sheet} days={days} />
        </section>
      ))}
    </>,
    host,
  );
}

function SheetTable({ sheet, days }: { sheet: PrintSheet; days: DayOfWeek[] }) {
  // One row per time; a time with only breaks on every day is a full-width break row
  const times = [...new Map(sheet.periods.map((p) => [`${p.startTime}-${p.endTime}`, p])).values()]
    .map((p) => ({ start: p.startTime, end: p.endTime }))
    .sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
  const at = (day: string, start: string, end: string) =>
    sheet.periods.filter((p) => p.dayOfWeek === day && p.startTime === start && p.endTime === end);

  if (times.length === 0) {
    return <p style={{ fontSize: 12 }}>No lessons this term.</p>;
  }
  return (
    <table>
      <thead>
        <tr>
          <th style={{ width: 68 }}>Time</th>
          {days.map((d) => (
            <th key={d}>{DAY_LABEL[d] ?? d}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {times.map(({ start, end }) => {
          const all = sheet.periods.filter((p) => p.startTime === start && p.endTime === end);
          const gap = all.length > 0 && all.every((p) => p.type !== 'LESSON');
          if (gap && sheet.kind === 'class') {
            return (
              <tr key={`${start}-${end}`} className="gap">
                <td className="time">{start}–{end}</td>
                <td colSpan={days.length}>{GAP_LABEL[all[0].type] ?? 'Break'}</td>
              </tr>
            );
          }
          if (gap) return null; // a teacher's sheet shows only their lessons
          return (
            <tr key={`${start}-${end}`}>
              <td className="time">{start}–{end}</td>
              {days.map((d) => {
                const here = at(d, start, end).filter((p) => p.type === 'LESSON');
                if (here.length === 0) {
                  return <td key={d} className={sheet.kind === 'class' && all.length > 0 && at(d, start, end).length === 0 ? 'closed' : undefined} />;
                }
                return (
                  <td key={d}>
                    {here.map((p, j) => {
                      const subject = p.subjectName || p.courseName;
                      const extra = sheet.kind === 'class' ? p.teacherName : sheet.classLabel?.(p);
                      return (
                        <div key={j}>
                          {subject && <div className="subj">{subject}</div>}
                          {subject && extra && <div className="sub">{extra}</div>}
                          {subject && p.roomName && <div className="sub">{p.roomName}</div>}
                        </div>
                      );
                    })}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
