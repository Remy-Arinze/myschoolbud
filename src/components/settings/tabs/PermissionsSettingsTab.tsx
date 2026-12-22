'use client';

import Link from 'next/link';
import toast from 'react-hot-toast';
import { Trash2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { useGetSchoolSettingsQuery } from '@/lib/store/api/schoolSettingsApi';
import { useGetRoleTemplatesQuery, useDeleteRoleTemplateMutation } from '@/lib/store/api/schoolsApi';
import { useGetMySchoolQuery } from '@/lib/store/api/schoolAdminApi';
import { Panel, PanelsSkeleton, RowsPanel, SaveBar, SettingRow, text, useCanEditSettings, useDraft, useSaveSection } from '@/components/settings/kit';

type Scope = 'ASSIGNED_ONLY' | 'ALL_SCHOOL';

/**
 * Who teachers can see, and the admin roles your school uses. Roles are picked, and access
 * adjusted, when adding an admin in Staff; the old "custom roles" list and staff table are gone
 * (the list did nothing, and Staff already shows everyone).
 */
export function PermissionsSettingsTab() {
  const { data, isLoading } = useGetSchoolSettingsQuery();
  const { data: school } = useGetMySchoolQuery();
  const schoolId = school?.data?.id;
  // The same list Add Staff offers: Schoolbud's built-in roles plus the school's own
  const { data: rolesData } = useGetRoleTemplatesQuery({ schoolId: schoolId! }, { skip: !schoolId });
  const [deleteTemplate, { isLoading: deleting }] = useDeleteRoleTemplateMutation();
  const structure = data?.data?.structureConfig;
  const saved = structure ? { teacherScope: (structure.teacherScope as Scope) ?? 'ASSIGNED_ONLY' } : null;
  const { draft, set, dirty, reset } = useDraft(saved);
  const { save, saving } = useSaveSection('permissions', 'Permission settings saved');
  const canEdit = useCanEditSettings();

  if (isLoading || !draft) return <PanelsSkeleton panels={2} />;

  const templates = rolesData?.data ?? [];
  const remove = async (id: string, name: string) => {
    if (!schoolId) return;
    try {
      await deleteTemplate({ schoolId, templateId: id }).unwrap();
      toast.success(`${name} removed`);
    } catch {
      toast.error('Couldn’t remove that role. Please try again.');
    }
  };

  return (
    <div className="space-y-5">
      <RowsPanel title="Teachers">
        <SettingRow
          label="Classes a teacher can see"
          hint={
            draft.teacherScope === 'ALL_SCHOOL'
              ? 'Every class in the school shows in each teacher’s class list.'
              : 'A teacher’s class list shows only the classes they teach or are form teacher of.'
          }
          stack
        >
          <Segmented<Scope>
            value={draft.teacherScope}
            onChange={(teacherScope) => canEdit && set({ teacherScope })}
            options={[
              { value: 'ASSIGNED_ONLY', label: 'Their own classes' },
              { value: 'ALL_SCHOOL', label: 'All classes' },
            ]}
          />
        </SettingRow>
      </RowsPanel>

      <Panel
        title="Admin roles"
        description="Ready-made access for admins such as a bursar or vice principal. You pick one when adding an admin, then adjust their access if needed."
        action={
          canEdit && (
            <Button asChild variant="ghost" size="sm">
              <Link href="/dashboard/school/staff/add">
                <UserPlus className="mr-1.5 h-4 w-4" />
                Add an admin
              </Link>
            </Button>
          )
        }
        bodyClassName="p-0"
      >
        {templates.length ? (
          <ul className="divide-y divide-[var(--light-border)]">
            {templates.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-medium" style={text.body}>
                    {t.name}
                  </p>
                  <p className="text-[var(--light-text-muted)]" style={text.small}>
                    {t.description || `${t.permissions.length} permission${t.permissions.length === 1 ? '' : 's'}`}
                    {t.holderCount ? ` · ${t.holderCount} admin${t.holderCount === 1 ? '' : 's'}` : ''}
                    {t.isBuiltIn ? ' · Schoolbud default' : ''}
                  </p>
                </div>
                {canEdit && !t.isBuiltIn && !t.holderCount && (
                  <Button size="sm" variant="ghost" aria-label={`Remove ${t.name}`} disabled={deleting} onClick={() => remove(t.id, t.name)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-6 text-center text-[var(--light-text-muted)]" style={text.small}>
            No admin roles yet.
          </p>
        )}
      </Panel>

      <SaveBar dirty={dirty} saving={saving} onReset={reset} onSave={() => save(draft)} what="permission changes" />
    </div>
  );
}
