'use client';

import { useWorkingDays } from '@/hooks/useRuntimePolicies';
import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { SettingsSection, settingsText } from '@/components/settings/SettingsSection';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Checkbox } from '@/components/ui/Checkbox';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useGetSchoolSettingsQuery, useUpdateSettingsSectionMutation } from '@/lib/store/api/schoolSettingsApi';
import { useSchoolType } from '@/hooks/useSchoolType';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import { getScheduleFromBellTemplates } from '@/lib/utils/nigerianSchoolSchedule';
import { Loader2, Save, Settings } from 'lucide-react';
import { SchoolDayEditor } from '@/components/timetable/SchoolDayEditor';
import { useGetSessionsQuery, useGetMySchoolQuery } from '@/lib/store/api/schoolAdminApi';
import { buildTermOptions } from '@/lib/academic/buildTermOptions';

export function TimetableSettingsTab() {
  const { currentType } = useSchoolType();
  const { data, isLoading, refetch } = useGetSchoolSettingsQuery();
  const [updateSection, { isLoading: isSaving }] = useUpdateSettingsSectionMutation();
  const [policy, setPolicy] = useState<Record<string, unknown>>({});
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

  useEffect(() => {
    if (data?.data?.timetablePolicy) setPolicy(data.data.timetablePolicy as Record<string, unknown>);
  }, [data]);

  const save = async () => {
    try {
      await updateSection({ section: 'timetable', body: policy }).unwrap();
      toast.success('Timetable settings saved.');
      refetch();
    } catch {
      toast.error('Failed to save.');
    }
  };

  if (isLoading) return <LoadingSpinner />;

  const templates = (data?.data?.bellScheduleTemplates ?? []) as Array<{ schoolType: string; periods: unknown; isDefault?: boolean }>;
  const day = getScheduleFromBellTemplates(currentType ?? null, templates).periods;
  const dayLessons = day.filter((p) => p.type === 'LESSON').length;
  const sorted = [...day].sort((a, b) => a.startTime.localeCompare(b.startTime));

  return (
    <div className="space-y-8">
      <SettingsSection title="Period Structure" description="Default values for master schedule generation.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><Label>Default period length (minutes)</Label><Input type="number" value={Number(policy.defaultPeriodLengthMinutes ?? 40)} onChange={(e) => setPolicy((p) => ({ ...p, defaultPeriodLengthMinutes: Number(e.target.value) }))} /></div>
          <div><Label>Max periods per teacher per day</Label><Input type="number" value={Number(policy.maxPeriodsPerTeacherPerDay ?? 6)} onChange={(e) => setPolicy((p) => ({ ...p, maxPeriodsPerTeacherPerDay: Number(e.target.value) }))} /></div>
          <div><Label>Most lessons a teacher should take a week</Label><Input type="number" value={Number(policy.maxPeriodsPerTeacherPerWeek ?? 30)} onChange={(e) => setPolicy((p) => ({ ...p, maxPeriodsPerTeacherPerWeek: Number(e.target.value) }))} /><p className="mt-1 text-[11px] text-light-text-muted">Above this, we flag the teacher as having too many lessons. Nothing is blocked.</p></div>
          <div><Label>Fewest lessons a teacher should take a week</Label><Input type="number" value={Number(policy.minPeriodsPerTeacherPerWeek ?? 18)} onChange={(e) => setPolicy((p) => ({ ...p, minPeriodsPerTeacherPerWeek: Number(e.target.value) }))} /><p className="mt-1 text-[11px] text-light-text-muted">Below this, we show the teacher as having free time to take more classes.</p></div>
          <div><Label>Call a teacher nearly full at (% of the most)</Label><Input type="number" value={Number(policy.nearFullPercent ?? 90)} onChange={(e) => setPolicy((p) => ({ ...p, nearFullPercent: Number(e.target.value) }))} /><p className="mt-1 text-[11px] text-light-text-muted">At 90% of 30, a teacher with 27 lessons shows as nearly full. Each teacher can have their own numbers in their sheet.</p></div>
        </div>
        <div className="mt-3 space-y-2">
          <label className="flex items-center gap-2"><Checkbox checked={policy.roomCapacityWarningEnabled !== false} onCheckedChange={(v) => setPolicy((p) => ({ ...p, roomCapacityWarningEnabled: !!v }))} /> Warn when room capacity exceeded</label>
          <label className="flex items-center gap-2"><Checkbox checked={policy.examBlackoutEnabled !== false} onCheckedChange={(v) => setPolicy((p) => ({ ...p, examBlackoutEnabled: !!v }))} /> Hide lesson timetables during exam period</label>
        </div>
      </SettingsSection>

      <SettingsSection title="School day" description="When the day starts and ends, how long lessons are, and where break, lunch and assembly fall.">
        <p className="mb-3 text-light-text-secondary dark:text-dark-text-secondary" style={settingsText.body}>
          {sorted.length ? `${sorted[0].startTime} – ${sorted[sorted.length - 1].endTime} · ${dayLessons} lessons a day` : 'Not set yet'}
        </p>
        <PermissionGate resource={PermissionResource.SETTINGS} type={PermissionType.WRITE}>
          <Button variant="outline" onClick={() => setShowSchoolDay(true)} disabled={!currentType || !schoolId}>
            <Settings className="h-4 w-4 mr-2" />Change school day
          </Button>
        </PermissionGate>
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
      </SettingsSection>

      <PermissionGate resource={PermissionResource.SETTINGS} type={PermissionType.WRITE}>
        <Button onClick={save} disabled={isSaving}>{isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}Save timetable settings</Button>
      </PermissionGate>
    </div>
  );
}
