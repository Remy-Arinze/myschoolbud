'use client';

import { useState } from 'react';
import { Settings } from 'lucide-react';
import toast from 'react-hot-toast';
import { useWorkingDays } from '@/hooks/useRuntimePolicies';
import { Button } from '@/components/ui/Button';
import { useGetSchoolSettingsQuery } from '@/lib/store/api/schoolSettingsApi';
import { useSchoolType } from '@/hooks/useSchoolType';
import { getScheduleFromBellTemplates } from '@/lib/utils/nigerianSchoolSchedule';
import { SchoolDayEditor } from '@/components/timetable/SchoolDayEditor';
import { useGetSessionsQuery, useGetMySchoolQuery } from '@/lib/store/api/schoolAdminApi';
import { buildTermOptions } from '@/lib/academic/buildTermOptions';
import {
  NumberField,
  PanelsSkeleton,
  RowsPanel,
  SaveBar,
  SettingRow,
  ToggleRow,
  useCanEditSettings,
  useDraft,
  useSaveSection,
} from '@/components/settings/kit';

type TimetableDraft = {
  maxPeriodsPerTeacherPerDay: number;
  maxPeriodsPerTeacherPerWeek: number;
  minPeriodsPerTeacherPerWeek: number;
  nearFullPercent: number;
  roomCapacityWarningEnabled: boolean;
  examBlackoutEnabled: boolean;
};

/** Lesson length comes from the school day below, so the old "default period length" is gone. */
export function TimetableSettingsTab() {
  const { currentType } = useSchoolType();
  const { data, isLoading } = useGetSchoolSettingsQuery();
  const [showSchoolDay, setShowSchoolDay] = useState(false);
  const workingDays = useWorkingDays();
  const { data: schoolResponse } = useGetMySchoolQuery();
  const schoolId = schoolResponse?.data?.id;
  const { data: sessionsResponse } = useGetSessionsQuery(
    { schoolId: schoolId!, schoolType: currentType || undefined },
    { skip: !schoolId },
  );
  const openTerms = buildTermOptions(sessionsResponse?.data, { schoolType: currentType || null })
    .filter((t) => t.status !== 'COMPLETED' && t.status !== 'ARCHIVED')
    .map((t) => ({ id: t.id, label: t.name }));

  const tp = data?.data?.timetablePolicy as Partial<TimetableDraft> | undefined;
  const saved: TimetableDraft | null = tp
    ? {
        maxPeriodsPerTeacherPerDay: tp.maxPeriodsPerTeacherPerDay ?? 6,
        maxPeriodsPerTeacherPerWeek: tp.maxPeriodsPerTeacherPerWeek ?? 30,
        minPeriodsPerTeacherPerWeek: tp.minPeriodsPerTeacherPerWeek ?? 18,
        nearFullPercent: tp.nearFullPercent ?? 90,
        roomCapacityWarningEnabled: tp.roomCapacityWarningEnabled !== false,
        examBlackoutEnabled: tp.examBlackoutEnabled !== false,
      }
    : null;
  const { draft, set, dirty, reset } = useDraft(saved);
  const { save, saving } = useSaveSection('timetable', 'Timetable settings saved');
  const canEdit = useCanEditSettings();

  if (isLoading || !draft) return <PanelsSkeleton />;

  const templates = (data?.data?.bellScheduleTemplates ?? []) as Array<{ schoolType: string; periods: unknown; isDefault?: boolean }>;
  const day = getScheduleFromBellTemplates(currentType ?? null, templates).periods;
  const dayLessons = day.filter((p) => p.type === 'LESSON').length;
  const sorted = [...day].sort((a, b) => a.startTime.localeCompare(b.startTime));
  const rangeWrong = draft.minPeriodsPerTeacherPerWeek > draft.maxPeriodsPerTeacherPerWeek;
  const nearFullAt = Math.ceil((draft.maxPeriodsPerTeacherPerWeek * draft.nearFullPercent) / 100);

  return (
    <div className="space-y-5">
      <RowsPanel title="School day" description="When the day starts and ends, how long lessons are, and where break, lunch and assembly fall.">
        <SettingRow label={sorted.length ? `${sorted[0].startTime} – ${sorted[sorted.length - 1].endTime}` : 'Not set yet'} hint={sorted.length ? `${dayLessons} lessons a day` : 'Set it before building timetables.'}>
          {canEdit && (
            <Button variant="outline" size="sm" onClick={() => setShowSchoolDay(true)} disabled={!currentType || !schoolId}>
              <Settings className="mr-1.5 h-4 w-4" />
              Change school day
            </Button>
          )}
        </SettingRow>
      </RowsPanel>
      {currentType && schoolId && (
        <SchoolDayEditor
          isOpen={showSchoolDay}
          onClose={() => setShowSchoolDay(false)}
          schoolId={schoolId}
          schoolType={currentType}
          periods={day}
          terms={openTerms}
          isSaved={templates.some((t) => t.schoolType === currentType)}
          workingDays={workingDays.length ? workingDays : undefined}
        />
      )}

      <RowsPanel title="Teaching load" description="Used to flag teachers with too much or too little. Nothing is blocked, and each teacher can have their own numbers.">
        <SettingRow label="Most lessons in a day">
          <NumberField ariaLabel="Most lessons in a day" disabled={!canEdit} value={draft.maxPeriodsPerTeacherPerDay} min={1} max={20} unit="lessons" onChange={(v) => set({ maxPeriodsPerTeacherPerDay: v ?? 1 })} />
        </SettingRow>
        <SettingRow label="Most lessons in a week" hint="Above this, a teacher shows as having too many.">
          <NumberField ariaLabel="Most lessons in a week" disabled={!canEdit} value={draft.maxPeriodsPerTeacherPerWeek} min={1} max={60} unit="lessons" onChange={(v) => set({ maxPeriodsPerTeacherPerWeek: v ?? 1 })} />
        </SettingRow>
        <SettingRow
          label="Fewest lessons in a week"
          hint={rangeWrong ? 'This is more than the most. Lower it, or raise the most.' : 'Below this, a teacher shows as free to take more classes.'}
          className={rangeWrong ? 'bg-amber-50/60' : undefined}
        >
          <NumberField ariaLabel="Fewest lessons in a week" disabled={!canEdit} value={draft.minPeriodsPerTeacherPerWeek} min={0} max={60} unit="lessons" onChange={(v) => set({ minPeriodsPerTeacherPerWeek: v ?? 0 })} />
        </SettingRow>
        <SettingRow label="Nearly full at" hint={`With these numbers, ${nearFullAt} lessons a week shows as nearly full.`}>
          <NumberField ariaLabel="Nearly full at" disabled={!canEdit} value={draft.nearFullPercent} min={50} max={100} unit="% of the most" onChange={(v) => set({ nearFullPercent: v ?? 90 })} />
        </SettingRow>
      </RowsPanel>

      <RowsPanel title="Rooms & exams">
        <ToggleRow label="Warn when a class is too big for its room" on={draft.roomCapacityWarningEnabled} disabled={!canEdit} onChange={(roomCapacityWarningEnabled) => set({ roomCapacityWarningEnabled })} />
        <ToggleRow label="Hide lesson timetables during exams" hint="Students see the exam timetable instead." on={draft.examBlackoutEnabled} disabled={!canEdit} onChange={(examBlackoutEnabled) => set({ examBlackoutEnabled })} />
      </RowsPanel>

      <SaveBar dirty={dirty} saving={saving} onReset={reset} onSave={() => (rangeWrong ? void toast.error('The fewest lessons is more than the most. Fix that first.') : void save(draft))} what="timetable changes" />
    </div>
  );
}
