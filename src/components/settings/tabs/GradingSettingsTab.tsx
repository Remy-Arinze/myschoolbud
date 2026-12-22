'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { SettingsSection, settingsText, saveErrorMessage } from '@/components/settings/SettingsSection';
import { SaveBar, useDraft } from '@/components/settings/kit';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Checkbox } from '@/components/ui/Checkbox';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Segmented } from '@/components/ui/Segmented';
import { useSchoolType } from '@/hooks/useSchoolType';
import {
  useGetSchoolSettingsQuery,
  useUpdateSettingsSectionMutation,
  useCreateAssessmentTemplateMutation,
  useDeleteAssessmentTemplateMutation,
  useUpdateAssessmentTemplateMutation,
} from '@/lib/store/api/schoolSettingsApi';
import { Plus, Trash2 } from 'lucide-react';
import type { GradingPolicy } from '@/lib/store/api/schoolSettingsApi';

const DEFAULT_BANDS = [
  { min: 75, comment: 'An excellent result. Keep it up.' },
  { min: 60, comment: 'A very good result. Well done.' },
  { min: 50, comment: 'A good result, with room to do even better.' },
  { min: 40, comment: 'A fair result. More effort is needed next term.' },
  { min: 0, comment: 'A weak result. Work closely with your teachers next term.' },
];

