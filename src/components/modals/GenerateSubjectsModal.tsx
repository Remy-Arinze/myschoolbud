'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { SearchInput } from '@/components/ui/SearchInput';
import { cn } from '@/lib/utils';
import { usePreviewAutoGenerateSubjectsQuery } from '@/lib/store/api/schoolAdminApi';
import { FIELD_META, FIELD_ORDER, type FieldKey } from '@/components/subjects/SubjectsBoard';

interface GenerateSubjectsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (agoraSubjectIds: string[]) => Promise<void>;
  isGenerating?: boolean;
  schoolId?: string;
  schoolType?: 'PRIMARY' | 'SECONDARY' | null;
  schoolTypeLabel: string;
}

type Offering = { stream: string; kind: string; periods: number };
type LibraryItem = { id: string; name: string; code?: string; field?: string; offerings?: Offering[] };

const STREAM = { PRIMARY: 'Primary', JUNIOR: 'JSS', SENIOR: 'SS' } as Record<string, string>;
const KIND = {
  COMPULSORY: 'compulsory',
  ELECTIVE: 'elective',
  TRADE: 'trade',
  FAITH: 'by faith',
  LANGUAGE: 'language choice',
  OPTIONAL: 'optional',
} as Record<string, string>;

/** Trades and optional subjects are only worth adding if the school actually teaches them. */
const ticksByDefault = (s: LibraryItem) =>
  !s.offerings?.length || s.offerings.some((o) => !['TRADE', 'OPTIONAL'].includes(o.kind));

const fieldOf = (s: LibraryItem): FieldKey =>
  (FIELD_ORDER as readonly string[]).includes((s.field || '').toUpperCase()) ? (s.field!.toUpperCase() as FieldKey) : 'OTHER';

const placement = (s: LibraryItem) =>
  (s.offerings ?? []).map((o) => `${STREAM[o.stream] ?? o.stream} ${KIND[o.kind] ?? o.kind.toLowerCase()}`).join(' · ');

export function GenerateSubjectsModal({
  isOpen,
  onClose,
  onConfirm,
  isGenerating = false,
  schoolId,
  schoolType,
  schoolTypeLabel,
}: GenerateSubjectsModalProps) {
  const canFetch = Boolean(isOpen && schoolId && (schoolType === 'PRIMARY' || schoolType === 'SECONDARY'));
  const { data, isLoading, isError, refetch } = usePreviewAutoGenerateSubjectsQuery(
    { schoolId: schoolId || '', schoolType: (schoolType as 'PRIMARY' | 'SECONDARY') || 'PRIMARY' },
    { skip: !canFetch },
  );

  const catalog: LibraryItem[] = useMemo(() => data?.data?.subjects ?? [], [data]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setSelected(new Set());
      return;
    }
    setSelected(new Set(catalog.filter(ticksByDefault).map((s) => s.id)));
  }, [isOpen, catalog]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const visible = q
      ? catalog.filter((s) => s.name.toLowerCase().includes(q) || s.code?.toLowerCase().includes(q))
      : catalog;
    const map = new Map<FieldKey, LibraryItem[]>();
    for (const s of visible) map.set(fieldOf(s), [...(map.get(fieldOf(s)) ?? []), s]);
    return FIELD_ORDER.filter((f) => map.has(f)).map((f) => ({ field: f, items: map.get(f)! }));
  }, [catalog, query]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const setGroup = (items: LibraryItem[], on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      items.forEach((s) => (on ? next.add(s.id) : next.delete(s.id)));
      return next;
    });

  const isSecondary = schoolType === 'SECONDARY';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isSecondary ? 'Start from the 2025 curriculum' : 'Start from the library'}
      size="lg"
      contentClassName="p-6 pt-0"
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-light-text-muted dark:text-neutral-400">
            <span className="font-semibold tabular-nums text-light-text-primary dark:text-white">{selected.size}</span> of {catalog.length} to add
          </p>
          <div className="flex gap-3">
            <Button variant="ghost" onClick={onClose} disabled={isGenerating}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => void onConfirm([...selected])}
              disabled={isGenerating || isLoading || selected.size === 0}
            >
              {isGenerating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Adding...
                </>
              ) : (
                `Add ${selected.size} subject${selected.size === 1 ? '' : 's'}`
              )}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4 pt-6">
        <p className="text-sm text-light-text-secondary dark:text-neutral-300">
          {isSecondary
            ? 'The NERDC 2025 subjects for JSS and SS. Tick what your school teaches, including the trade subjects you offer. Everything stays editable: rename, remove or add your own later.'
            : `Standard ${schoolTypeLabel} subjects. Tick what your school teaches; you can rename, remove or add your own later.`}
        </p>

        <SearchInput value={query} onChange={setQuery} placeholder="Search subjects..." size="sm" />

        <div className="max-h-[min(55vh,30rem)] space-y-5 overflow-y-auto pr-1">
          {isLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--agora-blue)]" />
            </div>
          ) : isError ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm text-red-600 dark:text-red-300">Could not load the subject list.</p>
              <button type="button" className="mt-2 text-sm font-medium text-[var(--agora-blue)] hover:underline" onClick={() => void refetch()}>
                Try again
              </button>
            </div>
          ) : catalog.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-light-text-muted dark:text-neutral-400">
              Your school already has every subject in the library.
            </p>
          ) : groups.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-light-text-muted dark:text-neutral-400">No subjects match.</p>
          ) : (
            groups.map(({ field, items }) => {
              const on = items.filter((s) => selected.has(s.id)).length;
              return (
                <section key={field}>
                  <header className="mb-2 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-light-text-primary dark:text-dark-text-primary">
                      {FIELD_META[field].label}
                      <span className="ml-2 font-normal tabular-nums text-light-text-muted dark:text-neutral-500">
                        {on}/{items.length}
                      </span>
                    </h3>
                    <button
                      type="button"
                      className="text-xs font-medium text-[var(--agora-blue)] hover:underline"
                      onClick={() => setGroup(items, on < items.length)}
                    >
                      {on < items.length ? 'Tick all' : 'Untick all'}
                    </button>
                  </header>
                  {field === 'TRADE' && isSecondary && (
                    <p className="mb-2 text-xs text-light-text-muted dark:text-neutral-400">
                      Each student takes one trade. Tick only the ones you have teachers and space for.
                    </p>
                  )}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {items.map((s) => {
                      const checked = selected.has(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          disabled={isGenerating}
                          onClick={() => toggle(s.id)}
                          className={cn(
                            'flex items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors',
                            checked
                              ? 'border-[var(--agora-blue)]/50 bg-[var(--agora-blue)]/[0.05]'
                              : 'border-light-border hover:border-black/20 dark:border-white/10 dark:hover:border-white/20',
                          )}
                        >
                          <span
                            className={cn(
                              'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
                              checked ? 'border-[var(--agora-blue)] bg-[var(--agora-blue)] text-white' : 'border-light-border dark:border-white/25',
                            )}
                          >
                            {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-medium text-light-text-primary dark:text-dark-text-primary">{s.name}</span>
                            {placement(s) && (
                              <span className="block text-xs text-light-text-muted dark:text-neutral-400">{placement(s)}</span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}
