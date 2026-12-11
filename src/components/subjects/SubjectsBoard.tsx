'use client';

import { useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronRight, Pencil, Trash2, UserPlus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import { inferLevelStream } from '@/lib/utils/subject-level-stream';
import type { Subject } from '@/lib/store/api/schoolAdminApi';

type SchoolKind = 'PRIMARY' | 'SECONDARY' | 'TERTIARY' | null;

export const FIELD_ORDER = ['CORE', 'SCIENCE', 'HUMANITIES', 'BUSINESS', 'ARTS', 'LANGUAGE', 'FAITH', 'TRADE', 'OTHER'] as const;
export type FieldKey = (typeof FIELD_ORDER)[number];

export const FIELD_META: Record<FieldKey, { label: string; tile: string }> = {
  CORE: { label: 'Core', tile: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300' },
  SCIENCE: { label: 'Science', tile: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
  HUMANITIES: { label: 'Humanities', tile: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' },
  BUSINESS: { label: 'Business', tile: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300' },
  ARTS: { label: 'Arts', tile: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' },
  LANGUAGE: { label: 'Languages', tile: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300' },
  FAITH: { label: 'Religion', tile: 'bg-stone-100 text-stone-700 dark:bg-stone-500/20 dark:text-stone-300' },
  TRADE: { label: 'Trade subjects', tile: 'bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300' },
  OTHER: { label: 'Your own subjects', tile: 'bg-neutral-100 text-neutral-700 dark:bg-white/10 dark:text-neutral-300' },
};

export function subjectField(s: Subject): FieldKey {
  const f = (s.field || '').toUpperCase();
  return (FIELD_ORDER as readonly string[]).includes(f) ? (f as FieldKey) : 'OTHER';
}

export function subjectStream(s: Subject, levelCode?: string, levelName?: string) {
  return inferLevelStream({ levelStream: s.levelStream, classLevelCode: levelCode, classLevelName: levelName, code: s.code });
}

function monogram(s: Subject) {
  if (s.code && s.code.length <= 4) return s.code.toUpperCase();
  return s.name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w) && !['and', 'of', 'in', '&'].includes(w.toLowerCase()))
    .slice(0, 3)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

function StreamChips({ stream }: { stream: ReturnType<typeof inferLevelStream> }) {
  if (!stream) return null;
  const labels = stream === 'ALL' ? ['JSS', 'SS'] : stream === 'JUNIOR' ? ['JSS'] : ['SS'];
  return (
    <span className="inline-flex gap-1">
      {labels.map((l) => (
        <span
          key={l}
          className="rounded-md border border-light-border px-1.5 py-px text-[11px] font-medium text-light-text-secondary dark:border-white/10 dark:text-neutral-300"
        >
          {l}
        </span>
      ))}
    </span>
  );
}

function TeacherFaces({ subject, kind }: { subject: Subject; kind: SchoolKind }) {
  const teachers = subject.teachers ?? [];
  if (teachers.length === 0) {
    return (
      <span className="text-xs font-medium text-amber-700 dark:text-amber-300">
        {kind === 'PRIMARY' ? 'No teacher' : 'No teachers'}
      </span>
    );
  }
  const shown = teachers.slice(0, 3);
  const names = teachers.map((t) => `${t.firstName} ${t.lastName}`).join(', ');
  return (
    <span className="inline-flex items-center gap-2" title={names}>
      <span className="flex -space-x-1.5">
        {shown.map((t) => (
          <span
            key={t.id}
            className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[var(--agora-blue)]/10 text-[10px] font-semibold text-[var(--agora-blue)] dark:border-dark-surface dark:bg-[var(--agora-blue)]/25 dark:text-blue-200"
          >
            {(t.firstName?.[0] ?? '') + (t.lastName?.[0] ?? '')}
          </span>
        ))}
      </span>
      <span className="text-xs text-light-text-secondary dark:text-neutral-400">
        {teachers.length === 1 ? `${teachers[0].firstName} ${teachers[0].lastName}` : `${teachers.length} teachers`}
      </span>
    </span>
  );
}

interface BoardProps {
  subjects: Subject[];
  view: 'grid' | 'list';
  kind: SchoolKind;
  levelById: Map<string, { code?: string; name?: string }>;
  selectedIds: string[];
  selectionMode: boolean;
  onToggleSelect: (id: string) => void;
  onOpen: (s: Subject) => void;
  onAssign: (s: Subject) => void;
  onEdit: (s: Subject) => void;
  onDelete: (s: Subject) => void;
}

export function SubjectsBoard(props: BoardProps) {
  const { subjects, levelById } = props;
  const reduce = useReducedMotion();
  const groups = useMemo(() => {
    const map = new Map<FieldKey, Subject[]>();
    for (const s of subjects) {
      const f = subjectField(s);
      map.set(f, [...(map.get(f) ?? []), s]);
    }
    return FIELD_ORDER.filter((f) => map.has(f)).map((f) => ({ field: f, items: map.get(f)! }));
  }, [subjects]);

  return (
    <div className="space-y-8">
      {groups.map(({ field, items }, gi) => (
        <motion.section
          key={field}
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: Math.min(gi * 0.04, 0.2) }}
        >
          <header className="mb-2 flex items-baseline gap-2 px-1">
            <h2 className="text-sm font-semibold text-light-text-primary dark:text-dark-text-primary">
              {FIELD_META[field].label}
            </h2>
            <span className="text-xs tabular-nums text-light-text-muted dark:text-neutral-500">{items.length}</span>
          </header>
          {props.view === 'list' ? (
            <div className="overflow-hidden rounded-2xl border border-light-border bg-white dark:border-white/10 dark:bg-dark-surface">
              <AnimatePresence initial={false}>
                {items.map((s, i) => (
                  <SubjectRow
                    key={s.id}
                    subject={s}
                    first={i === 0}
                    stream={subjectStream(s, levelById.get(s.classLevelId ?? '')?.code, levelById.get(s.classLevelId ?? '')?.name ?? s.classLevelName)}
                    {...props}
                  />
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {items.map((s) => (
                <SubjectTile
                  key={s.id}
                  subject={s}
                  stream={subjectStream(s, levelById.get(s.classLevelId ?? '')?.code, levelById.get(s.classLevelId ?? '')?.name ?? s.classLevelName)}
                  {...props}
                />
              ))}
            </div>
          )}
        </motion.section>
      ))}
    </div>
  );
}

type ItemProps = BoardProps & { subject: Subject; stream: ReturnType<typeof inferLevelStream>; first?: boolean };

function SelectBox({ checked, onToggle, visible }: { checked: boolean; onToggle: () => void; visible: boolean }) {
  return (
    <button
      type="button"
      aria-label={checked ? 'Deselect' : 'Select'}
      aria-pressed={checked}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={cn(
        'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all',
        checked
          ? 'border-[var(--agora-blue)] bg-[var(--agora-blue)] text-white'
          : 'border-light-border bg-white hover:border-[var(--agora-blue)] dark:border-white/20 dark:bg-transparent',
        visible || checked ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100',
      )}
    >
      {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
    </button>
  );
}

function RowActions({ subject, kind, onAssign, onEdit, onDelete }: ItemProps) {
  const btn =
    'flex h-8 w-8 items-center justify-center rounded-lg text-light-text-muted transition-colors hover:bg-black/5 hover:text-light-text-primary dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white';
  return (
    <PermissionGate resource={PermissionResource.SUBJECTS} type={PermissionType.WRITE}>
      <span className="flex items-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
        <button
          type="button"
          className={btn}
          aria-label={kind === 'PRIMARY' ? 'Assign teacher' : 'Add teachers'}
          title={kind === 'PRIMARY' ? 'Assign teacher' : 'Add teachers'}
          onClick={(e) => {
            e.stopPropagation();
            onAssign(subject);
          }}
        >
          <UserPlus className="h-4 w-4" />
        </button>
        {!subject.isAgoraStandard && (
          <button
            type="button"
            className={btn}
            aria-label="Edit"
            title="Edit"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(subject);
            }}
          >
            <Pencil className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          className={cn(btn, 'hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-300')}
          aria-label="Delete"
          title="Delete"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(subject);
          }}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </span>
    </PermissionGate>
  );
}

function SubjectRow(p: ItemProps) {
  const { subject, stream, kind, selectedIds, selectionMode, onToggleSelect, onOpen, first } = p;
  const checked = selectedIds.includes(subject.id);
  const field = subjectField(subject);
  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, height: 0 }}
      role="button"
      tabIndex={0}
      onClick={() => (selectionMode ? onToggleSelect(subject.id) : onOpen(subject))}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectionMode ? onToggleSelect(subject.id) : onOpen(subject);
        }
      }}
      className={cn(
        'group flex cursor-pointer items-center gap-3 px-4 py-3 outline-none transition-colors',
        !first && 'border-t border-light-border dark:border-white/[0.06]',
        checked ? 'bg-[var(--agora-blue)]/[0.06]' : 'hover:bg-black/[0.02] focus-visible:bg-black/[0.03] dark:hover:bg-white/[0.03]',
      )}
    >
      <span className="relative h-9 w-9 shrink-0">
        <span
          className={cn(
            'flex h-9 w-9 items-center justify-center rounded-xl text-[11px] font-bold tracking-wide transition-opacity',
            FIELD_META[field].tile,
            (selectionMode || checked) ? 'opacity-0' : 'group-hover:opacity-0',
          )}
        >
          {monogram(subject)}
        </span>
        <span className="absolute inset-0 flex items-center justify-center">
          <SelectBox checked={checked} visible={selectionMode} onToggle={() => onToggleSelect(subject.id)} />
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-medium text-light-text-primary dark:text-dark-text-primary">{subject.name}</span>
          {!subject.isAgoraStandard && (
            <span className="shrink-0 rounded-md bg-neutral-100 px-1.5 py-px text-[11px] font-medium text-neutral-600 dark:bg-white/10 dark:text-neutral-300">
              Custom
            </span>
          )}
        </span>
        {subject.code && monogram(subject) !== subject.code.toUpperCase() && (
          <span className="text-xs text-light-text-muted dark:text-neutral-500">{subject.code}</span>
        )}
      </span>
      {kind === 'SECONDARY' && (
        <span className="hidden w-24 shrink-0 sm:block">
          <StreamChips stream={stream} />
        </span>
      )}
      <span className="hidden w-44 shrink-0 md:block">
        <TeacherFaces subject={subject} kind={kind} />
      </span>
      {!selectionMode && <RowActions {...p} />}
      <ChevronRight className="h-4 w-4 shrink-0 text-light-text-muted transition-transform group-hover:translate-x-0.5 dark:text-neutral-500" />
    </motion.div>
  );
}

