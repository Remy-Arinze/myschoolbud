'use client';

import { cn } from '@/lib/utils';

/** Use these instead of Tailwind text-sm / text-xs in settings panels. */
export const settingsText = {
  body: { fontSize: 'var(--text-body)' } as const,
  small: { fontSize: 'var(--text-small)' } as const,
  tiny: { fontSize: 'var(--text-tiny)' } as const,
};

interface SettingsSectionProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

export function SettingsSection({ title, description, children, className }: SettingsSectionProps) {
  // Drawn like Bursary's panels, so every settings tab looks the same
  return (
    <section className={cn('rounded-xl border border-[var(--light-border)] bg-[var(--light-surface)] shadow-[0_1px_2px_rgba(2,23,61,0.04)]', className)}>
      <header className="border-b border-[var(--light-border)] px-4 py-3">
        <h2 className="font-semibold text-[var(--light-text-primary)]" style={{ fontSize: 'var(--text-section-title)' }}>
          {title}
        </h2>
        {description && (
          <p className="mt-0.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
            {description}
          </p>
        )}
      </header>
      <div className="space-y-3 p-4">{children}</div>
    </section>
  );
}

/** The server's reason a save was refused (one rule message, or several joined), else a plain fallback. */
export function saveErrorMessage(err: unknown): string {
  const msg = (err as { data?: { message?: unknown } })?.data?.message;
  if (Array.isArray(msg) && msg.length) return msg.map(String).join('. ');
  if (typeof msg === 'string' && msg) return msg;
  return 'Couldn’t save. Please try again.';
}
