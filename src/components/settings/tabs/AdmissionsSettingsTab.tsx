'use client';

import { useGetSchoolSettingsQuery, type AdmissionPolicy } from '@/lib/store/api/schoolSettingsApi';
import { Segmented } from '@/components/ui/Segmented';
import {
  NumberField,
  Panel,
  PanelsSkeleton,
  RowsPanel,
  SaveBar,
  SettingRow,
  Toggle,
  ToggleRow,
  inputCls,
  text,
  useCanEditSettings,
  useDraft,
  useSaveSection,
} from '@/components/settings/kit';
import { cn } from '@/lib/utils';
import { TransitionLink } from '@/components/ui/PageTransition';
import { useSchoolId } from '@/components/admissions/shared';
import { useGetApplicationFeeAvailabilityQuery } from '@/lib/store/api/admissionStagesApi';

type Field = NonNullable<AdmissionPolicy['formFields']>[number];
type AdmissionsDraft = {
  applicationsOpen: boolean;
  applicationDeadline: string | null;
  tacExpiryDays: number;
  transferPolicy: AdmissionPolicy['transferPolicy'];
  formFields: Field[];
  offerValidDays: number;
  /** '' means the default letter */
  offerLetterTemplate: string;
  applicationFee: number | null;
};

const FIELD_LABEL: Record<string, string> = {
  parentName: 'parent’s name',
  studentName: 'child’s full name',
  studentFirstName: 'child’s first name',
  className: 'class offered',
  schoolName: 'school name',
  session: 'session',
  expiryDate: 'reply-by date',
};

/** Fields every application needs, whatever the school picks. */
const ALWAYS = new Set(['firstName', 'lastName']);

const TRANSFER: Array<{ value: AdmissionPolicy['transferPolicy']; label: string; hint: string }> = [
  { value: 'MANUAL_REVIEW', label: 'We review each one', hint: 'A student arriving with a transfer code waits for an admin to accept them.' },
  { value: 'AUTO_ACCEPT', label: 'Accept automatically', hint: 'A valid transfer code joins the student straight away.' },
  { value: 'DISABLED', label: 'Don’t accept', hint: 'Transfer codes from other schools can’t be used here.' },
];

