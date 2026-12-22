'use client';

import { useGetSchoolSettingsQuery, useGetAuditLogsQuery } from '@/lib/store/api/schoolSettingsApi';
import { formatMinutes } from '@/components/auth/IdleSignOut';
import {
  NumberField,
  Panel,
  PanelsSkeleton,
  RowsPanel,
  SaveBar,
  Select,
  SettingRow,
  ToggleRow,
  text,
  useCanEditSettings,
  useDraft,
  useSaveSection,
} from '@/components/settings/kit';

type SecurityDraft = {
  sessionTimeoutMinutes: number;
  passwordMinLength: number;
  passwordRequireSpecialChar: boolean;
};

const TIMEOUTS = [15, 30, 60, 120, 240, 480, 720, 1440];

/**
 * Only settings that do something are shown. Retention periods, forced password resets, photo
 * consent and email checks for sensitive changes are stored but not built yet, so they're hidden.
 */
export function SecuritySettingsTab() {
  const { data, isLoading } = useGetSchoolSettingsQuery();
  const { data: auditData } = useGetAuditLogsQuery();
  const sp = data?.data?.securityPolicy as Partial<SecurityDraft> | undefined;
  const saved: SecurityDraft | null = sp
    ? {
        sessionTimeoutMinutes: sp.sessionTimeoutMinutes ?? 480,
        passwordMinLength: sp.passwordMinLength ?? 8,
        passwordRequireSpecialChar: sp.passwordRequireSpecialChar !== false,
      }
    : null;
  const { draft, set, dirty, reset } = useDraft(saved);
  const { save, saving } = useSaveSection('security', 'Security settings saved');
  const canEdit = useCanEditSettings();

  if (isLoading || !draft) return <PanelsSkeleton />;

  const audits = [
    ...(auditData?.data?.studentAudits ?? []).slice(0, 10),
    ...(auditData?.data?.profileAudits ?? []).slice(0, 10),
  ]
    .map((a: { id: string; action?: string; event?: string; createdAt: string }) => a)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="space-y-5">
      <RowsPanel title="Signing in" description="Applies to principals, admins and teachers.">
        <SettingRow
          label="Sign out after inactivity"
          hint={
            draft.sessionTimeoutMinutes
              ? `Anyone idle for ${formatMinutes(draft.sessionTimeoutMinutes)} is signed out, with a minute's warning. Useful on shared staff-room computers.`
              : 'Staff stay signed in until they sign out.'
          }
        >
          <Select
            ariaLabel="Sign out after inactivity"
            disabled={!canEdit}
            value={draft.sessionTimeoutMinutes}
            onChange={(sessionTimeoutMinutes) => set({ sessionTimeoutMinutes })}
            options={[...TIMEOUTS.map((m) => ({ value: m, label: `After ${formatMinutes(m)}` })), { value: 0, label: 'Never' }]}
          />
        </SettingRow>
        <SettingRow label="Shortest password" hint="Applies when someone sets or changes a password. 8 is the least we allow.">
          <NumberField
            ariaLabel="Shortest password"
            disabled={!canEdit}
            value={draft.passwordMinLength}
            min={8}
            max={64}
            unit="characters"
            onChange={(v) => set({ passwordMinLength: v ?? 8 })}
          />
        </SettingRow>
        <ToggleRow
          label="Passwords need a symbol"
          hint="Such as ! or #, as well as letters and numbers."
          on={draft.passwordRequireSpecialChar}
          disabled={!canEdit}
          onChange={(passwordRequireSpecialChar) => set({ passwordRequireSpecialChar })}
        />
      </RowsPanel>

      <Panel title="Recent record access" description="The latest views and changes to student and staff records." bodyClassName="p-0">
        {audits.length ? (
          <ul className="max-h-72 divide-y divide-[var(--light-border)] overflow-y-auto">
            {audits.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-2.5" style={text.small}>
                <span className="text-[var(--light-text-primary)]">{humanise(a.action ?? a.event ?? 'Change')}</span>
                <span className="shrink-0 text-[var(--light-text-muted)]">{new Date(a.createdAt).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-6 text-center text-[var(--light-text-muted)]" style={text.small}>
            Nothing yet.
          </p>
        )}
      </Panel>

      <SaveBar dirty={dirty} saving={saving} onReset={reset} onSave={() => save(draft)} what="security changes" />
    </div>
  );
}

/** "STUDENT_RECORD_VIEWED" → "Student record viewed" */
function humanise(code: string) {
  const s = code.replace(/[_-]+/g, ' ').toLowerCase().trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}
