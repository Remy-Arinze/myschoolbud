'use client';

import { useMemo, useRef, useState } from 'react';
import { Printer, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal, useEscapeToClose } from '@/components/ui/Modal';
import type { DayOfWeek, TimetablePeriod } from '@/lib/store/api/schoolAdminApi';
import { TimetablePrint, type PrintSheet } from './TimetablePrint';

interface TimetablePrintMenuProps {
  classes: Array<{ id: string; name: string }>;
  timetablesByClass: Record<string, TimetablePeriod[]>;
  selectedClassId?: string | null;
  schoolName?: string;
  termLabel?: string;
  days: DayOfWeek[];
}

const hasLessons = (list?: TimetablePeriod[]) =>
  !!list?.some((p) => p.type === 'LESSON' && (p.subjectId || p.courseId || p.optionBlockId));

/** "Print" with the three things schools print: this class, a teacher, or everything. */
export function TimetablePrintMenu({ classes, timetablesByClass, selectedClassId, schoolName, termLabel, days }: TimetablePrintMenuProps) {
  const [open, setOpen] = useState(false);
  const [pickTeacher, setPickTeacher] = useState(false);
  const [teacherChoice, setTeacherChoice] = useState('ALL');
  const [sheets, setSheets] = useState<PrintSheet[] | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  useEscapeToClose(open, () => setOpen(false));

  const withTimetable = useMemo(
    () => classes.filter((c) => hasLessons(timetablesByClass[c.id])),
    [classes, timetablesByClass],
  );
  const classLabel = useMemo(() => new Map(classes.map((c) => [c.id, c.name])), [classes]);
  const labelOf = (p: TimetablePeriod) => classLabel.get(p.classArmId || p.classId || '') ?? p.className ?? '';

  // Teachers with at least one lesson, from the timetables themselves
  const teachers = useMemo(() => {
    const map = new Map<string, { id: string; name: string; periods: TimetablePeriod[] }>();
    for (const list of Object.values(timetablesByClass)) {
      for (const p of list) {
        // An option block: each group's teacher has it once, whichever arm it sits in
        if (p.optionBlockId) {
          for (const o of p.blockOptions ?? []) {
            if (!o.teacherId) continue;
            if (!map.has(o.teacherId)) map.set(o.teacherId, { id: o.teacherId, name: o.teacherName || 'Teacher', periods: [] });
            const mine = map.get(o.teacherId)!;
            const already = mine.periods.some(
              (x) => x.optionBlockId === p.optionBlockId && x.dayOfWeek === p.dayOfWeek && x.startTime === p.startTime,
            );
            if (!already) {
              mine.periods.push({
                ...p,
                subjectId: o.subjectId,
                subjectName: o.subjectName,
                teacherId: o.teacherId,
                // "SS 1 · Block A": the level (arm name without its letter) and the block
                className: `${(p.classArmName ?? '').replace(/\s+\S+$/, '')} · ${p.subjectName ?? 'Block'}`.replace(/^ · /, ''),
                classArmId: undefined,
                classId: undefined,
              });
            }
          }
          continue;
        }
        if (p.type !== 'LESSON' || !p.teacherId || !(p.subjectId || p.courseId)) continue;
        if (!map.has(p.teacherId)) map.set(p.teacherId, { id: p.teacherId, name: p.teacherName || 'Teacher', periods: [] });
        map.get(p.teacherId)!.periods.push(p);
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [timetablesByClass]);

  const classSheet = (c: { id: string; name: string }): PrintSheet => ({
    title: c.name, kind: 'class', periods: timetablesByClass[c.id] ?? [],
  });
  const teacherSheet = (t: (typeof teachers)[number]): PrintSheet => ({
    title: t.name, kind: 'teacher', periods: t.periods, classLabel: labelOf,
  });

  const selected = withTimetable.find((c) => c.id === selectedClassId);
  const disabled = withTimetable.length === 0;

  const printNow = (next: PrintSheet[]) => {
    setOpen(false);
    setPickTeacher(false);
    setSheets(next);
  };

  return (
    <div className="relative" ref={menuRef}>
      <Button
        variant="secondary"
        size="sm"
        disabled={disabled}
        title={disabled ? 'Nothing to print yet' : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Printer className="mr-1.5 h-4 w-4" />
        Print
        <ChevronDown className="ml-1 h-3.5 w-3.5" />
      </Button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden />
          <div
            role="menu"
            className="absolute right-0 z-40 mt-1 w-60 rounded-xl border border-light-border bg-white p-1 dark:border-dark-border dark:bg-dark-surface"
          >
            {selected && (
              <MenuItem onClick={() => printNow([classSheet(selected)])} title={selected.name} hint="This class's week" />
            )}
            <MenuItem
              onClick={() => printNow(withTimetable.map(classSheet))}
              title="Every class"
              hint={`${withTimetable.length} timetable${withTimetable.length === 1 ? '' : 's'}, one per page`}
            />
            {teachers.length > 0 && (
              <MenuItem
                onClick={() => {
                  setOpen(false);
                  setPickTeacher(true);
                }}
                title="Teachers…"
                hint="One teacher, or all of them"
              />
            )}
            <p className="px-3 pb-1.5 pt-2 text-[11px] text-light-text-muted">
              A4 pages. Choose &ldquo;Save as PDF&rdquo; in the print window to share a file.
            </p>
          </div>
        </>
      )}

      <Modal
        isOpen={pickTeacher}
        onClose={() => setPickTeacher(false)}
        title="Print teacher timetables"
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPickTeacher(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() =>
                printNow(
                  teacherChoice === 'ALL'
                    ? teachers.map(teacherSheet)
                    : teachers.filter((t) => t.id === teacherChoice).map(teacherSheet),
                )
              }
            >
              <Printer className="mr-1.5 h-4 w-4" />
              Print
            </Button>
          </div>
        }
      >
        <label className="mb-1.5 block text-[13px] font-medium text-light-text-secondary dark:text-dark-text-secondary" htmlFor="print-teacher">
          Teacher
        </label>
        <select
          id="print-teacher"
          value={teacherChoice}
          onChange={(e) => setTeacherChoice(e.target.value)}
          className="h-10 w-full rounded-lg border border-light-border bg-white px-3 text-[14px] dark:border-dark-border dark:bg-dark-surface"
        >
          <option value="ALL">Every teacher ({teachers.length}, one per page)</option>
          {teachers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} · {t.periods.length} lesson{t.periods.length === 1 ? '' : 's'}
            </option>
          ))}
        </select>
      </Modal>

      {sheets && (
        <TimetablePrint sheets={sheets} schoolName={schoolName} termLabel={termLabel} days={days} onDone={() => setSheets(null)} />
      )}
    </div>
  );
}

function MenuItem({ title, hint, onClick }: { title: string; hint: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="block w-full rounded-lg px-3 py-2 text-left hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
    >
      <span className="block text-[14px] text-light-text-primary dark:text-dark-text-primary">{title}</span>
      <span className="block text-[12px] text-light-text-muted">{hint}</span>
    </button>
  );
}
