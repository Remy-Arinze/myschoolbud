'use client';

import { useGetSchoolSettingsQuery } from '@/lib/store/api/schoolSettingsApi';
import {
  PanelsSkeleton,
  RowsPanel,
  SaveBar,
  Select,
  SettingRow,
  ToggleRow,
  inputCls,
  useCanEditSettings,
  useDraft,
  useSaveSection,
} from '@/components/settings/kit';
import { cn } from '@/lib/utils';

type CommsDraft = {
  emailSenderName: string;
  enabledChannels: string[];
  eventTriggers: Record<string, boolean>;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  quietHoursTimezone: string;
};

// "Student marked absent" returns with roll call (dashboard plan Phase 10); its saved value is kept.
const TRIGGERS = [
  { key: 'GRADE_PUBLISHED', label: 'Results released', hint: 'Students hear when their report card is out.' },
  { key: 'FEE_DUE', label: 'Fee bills and reminders', hint: 'New bills, and reminders before and after due dates.' },
  { key: 'ADMISSION_RECEIVED', label: 'New admission application', hint: 'Admins with admissions access hear about each one.' },
  { key: 'TRANSFER_APPROVED', label: 'Transfer approved', hint: 'Both schools hear when a transfer goes through.' },
] as const;

const CHANNELS = [
  { value: 'IN_APP', label: 'In Schoolbud', hint: 'The bell in the top bar. Always kept, so nothing is missed.', locked: true },
  { value: 'PUSH', label: 'Phone and browser alerts', hint: 'Paused during quiet hours.' },
  { value: 'EMAIL', label: 'Email', hint: 'Sent from Schoolbud in your school’s name.' },
];

const ZONES = ['Africa/Lagos', 'Africa/Accra', 'Africa/Abidjan', 'Africa/Nairobi', 'Africa/Johannesburg', 'Africa/Cairo', 'Europe/London'];

export function CommunicationsSettingsTab() {
  const { data, isLoading } = useGetSchoolSettingsQuery();
  const np = data?.data?.notificationPolicy as Partial<CommsDraft> | undefined;
  const saved: CommsDraft | null = np
    ? {
        emailSenderName: np.emailSenderName ?? '',
        enabledChannels: np.enabledChannels ?? ['EMAIL', 'IN_APP', 'PUSH'],
        eventTriggers: (np.eventTriggers as Record<string, boolean>) ?? {},
        quietHoursStart: np.quietHoursStart ?? null,
        quietHoursEnd: np.quietHoursEnd ?? null,
        quietHoursTimezone: np.quietHoursTimezone ?? 'Africa/Lagos',
      }
    : null;
  const { draft, set, dirty, reset } = useDraft(saved);
  const { save, saving } = useSaveSection('communications', 'Communication settings saved');
  const canEdit = useCanEditSettings();

  if (isLoading || !draft) return <PanelsSkeleton />;

  const channelOn = (v: string) => draft.enabledChannels.includes(v);
  const setChannel = (v: string, on: boolean) =>
    set({ enabledChannels: CHANNELS.map((c) => c.value).filter((c) => (c === v ? on : c === 'IN_APP' || channelOn(c))) });
  const quiet = !!(draft.quietHoursStart && draft.quietHoursEnd);
  const zones = ZONES.includes(draft.quietHoursTimezone) ? ZONES : [draft.quietHoursTimezone, ...ZONES];

  const submit = () => {
    // The same start and end would mean "quiet all day": treat it as no quiet hours
    const sameTimes = !!draft.quietHoursStart && draft.quietHoursStart === draft.quietHoursEnd;
    void save({
      ...draft,
      enabledChannels: [...new Set(['IN_APP', ...draft.enabledChannels])],
      emailSenderName: draft.emailSenderName.trim() || null,
      ...(sameTimes ? { quietHoursStart: null, quietHoursEnd: null } : {}),
    });
  };

  return (
    <div className="space-y-5">
      <RowsPanel title="How we reach people" description="Staff, students and families get notices through these.">
        {CHANNELS.map((c) => (
          <ToggleRow key={c.value} label={c.label} hint={c.hint} on={c.locked || channelOn(c.value)} disabled={!canEdit || c.locked} onChange={(on) => setChannel(c.value, on)} />
        ))}
        {channelOn('EMAIL') && (
          <SettingRow label="Email sender name" hint="What people see in the From line. Leave empty to use your school's name.">
            <input
              className={cn(inputCls, 'sm:w-64')}
              value={draft.emailSenderName}
              maxLength={80}
              disabled={!canEdit}
              placeholder="e.g. Lagos Model College"
              onChange={(e) => set({ emailSenderName: e.target.value })}
            />
          </SettingRow>
        )}
      </RowsPanel>

      <RowsPanel title="What we notify about" description="Turn off anything your school would rather not send.">
        {TRIGGERS.map((t) => (
          <ToggleRow
            key={t.key}
            label={t.label}
            hint={t.hint}
            on={draft.eventTriggers[t.key] !== false}
            disabled={!canEdit}
            onChange={(on) => set({ eventTriggers: { ...draft.eventTriggers, [t.key]: on } })}
          />
        ))}
      </RowsPanel>

      <RowsPanel title="Quiet hours" description="No phone or browser alerts in these hours. Everything still arrives in Schoolbud.">
        <ToggleRow
          label="Use quiet hours"
          hint={quiet ? `From ${draft.quietHoursStart} to ${draft.quietHoursEnd}, ${draft.quietHoursTimezone.split('/')[1]?.replace('_', ' ')} time.` : 'Alerts can arrive at any time.'}
          on={quiet}
          disabled={!canEdit}
          onChange={(on) => set(on ? { quietHoursStart: '20:00', quietHoursEnd: '07:00' } : { quietHoursStart: null, quietHoursEnd: null })}
        />
        {quiet && (
          <>
            <SettingRow label="From" hint="Overnight works too, such as 20:00 to 07:00.">
              <span className="flex items-center gap-2">
                <input type="time" aria-label="Quiet from" className={cn(inputCls, 'w-32')} disabled={!canEdit} value={draft.quietHoursStart ?? ''} onChange={(e) => set({ quietHoursStart: e.target.value || null })} />
                <span className="text-[var(--light-text-muted)]">to</span>
                <input type="time" aria-label="Quiet until" className={cn(inputCls, 'w-32')} disabled={!canEdit} value={draft.quietHoursEnd ?? ''} onChange={(e) => set({ quietHoursEnd: e.target.value || null })} />
              </span>
            </SettingRow>
            <SettingRow label="Time zone">
              <Select ariaLabel="Time zone" disabled={!canEdit} value={draft.quietHoursTimezone} onChange={(quietHoursTimezone) => set({ quietHoursTimezone })} options={zones.map((z) => ({ value: z, label: z.replace('_', ' ') }))} />
            </SettingRow>
          </>
        )}
      </RowsPanel>

      <SaveBar dirty={dirty} saving={saving} onReset={reset} onSave={submit} what="notification changes" />
    </div>
  );
}