function SubjectTile(p: ItemProps) {
  const { subject, stream, kind, selectedIds, selectionMode, onToggleSelect, onOpen } = p;
  const checked = selectedIds.includes(subject.id);
  const field = subjectField(subject);
  return (
    <motion.div
      layout="position"
      whileHover={{ y: -2 }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      role="button"
      tabIndex={0}
      onClick={() => (selectionMode ? onToggleSelect(subject.id) : onOpen(subject))}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectionMode ? onToggleSelect(subject.id) : onOpen(subject);
        }
      }}
      className={cn(
        'group relative flex cursor-pointer flex-col gap-4 rounded-2xl border bg-white p-4 outline-none transition-colors dark:bg-dark-surface',
        checked
          ? 'border-[var(--agora-blue)] bg-[var(--agora-blue)]/[0.04]'
          : 'border-light-border hover:border-black/15 focus-visible:border-[var(--agora-blue)] dark:border-white/10 dark:hover:border-white/20',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl text-xs font-bold tracking-wide', FIELD_META[field].tile)}>
          {monogram(subject)}
        </span>
        <span className="flex items-center gap-1">
          {!selectionMode && <RowActions {...p} />}
          <SelectBox checked={checked} visible={selectionMode} onToggle={() => onToggleSelect(subject.id)} />
        </span>
      </div>
      <div className="min-w-0">
        <p className="truncate font-semibold text-light-text-primary dark:text-dark-text-primary">{subject.name}</p>
        <div className="mt-1 flex items-center gap-2">
          {kind === 'SECONDARY' && <StreamChips stream={stream} />}
          {!subject.isAgoraStandard && (
            <span className="rounded-md bg-neutral-100 px-1.5 py-px text-[11px] font-medium text-neutral-600 dark:bg-white/10 dark:text-neutral-300">
              Custom
            </span>
          )}
        </div>
      </div>
      <div className="mt-auto border-t border-light-border pt-3 dark:border-white/[0.06]">
        <TeacherFaces subject={subject} kind={kind} />
      </div>
    </motion.div>
  );
}
