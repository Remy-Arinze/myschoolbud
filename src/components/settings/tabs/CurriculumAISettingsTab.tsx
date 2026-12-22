'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { LoisConfigTab } from '@/components/settings/LoisConfigTab';
import { AiCreditsPanel, type AiLimits } from '@/components/settings/AiCreditsPanel';
import {
  useGetSchoolSettingsQuery,
  useCreateKnowledgeDocumentMutation,
  useDeleteKnowledgeDocumentMutation,
} from '@/lib/store/api/schoolSettingsApi';
import { Panel, PanelsSkeleton, RowsPanel, SaveBar, ToggleRow, inputCls, text, useCanEditSettings, useDraft, useSaveSection } from '@/components/settings/kit';
import { cn } from '@/lib/utils';

interface CurriculumAISettingsTabProps {
  schoolId: string;
}

type CurriculumDraft = AiLimits & { schemeApprovalRequired: boolean };

/** "Curriculum source" is hidden: scheme generation picks its source per request, so it did nothing. */
export function CurriculumAISettingsTab({ schoolId }: CurriculumAISettingsTabProps) {
  const { data, isLoading } = useGetSchoolSettingsQuery();
  const cp = data?.data?.curriculumPolicy as (Partial<CurriculumDraft> & Record<string, unknown>) | undefined;
  const saved: CurriculumDraft | null = cp
    ? {
        schemeApprovalRequired: !!cp.schemeApprovalRequired,
        aiCreditLimitPerTeacher: cp.aiCreditLimitPerTeacher ?? null,
        aiCreditLimitPerStudent: cp.aiCreditLimitPerStudent ?? null,
        aiCreditStudentSharePercent: cp.aiCreditStudentSharePercent ?? null,
        aiCreditPersonalLimits: (cp.aiCreditPersonalLimits as Record<string, number | null> | null) ?? {},
      }
    : null;
  const { draft, set, dirty, reset } = useDraft(saved);
  const { save, saving } = useSaveSection('curriculum', 'Curriculum & AI settings saved');
  const canEdit = useCanEditSettings();

  if (isLoading || !draft) return <PanelsSkeleton />;

  return (
    <div className="space-y-5">
      <LoisConfigTab schoolId={schoolId} />

      <RowsPanel title="Schemes of work">
        <ToggleRow
          label="Approve AI schemes before teachers use them"
          hint="A head of department or the principal checks each scheme Lois writes."
          on={draft.schemeApprovalRequired}
          disabled={!canEdit}
          onChange={(schemeApprovalRequired) => set({ schemeApprovalRequired })}
        />
      </RowsPanel>

      <AiCreditsPanel value={draft} onChange={set} canEdit={canEdit} />

      <KnowledgeBase canEdit={canEdit} />

      <SaveBar dirty={dirty} saving={saving} onReset={reset} onSave={() => save(draft)} what="curriculum and AI changes" />
    </div>
  );
}

function KnowledgeBase({ canEdit }: { canEdit: boolean }) {
  const { data } = useGetSchoolSettingsQuery();
  const [createKnowledge, { isLoading: adding }] = useCreateKnowledgeDocumentMutation();
  const [deleteKnowledge] = useDeleteKnowledgeDocumentMutation();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const docs = (data?.data as { knowledgeChunks?: Array<{ id: string; content: string; metadata?: { title?: string } }> })?.knowledgeChunks ?? [];

  const add = async () => {
    if (!title.trim() || !content.trim()) return;
    try {
      await createKnowledge({ title: title.trim(), content: content.trim() }).unwrap();
      setTitle('');
      setContent('');
      setOpen(false);
      toast.success('Lois can now use it');
    } catch {
      toast.error('Couldn’t add that. Please try again.');
    }
  };

  return (
    <Panel
      title="What Lois knows about your school"
      description="Your handbook, rules and policies, so Lois answers questions the way your school would."
      action={
        canEdit &&
        !open && (
          <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
            <Plus className="mr-1 h-4 w-4" />
            Add
          </Button>
        )
      }
      bodyClassName="p-0"
    >
      {open && (
        <div className="space-y-2 border-b border-[var(--light-border)] p-4">
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title, e.g. Student handbook" aria-label="Title" />
          <textarea className={cn(inputCls, 'resize-y')} rows={5} value={content} onChange={(e) => setContent(e.target.value)} placeholder="Paste the text here" aria-label="Text" />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={add} disabled={adding || !title.trim() || !content.trim()}>
              Add for Lois
            </Button>
          </div>
        </div>
      )}
      {docs.length ? (
        <ul className="divide-y divide-[var(--light-border)]">
          {docs.map((k) => (
            <li key={k.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <span className="min-w-0 truncate" style={text.body}>
                {k.metadata?.title ?? `${k.content.slice(0, 60)}…`}
              </span>
              {canEdit && (
                <Button size="sm" variant="ghost" aria-label="Remove" onClick={() => deleteKnowledge(k.id).unwrap().catch(() => toast.error('Couldn’t remove it'))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        !open && (
          <p className="px-4 py-5 text-center text-[var(--light-text-muted)]" style={text.small}>
            Nothing added yet.
          </p>
        )
      )}
    </Panel>
  );
}
