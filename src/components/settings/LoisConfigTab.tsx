'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { settingsText } from '@/components/settings/SettingsSection';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import {
  useGetLoisConfigQuery,
  useUpsertLoisConfigMutation,
  useDeleteLoisConfigMutation,
  type LoisConfigInput,
} from '@/lib/store/api/aiApi';
import { useGetMySchoolQuery } from '@/lib/store/api/schoolAdminApi';
import { RotateCcw, Loader2 } from 'lucide-react';
import { Panel, inputCls } from '@/components/settings/kit';
import { cn } from '@/lib/utils';

const FIELD_LIMITS = {
  customGreeting: 300,
  toneNote: 500,
  restrictedTopics: 500,
  schoolContext: 1000,
};

interface LoisConfigTabProps {
  schoolId: string;
}

export function LoisConfigTab({ schoolId }: LoisConfigTabProps) {
  const { data: schoolResponse } = useGetMySchoolQuery();
  const schoolName = schoolResponse?.data?.name ?? 'your school';

  const { data, isLoading, refetch } = useGetLoisConfigQuery(schoolId);
  const [upsert, { isLoading: isSaving }] = useUpsertLoisConfigMutation();
  const [deleteConfig, { isLoading: isDeleting }] = useDeleteLoisConfigMutation();

  const [form, setForm] = useState<LoisConfigInput>({
    customGreeting: '',
    toneNote: '',
    restrictedTopics: '',
    schoolContext: '',
  });
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    if (data?.data) {
      setForm({
        customGreeting: data.data.customGreeting ?? '',
        toneNote: data.data.toneNote ?? '',
        restrictedTopics: data.data.restrictedTopics ?? '',
        schoolContext: data.data.schoolContext ?? '',
      });
    } else if (!isLoading) {
      setForm({ customGreeting: '', toneNote: '', restrictedTopics: '', schoolContext: '' });
    }
    setIsDirty(false);
  }, [data, isLoading]);

  const update = (key: keyof LoisConfigInput) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setIsDirty(true);
  };

  const handleSave = async () => {
    const payload: LoisConfigInput = {
      customGreeting: form.customGreeting?.trim() || null,
      toneNote: form.toneNote?.trim() || null,
      restrictedTopics: form.restrictedTopics?.trim() || null,
      schoolContext: form.schoolContext?.trim() || null,
    };

    try {
      await upsert({ schoolId, body: payload }).unwrap();
      toast.success('Lois configuration saved.');
      setIsDirty(false);
      refetch();
    } catch (err: unknown) {
      const message =
        (err as { data?: { message?: string } })?.data?.message || 'Failed to save Lois config.';
      toast.error(message);
    }
  };

  const handleReset = async () => {
    try {
      await deleteConfig(schoolId).unwrap();
      toast.success('Lois configuration reset to platform defaults.');
      setIsDirty(false);
      refetch();
    } catch (err: unknown) {
      const message =
        (err as { data?: { message?: string } })?.data?.message || 'Failed to reset Lois config.';
      toast.error(message);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const hasConfig = !!data?.data;

  return (
    <Panel
      title="How Lois talks"
      description={`How Lois greets people at ${schoolName}, its tone, and what it won't discuss. How Lois works underneath stays the same.`}
      action={
        <div className="flex shrink-0 items-center gap-2">
          {hasConfig && (
            <Button variant="ghost" size="sm" onClick={handleReset} disabled={isDeleting}>
              {isDeleting ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <RotateCcw className="mr-1.5 h-4 w-4" />}
              Use defaults
            </Button>
          )}
          {isDirty && (
            <Button size="sm" onClick={handleSave} disabled={isSaving}>
              {isSaving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Save
            </Button>
          )}
        </div>
      }
      bodyClassName="space-y-5"
    >
      <Field label="Greeting" description="How Lois opens a new conversation." value={form.customGreeting ?? ''} onChange={update('customGreeting')} maxLength={FIELD_LIMITS.customGreeting} rows={2} />
      <Field label="Tone" description="For example: warm and encouraging, with simple English for younger pupils." value={form.toneNote ?? ''} onChange={update('toneNote')} maxLength={FIELD_LIMITS.toneNote} rows={3} />
      <Field label="Topics to avoid" description="Lois politely declines these." value={form.restrictedTopics ?? ''} onChange={update('restrictedTopics')} maxLength={FIELD_LIMITS.restrictedTopics} rows={3} />
      <Field label="About your school" description="Background Lois should know, such as your motto, houses or values." value={form.schoolContext ?? ''} onChange={update('schoolContext')} maxLength={FIELD_LIMITS.schoolContext} rows={4} />
    </Panel>
  );
}

function Field({
  label,
  description,
  value,
  onChange,
  maxLength,
  rows = 3,
}: {
  label: string;
  description: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  rows?: number;
}) {
  return (
    <label className="block">
      <span className="block font-medium text-[var(--light-text-primary)]" style={settingsText.body}>
        {label}
      </span>
      <span className="mb-2 block text-[var(--light-text-muted)]" style={settingsText.small}>
        {description}
      </span>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} maxLength={maxLength} rows={rows} className={cn(inputCls, 'resize-y')} />
      <span className="mt-1 block text-right tabular-nums text-[var(--light-text-muted)]" style={settingsText.tiny}>
        {value.length}/{maxLength}
      </span>
    </label>
  );
}
