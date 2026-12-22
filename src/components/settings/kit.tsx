'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/bursary/kit';
import { Toggle } from '@/components/bursary/StructureBuilder';
import { inputCls } from '@/components/bursary/RecordPaymentModal';
import { PermissionResource, PermissionType, useCurrentAdminPermissions } from '@/hooks/usePermissions';
import { useUpdateSettingsSectionMutation, type SettingsSection } from '@/lib/store/api/schoolSettingsApi';
import { saveErrorMessage } from '@/components/settings/SettingsSection';

/**
 * The settings tabs' building blocks, matching Bursary: a panel per topic, one row per setting
 * (what it does on the left, the control on the right), and one save bar that only shows up
 * when something has changed.
 */
export { Panel, Toggle, inputCls };

export const text = {
  body: { fontSize: 'var(--text-body)' } as const,
  small: { fontSize: 'var(--text-small)' } as const,
  tiny: { fontSize: 'var(--text-tiny)' } as const,
};

/** A panel whose rows are separated by lines, edge to edge. */
export function RowsPanel({ title, description, action, children }: { title: ReactNode; description?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <Panel title={title} description={description} action={action} bodyClassName="p-0">
      <div className="divide-y divide-[var(--light-border)]">{children}</div>
    </Panel>
  );
}

/** One setting: a name and a plain-words hint, with its control on the right (below, on phones). */
export function SettingRow({
  label,
  hint,
  children,
  stack,
  className,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children?: ReactNode;
  /** Put the control under the text at every size (wide controls). */
  stack?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('flex gap-x-6 gap-y-3 px-4 py-3.5', stack ? 'flex-col' : 'flex-col sm:flex-row sm:items-center', className)}>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-[var(--light-text-primary)]" style={text.body}>
          {label}
        </p>
        {hint && (
          <p className="mt-0.5 text-[var(--light-text-muted)]" style={text.small}>
            {hint}
          </p>
        )}
      </div>
      {children != null && <div className={cn(!stack && 'sm:shrink-0')}>{children}</div>}
    </div>
  );
}

/** A switch row: the whole row is the label. */
export function ToggleRow({ label, hint, on, onChange, disabled }: { label: ReactNode; hint?: ReactNode; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <SettingRow label={label} hint={hint}>
      <Toggle on={on} onChange={onChange} disabled={disabled} />
    </SettingRow>
  );
}

export function Select<T extends string | number>({
  value,
  onChange,
  options,
  className,
  disabled,
  ariaLabel,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string }>;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <select
      aria-label={ariaLabel}
      disabled={disabled}
      value={String(value)}
      onChange={(e) => {
        const hit = options.find((o) => String(o.value) === e.target.value);
        if (hit) onChange(hit.value);
      }}
      className={cn(inputCls, 'w-full cursor-pointer pr-8 sm:w-64', className)}
    >
      {options.map((o) => (
        <option key={String(o.value)} value={String(o.value)}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/** A whole-number field with its unit after it ("lessons", "days"). Empty means null when `allowEmpty`. */
export function NumberField({
  value,
  onChange,
  unit,
  min,
  max,
  allowEmpty,
  placeholder,
  disabled,
  ariaLabel,
  className,
}: {
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  unit?: string;
  min?: number;
  max?: number;
  allowEmpty?: boolean;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <input
        type="number"
        inputMode="numeric"
        aria-label={ariaLabel}
        min={min}
        max={max}
        disabled={disabled}
        placeholder={placeholder}
        value={value ?? ''}
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === '') return onChange(allowEmpty ? null : (min ?? 0));
          const n = Math.round(Number(raw));
          if (Number.isFinite(n)) onChange(n);
        }}
        className={cn(inputCls, 'w-24 text-right tabular-nums', className)}
      />
      {unit && (
        <span className="text-[var(--light-text-muted)]" style={text.small}>
          {unit}
        </span>
      )}
    </span>
  );
}

/**
 * A tab's unsaved copy of one settings section. `dirty` is true once it differs from what's
 * saved; `reset` throws the changes away. A refetch only replaces the draft when nothing is unsaved.
 */
export function useDraft<T extends object>(saved: T | null | undefined) {
  const [draft, setDraft] = useState<T | null>(saved ?? null);
  const savedJson = useMemo(() => (saved ? JSON.stringify(saved) : ''), [saved]);
  const [base, setBase] = useState(savedJson);
  useEffect(() => {
    if (!saved) return;
    setDraft((d) => (d == null || JSON.stringify(d) === base ? saved : d));
    setBase(savedJson);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedJson]);
  const dirty = !!draft && JSON.stringify(draft) !== savedJson;
  const set = useCallback((patch: Partial<T>) => setDraft((d) => ({ ...(d ?? ({} as T)), ...patch })), []);
  const reset = useCallback(() => setDraft(saved ?? null), [saved]);
  return { draft, set, setDraft, dirty, reset };
}

/** Saves a settings section and reports the server's reason if it refuses. */
export function useSaveSection(section: SettingsSection, successMessage: string) {
  const [update, { isLoading }] = useUpdateSettingsSectionMutation();
  const save = useCallback(
    async (body: Record<string, unknown>) => {
      try {
        await update({ section, body }).unwrap();
        toast.success(successMessage);
        return true;
      } catch (err) {
        toast.error(saveErrorMessage(err));
        return false;
      }
    },
    [update, section, successMessage],
  );
  return { save, saving: isLoading };
}

export function useCanEditSettings() {
  const { hasPermission } = useCurrentAdminPermissions();
  return hasPermission(PermissionResource.SETTINGS, PermissionType.WRITE);
}

/** Floats at the bottom of the page while there are unsaved changes. */
export function SaveBar({ dirty, saving, onSave, onReset, what = 'changes' }: { dirty: boolean; saving: boolean; onSave: () => void; onReset: () => void; what?: string }) {
  const canEdit = useCanEditSettings();
  // Leaving with unsaved changes asks first
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  if (!canEdit) return null;
  return (
    <AnimatePresence>
      {dirty && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          className="sticky bottom-4 z-20 mt-2 flex items-center justify-between gap-3 rounded-xl border border-[var(--light-border)] bg-white/95 px-4 py-3 shadow-[0_8px_30px_rgba(2,23,61,0.12)] backdrop-blur"
        >
          <p className="text-[var(--light-text-secondary)]" style={text.small}>
            You have unsaved {what}.
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={onReset} disabled={saving}>
              Undo
            </Button>
            <Button size="sm" onClick={onSave} disabled={saving}>
              {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Save
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Loading placeholder shaped like the panels. */
export function PanelsSkeleton({ panels = 3 }: { panels?: number }) {
  return (
    <div className="space-y-5">
      {Array.from({ length: panels }, (_, i) => (
        <div key={i} className="h-40 animate-pulse rounded-xl bg-[var(--light-surface)]" />
      ))}
    </div>
  );
}

/** A note inside a panel, e.g. "Part of Pro". */
export function Note({ children, tone = 'blue', className }: { children: ReactNode; tone?: 'blue' | 'amber'; className?: string }) {
  return (
    <p
      className={cn(
        'rounded-lg px-3 py-2',
        tone === 'amber' ? 'bg-amber-50 text-amber-900' : 'bg-[color-mix(in_srgb,var(--agora-blue)_7%,white)] text-[var(--light-text-secondary)]',
        className,
      )}
      style={text.small}
    >
      {children}
    </p>
  );
}