/** yyyy-mm-dd in the browser's time zone, for the date picker. */
function dayOf(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function AdmissionsSettingsTab() {
  const { data, isLoading } = useGetSchoolSettingsQuery();
  const ap = data?.data?.admissionPolicy;
  const saved: AdmissionsDraft | null = ap
    ? {
        applicationsOpen: ap.applicationsOpen !== false,
        applicationDeadline: ap.applicationDeadline ?? null,
        tacExpiryDays: ap.tacExpiryDays ?? 30,
        transferPolicy: ap.transferPolicy ?? 'MANUAL_REVIEW',
        formFields: ap.formFields ?? [],
        offerValidDays: ap.offerValidDays ?? 14,
        offerLetterTemplate: ap.offerLetterTemplate ?? '',
        applicationFee: ap.applicationFee ?? null,
      }
    : null;
  const { draft, set, dirty, reset } = useDraft(saved);
  const { save, saving } = useSaveSection('admissions', 'Admissions settings saved');
  const canEdit = useCanEditSettings();
  const { schoolId } = useSchoolId();
  const { currentData: feeAvail } = useGetApplicationFeeAvailabilityQuery(schoolId!, { skip: !schoolId });
  const fee = feeAvail?.data;

  if (isLoading || !draft) return <PanelsSkeleton />;

  const deadlinePassed = !!draft.applicationDeadline && new Date(draft.applicationDeadline) < new Date();
  const setField = (key: string, patch: Partial<Field>) =>
    set({
      formFields: draft.formFields.map((f) => {
        if (f.key !== key) return f;
        const next = { ...f, ...patch };
        // Required means it has to be on the form; hidden can't be required
        if (patch.required) next.visible = true;
        if (patch.visible === false) next.required = false;
        return next;
      }),
    });
  const shown = draft.formFields.filter((f) => f.visible).length;
  const required = draft.formFields.filter((f) => f.required).length;
  const transfer = TRANSFER.find((t) => t.value === draft.transferPolicy) ?? TRANSFER[0];

  return (
    <div className="space-y-5">
      <RowsPanel title="Applications" description="Families apply through your school’s admissions page.">
        <ToggleRow
          label="Taking applications"
          hint={draft.applicationsOpen ? 'The form is open to anyone with your link.' : 'The form says applications are closed.'}
          on={draft.applicationsOpen}
          disabled={!canEdit}
          onChange={(applicationsOpen) => set({ applicationsOpen })}
        />
        {draft.applicationsOpen && (
          <SettingRow
            label="Close applications after"
            hint={
              draft.applicationDeadline
                ? deadlinePassed
                  ? 'This date has passed, so the form is closed. Pick a later date or clear it.'
                  : 'The form closes at the end of this day.'
                : 'No closing date: open until you turn it off.'
            }
          >
            <span className="flex items-center gap-2">
              <input
                type="date"
                aria-label="Close applications after"
                disabled={!canEdit}
                className={cn(inputCls, 'w-44', deadlinePassed && 'border-amber-400')}
                value={dayOf(draft.applicationDeadline)}
                onChange={(e) => set({ applicationDeadline: e.target.value ? new Date(`${e.target.value}T23:59:59`).toISOString() : null })}
              />
              {draft.applicationDeadline && canEdit && (
                <button type="button" className="text-[var(--agora-blue)] hover:underline" style={text.small} onClick={() => set({ applicationDeadline: null })}>
                  Clear
                </button>
              )}
            </span>
          </SettingRow>
        )}
        <SettingRow
          label="Application fee"
          hint={
            !fee
              ? 'Checking…'
              : fee.reason === 'PLAN'
                ? 'Charging an application fee online is part of Pro.'
                : fee.reason === 'PAYOUT'
                  ? 'Connect your payout account in Bursary and turn on online payments first.'
                  : draft.applicationFee
                    ? 'Families pay it online after applying, from their application page. It settles to your payout account; the processing charge is added on top for them.'
                    : 'No fee: families apply for free.'
          }
        >
          {fee?.available ? (
            <NumberField
              ariaLabel="Application fee"
              disabled={!canEdit}
              value={draft.applicationFee ?? 0}
              min={0}
              max={1000000}
              unit="naira"
              onChange={(v) => set({ applicationFee: v ? v : null })}
            />
          ) : fee?.reason === 'PLAN' ? (
            <TransitionLink href="/dashboard/school/subscription" className="font-medium text-[var(--agora-blue)] hover:underline" style={text.small}>
              See Pro
            </TransitionLink>
          ) : fee?.reason === 'PAYOUT' ? (
            <TransitionLink href="/dashboard/school/bursary/settings" className="font-medium text-[var(--agora-blue)] hover:underline" style={text.small}>
              Set up payouts
            </TransitionLink>
          ) : null}
        </SettingRow>
      </RowsPanel>

      <Panel
        title="Application form"
        description={`${shown} of ${draft.formFields.length} questions on the form, ${required} must be answered.`}
        bodyClassName="p-0"
      >
        <div className="hidden grid-cols-[1fr_5rem_5rem] gap-3 border-b border-[var(--light-border)] px-4 py-2 text-[var(--light-text-muted)] sm:grid" style={text.tiny}>
          <span>Question</span>
          <span className="text-center">On form</span>
          <span className="text-center">Must answer</span>
        </div>
        <ul className="divide-y divide-[var(--light-border)]">
          {draft.formFields.map((f) => {
            const fixed = ALWAYS.has(f.key);
            return (
              <li key={f.key} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 px-4 py-2.5 sm:grid-cols-[1fr_5rem_5rem]">
                <span className={cn('min-w-0 truncate', !f.visible && 'text-[var(--light-text-muted)]')} style={text.body}>
                  {f.label}
                </span>
                <span className="flex justify-center" title="On form">
                  <Toggle on={f.visible} disabled={!canEdit || fixed} onChange={(visible) => setField(f.key, { visible })} />
                </span>
                <span className="flex justify-center" title="Must answer">
                  <Toggle on={f.required} disabled={!canEdit || fixed} onChange={(req) => setField(f.key, { required: req })} />
                </span>
              </li>
            );
          })}
        </ul>
      </Panel>

      <RowsPanel title="Offers of a place" description="When you send a family an offer from an application, before you enrol the child.">
        <SettingRow label="Families have" hint="To accept or decline from their application page. You can change it on each offer.">
          <NumberField ariaLabel="Days to answer an offer" disabled={!canEdit} value={draft.offerValidDays} min={1} max={90} unit="days" onChange={(v) => set({ offerValidDays: v ?? 14 })} />
        </SettingRow>
        <SettingRow
          label="Offer letter"
          stack
          hint={
            <>
              Words in double braces are filled in for each child:{' '}
              {(ap?.offerLetterFields ?? Object.keys(FIELD_LABEL)).map((f, i) => (
                <span key={f}>
                  {i > 0 && ', '}
                  <code className="rounded bg-slate-100 px-1">{`{{${f}}}`}</code> {FIELD_LABEL[f] ?? ''}
                </span>
              ))}
              .
            </>
          }
        >
          <textarea
            aria-label="Offer letter"
            disabled={!canEdit}
            rows={12}
            maxLength={8000}
            className={cn(inputCls, 'min-h-[16rem] w-full font-[inherit] leading-relaxed')}
            value={draft.offerLetterTemplate || ap?.defaultOfferLetter || ''}
            onChange={(e) => set({ offerLetterTemplate: e.target.value === ap?.defaultOfferLetter ? '' : e.target.value })}
          />
          {draft.offerLetterTemplate && canEdit && (
            <button type="button" className="mt-1 text-[var(--agora-blue)] hover:underline" style={text.small} onClick={() => set({ offerLetterTemplate: '' })}>
              Go back to the standard letter
            </button>
          )}
        </SettingRow>
      </RowsPanel>

      <RowsPanel title="Transfers in" description="When a student from another Schoolbud school moves to yours with a transfer code.">
        <SettingRow label="New transfers" hint={transfer.hint} stack>
          <Segmented<AdmissionPolicy['transferPolicy']>
            value={draft.transferPolicy}
            onChange={(transferPolicy) => canEdit && set({ transferPolicy })}
            options={TRANSFER.map((t) => ({ value: t.value, label: t.label }))}
          />
        </SettingRow>
        <SettingRow label="Transfer codes you issue last" hint="After this, a student leaving your school needs a new code.">
          <NumberField ariaLabel="Transfer code life" disabled={!canEdit} value={draft.tacExpiryDays} min={1} max={365} unit="days" onChange={(v) => set({ tacExpiryDays: v ?? 30 })} />
        </SettingRow>
      </RowsPanel>

      <SaveBar dirty={dirty} saving={saving} onReset={reset} onSave={() => save(draft)} what="admissions changes" />
    </div>
  );
}
