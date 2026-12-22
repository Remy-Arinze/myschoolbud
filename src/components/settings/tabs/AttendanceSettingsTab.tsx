'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { SettingsSection, settingsText, saveErrorMessage } from '@/components/settings/SettingsSection';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useGetSchoolSettingsQuery, useUpdateSettingsSectionMutation } from '@/lib/store/api/schoolSettingsApi';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import { Loader2, Save } from 'lucide-react';
import { ChoiceChecks } from '@/components/settings/ChoiceChecks';

export function AttendanceSettingsTab() {
  const { data, isLoading, refetch } = useGetSchoolSettingsQuery();
  const [updateSection, { isLoading: isSaving }] = useUpdateSettingsSectionMutation();
  const [policy, setPolicy] = useState<Record<string, unknown>>({});

  useEffect(() => {
    if (data?.data?.attendancePolicy) setPolicy(data.data.attendancePolicy as Record<string, unknown>);
  }, [data]);

  const save = async () => {
    try {
      await updateSection({ section: 'attendance', body: policy }).unwrap();
      toast.success('Attendance policy saved.');
      refetch();
    } catch (err) {
      toast.error(saveErrorMessage(err));
    }
  };

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="space-y-8">
      <SettingsSection title="Registers" description="Each class takes one register per school day. Weekends, the half-term break and holidays on the calendar need none.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Teachers can change a register for (hours)</Label>
            <Input type="number" value={Number(policy.markingWindowHours ?? 24)} onChange={(e) => setPolicy((p) => ({ ...p, markingWindowHours: Number(e.target.value) }))} />
            <p className="mt-1 text-light-text-secondary dark:text-dark-text-secondary" style={settingsText.small}>Counted from the end of that school day. 0 means the same day only. Admins can always fix a register.</p>
          </div>
          <div>
            <Label>Minimum attendance (%)</Label>
            <Input type="number" value={Number(policy.minAttendancePercent ?? 75)} onChange={(e) => setPolicy((p) => ({ ...p, minAttendancePercent: Number(e.target.value) }))} />
            <p className="mt-1 text-light-text-secondary dark:text-dark-text-secondary" style={settingsText.small}>Students under this for the term are listed on the Attendance page.</p>
          </div>
        </div>
      </SettingsSection>

      <SettingsSection title="Register marks" description="What a student can be marked as. Present and Late count as in school on report cards.">
        <ChoiceChecks
          choices={[
            { value: 'PRESENT', label: 'Present', locked: true },
            { value: 'ABSENT', label: 'Absent', locked: true },
            { value: 'LATE', label: 'Late' },
            { value: 'EXCUSED', label: 'Excused' },
            { value: 'SICK', label: 'Sick' },
          ]}
          value={(policy.statusOptions as string[] | undefined) ?? ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED', 'SICK']}
          onChange={(statusOptions) => setPolicy((p) => ({ ...p, statusOptions }))}
        />
      </SettingsSection>

      <PermissionGate resource={PermissionResource.SETTINGS} type={PermissionType.WRITE}>
        <Button onClick={save} disabled={isSaving}>{isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}Save attendance settings</Button>
      </PermissionGate>
    </div>
  );
}