export function GradingSettingsTab() {
  const { data, isLoading, refetch } = useGetSchoolSettingsQuery();
  const [updateSection, { isLoading: isSaving }] = useUpdateSettingsSectionMutation();
  const [createTemplate] = useCreateAssessmentTemplateMutation();
  const [deleteTemplate] = useDeleteAssessmentTemplateMutation();
  const [updateTemplate] = useUpdateAssessmentTemplateMutation();
  const [newType, setNewType] = useState<'CA' | 'EXAM'>('CA');
  const [newMarks, setNewMarks] = useState('');

  const { draft, setDraft, dirty, reset } = useDraft<Partial<GradingPolicy>>(data?.data?.gradingPolicy);
  const policy: Partial<GradingPolicy> = draft ?? {};
  const setPolicy = (fn: (p: Partial<GradingPolicy>) => Partial<GradingPolicy>) => setDraft((d) => fn(d ?? {}));
  const { hasPrimary, hasSecondary } = useSchoolType();
  // A school that runs neither (only tertiary, or not set up yet) still sees both
  const releaseSections = [
    ...(hasPrimary || !hasSecondary ? [{ key: 'primaryResultsReleaser' as const, label: 'Primary' }] : []),
    ...(hasSecondary || !hasPrimary ? [{ key: 'secondaryResultsReleaser' as const, label: 'Secondary' }] : []),
  ];
  const templates = (data?.data?.assessmentTemplates ?? []).filter((t) => !t.subjectId && t.isActive !== false);
  const columnMarks = (t: { weight?: number | null; maxScore: number }) => Number(t.weight ?? t.maxScore) || 0;
  const totalMarks = templates.reduce((a, t) => a + columnMarks(t), 0);
  const bands = policy.principalCommentBands ?? DEFAULT_BANDS;
  const [newTemplateName, setNewTemplateName] = useState('');

  const save = async () => {
    try {
      const body: Record<string, unknown> = { ...policy };
      if (policy.principalCommentBands) {
        body.principalCommentBands = policy.principalCommentBands.filter((b) => b.comment.trim()).sort((a, b) => b.min - a.min);
      }
      await updateSection({ section: 'grading', body }).unwrap();
      toast.success('Grading settings saved');
    } catch (err) {
      toast.error(saveErrorMessage(err));
    }
  };

  const addTemplate = async () => {
    if (!newTemplateName.trim()) return;
    try {
      const marks = Number(newMarks);
      if (!Number.isFinite(marks) || marks <= 0) {
        toast.error('Give the column its marks, e.g. 20');
        return;
      }
      await createTemplate({ name: newTemplateName.trim(), gradeType: newType, maxScore: marks, weight: marks, sequence: templates.length + 1 }).unwrap();
      setNewTemplateName('');
      setNewMarks('');
      refetch();
      toast.success('Template added.');
    } catch {
      toast.error('Failed to add template.');
    }
  };

  if (isLoading) return <LoadingSpinner />;

  const showTemplates = policy.templatesMode !== 'TEACHER_DISCRETION';

  return (
    <div className="space-y-5">
      <SettingsSection title="Grade Scale & Weights" description="School-wide defaults for grading.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Grade scale</Label>
            <select
              className="mt-1 w-full rounded-lg border border-[var(--light-border)] bg-white px-3 py-2 outline-none transition focus:border-[var(--agora-blue)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--agora-blue)_15%,transparent)] text-[length:var(--text-body)]"
              value={policy.gradeScaleType ?? 'PERCENTAGE'}
              onChange={(e) => setPolicy((p) => ({ ...p, gradeScaleType: e.target.value as GradingPolicy['gradeScaleType'] }))}
            >
              <option value="PERCENTAGE">Percentage</option>
              <option value="A1_F9">A1–F9 (WAEC)</option>
              <option value="CUSTOM">Custom bands</option>
            </select>
          </div>
          <div>
            <Label>Pass mark (%)</Label>
            <Input type="number" value={policy.passMark ?? 40} onChange={(e) => setPolicy((p) => ({ ...p, passMark: Number(e.target.value) }))} />
          </div>
          <div>
            <Label>Default CA weight (%)</Label>
            <Input type="number" value={policy.defaultCaWeight ?? 40} onChange={(e) => setPolicy((p) => ({ ...p, defaultCaWeight: Number(e.target.value) }))} />
          </div>
          <div>
            <Label>Default exam weight (%)</Label>
            <Input type="number" value={policy.defaultExamWeight ?? 60} onChange={(e) => setPolicy((p) => ({ ...p, defaultExamWeight: Number(e.target.value) }))} />
          </div>
        </div>
      </SettingsSection>

      <SettingsSection title="Score columns" description="The columns on every score sheet and report card. Online assessments are counted into one of these.">
        <div className="mb-4">
          <Label>Columns</Label>
          <select
            className="mt-1 w-full rounded-lg border border-[var(--light-border)] bg-white px-3 py-2 outline-none transition focus:border-[var(--agora-blue)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--agora-blue)_15%,transparent)] text-[length:var(--text-body)]"
            value={policy.templatesMode ?? 'TEACHER_DISCRETION'}
            onChange={(e) => setPolicy((p) => ({ ...p, templatesMode: e.target.value as GradingPolicy['templatesMode'] }))}
          >
            <option value="TEACHER_DISCRETION">CA and exam, using the weights above</option>
            <option value="SCHOOL_TEMPLATES">Our own columns</option>
          </select>
            </div>
        {showTemplates && (
          <>
            <ul className="mb-3 space-y-1.5" style={settingsText.body}>
              {templates.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 rounded-lg border border-light-border px-3 py-2 dark:border-dark-border">
                  <span className="min-w-0 flex-1 truncate">{t.name}</span>
                  <span className="text-xs text-light-text-muted dark:text-dark-text-muted">{t.gradeType === 'EXAM' ? 'Exam' : 'CA'}</span>
                  <Input
                    type="number"
                    className="w-20"
                    defaultValue={columnMarks(t)}
                    aria-label={`Marks for ${t.name}`}
                    onBlur={(e) => {
                      const v = Number(e.target.value);
                      if (!Number.isFinite(v) || v <= 0 || v === columnMarks(t)) return;
                      updateTemplate({ id: t.id, body: { weight: v, maxScore: v } })
                        .unwrap()
                        .then(() => refetch())
                        .catch(() => toast.error('Could not update the column'));
                    }}
                  />
                  <Button size="sm" variant="ghost" aria-label={`Remove ${t.name}`} onClick={() => deleteTemplate(t.id).unwrap().then(() => refetch())}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Input className="min-w-[10rem] flex-1" value={newTemplateName} onChange={(e) => setNewTemplateName(e.target.value)} placeholder="Column name, e.g. 1st CA" />
              <select className="rounded-lg border border-[var(--light-border)] bg-white px-3 py-2 outline-none transition focus:border-[var(--agora-blue)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--agora-blue)_15%,transparent)] text-[length:var(--text-body)] w-auto" value={newType} onChange={(e) => setNewType(e.target.value as 'CA' | 'EXAM')}>
                <option value="CA">CA</option>
                <option value="EXAM">Exam</option>
              </select>
              <Input className="w-24" type="number" value={newMarks} onChange={(e) => setNewMarks(e.target.value)} placeholder="Marks" />
              <Button variant="outline" onClick={addTemplate} aria-label="Add column"><Plus className="h-4 w-4" /></Button>
            </div>
            <p className={totalMarks === 100 || !templates.length ? 'mt-2 text-xs text-light-text-muted dark:text-dark-text-muted' : 'mt-2 text-xs text-amber-700 dark:text-amber-300'}>
              {templates.length
                ? totalMarks === 100
                  ? 'Columns add up to 100.'
                  : `Columns add up to ${totalMarks}. They are scaled to 100 on results, so make them add up to 100 to keep marks as teachers enter them.`
                : 'No columns yet. Until you add some, score sheets use CA and exam.'}
            </p>
          </>
        )}
      </SettingsSection>

      <SettingsSection title="Late Submission & Integrity Defaults">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-2"><Checkbox checked={!!policy.defaultAllowLateSubmissionAfterDue} onCheckedChange={(v) => setPolicy((p) => ({ ...p, defaultAllowLateSubmissionAfterDue: !!v }))} /> Allow late after due date</label>
          <label className="flex items-center gap-2"><Checkbox checked={!!policy.defaultIntegrityEnabled} onCheckedChange={(v) => setPolicy((p) => ({ ...p, defaultIntegrityEnabled: !!v }))} /> Enable anti-cheat by default</label>
          <div><Label>Late penalty (points)</Label><Input type="number" value={policy.defaultLateDuePenalty ?? 0} onChange={(e) => setPolicy((p) => ({ ...p, defaultLateDuePenalty: Number(e.target.value) }))} /></div>
          <div><Label>Violation threshold</Label><Input type="number" value={policy.defaultViolationThreshold ?? 1} onChange={(e) => setPolicy((p) => ({ ...p, defaultViolationThreshold: Number(e.target.value) }))} /></div>
        </div>
      </SettingsSection>

      <SettingsSection title="Results & report cards" description="Teachers submit score sheets, the form teacher writes comments, and the class is released to students.">
        <div id="release" className="mb-5 scroll-mt-24">
          <Label>Who releases results?</Label>
          <p className="mb-3 text-xs text-light-text-muted dark:text-dark-text-muted">
            With admin sign-off, the form teacher checks the class and the principal, head teacher or any admin with results access releases it.
            Otherwise the form teacher releases their own class once every subject is in and every comment is written. Admins are told, can
            release any class themselves, and are the only ones who can reopen a class.
          </p>
          <div className="space-y-2">
            {releaseSections.map((sec) => (
              <div key={sec.key} className="flex flex-wrap items-center gap-3">
                {releaseSections.length > 1 && <span className="w-20 text-sm font-medium">{sec.label}</span>}
                <Segmented<'ADMIN' | 'FORM_TEACHER'>
                  value={policy[sec.key] ?? 'ADMIN'}
                  onChange={(v) => setPolicy((p) => ({ ...p, [sec.key]: v }))}
                  options={[
                    { value: 'ADMIN', label: 'An admin signs off' },
                    { value: 'FORM_TEACHER', label: 'The form teacher releases' },
                  ]}
                />
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-light-text-muted dark:text-dark-text-muted">
            To send every class out on the same day, set a release date on the Results page.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><Label>Close score entry (days after term ends)</Label><Input type="number" value={policy.gradeLockDaysAfterTermEnd ?? 7} onChange={(e) => setPolicy((p) => ({ ...p, gradeLockDaysAfterTermEnd: Number(e.target.value) }))} /></div>
          <label className="flex items-center gap-2 sm:col-span-2"><Checkbox checked={policy.showPositions ?? true} onCheckedChange={(v) => setPolicy((p) => ({ ...p, showPositions: !!v }))} /> Show class positions on report cards</label>
        </div>
        <div className="mt-5">
          <Label>Principal&apos;s comment by average</Label>
          <p className="mb-2 text-xs text-light-text-muted dark:text-dark-text-muted">Suggested for each student from their average. The principal can change any of them before release.</p>
          <div className="space-y-2">
            {bands.map((b, i) => (
              <div key={i} className="flex gap-2">
                <div className="flex w-28 shrink-0 items-center gap-1">
                  <Input
                    type="number"
                    value={b.min}
                    aria-label="From average"
                    onChange={(e) => setPolicy((p) => ({ ...p, principalCommentBands: bands.map((x, j) => (j === i ? { ...x, min: Number(e.target.value) } : x)) }))}
                  />
                  <span className="text-xs text-light-text-muted dark:text-dark-text-muted">+</span>
                </div>
                <Input
                  value={b.comment}
                  aria-label="Comment"
                  onChange={(e) => setPolicy((p) => ({ ...p, principalCommentBands: bands.map((x, j) => (j === i ? { ...x, comment: e.target.value } : x)) }))}
                />
                <Button size="sm" variant="ghost" aria-label="Remove band" onClick={() => setPolicy((p) => ({ ...p, principalCommentBands: bands.filter((_, j) => j !== i) }))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
          <Button size="sm" variant="outline" className="mt-2" onClick={() => setPolicy((p) => ({ ...p, principalCommentBands: [...bands, { min: 0, comment: '' }] }))}>
            <Plus className="mr-1 h-4 w-4" />Add band
          </Button>
        </div>
      </SettingsSection>

      <SaveBar dirty={dirty} saving={isSaving} onReset={reset} onSave={save} what="grading changes" />
    </div>
  );
}
