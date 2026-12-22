'use client';

import { Checkbox } from '@/components/ui/Checkbox';
import { settingsText } from '@/components/settings/SettingsSection';

export interface Choice {
  value: string;
  label: string;
  hint?: string;
  /** Always on: shown ticked and can't be turned off. */
  locked?: boolean;
}

/**
 * A set of tick boxes for a setting that stores a list of fixed values, so nobody has to type
 * codes like BANK_TRANSFER (a typo used to switch features off without saying so).
 * Saved values that aren't one of `choices` (old typos) are dropped at the next change.
 */
export function ChoiceChecks({
  choices,
  value,
  onChange,
}: {
  choices: Choice[];
  value: string[] | undefined;
  onChange: (next: string[]) => void;
}) {
  const selected = new Set(value ?? []);
  const toggle = (v: string, on: boolean) => {
    const next = new Set(selected);
    if (on) next.add(v);
    else next.delete(v);
    onChange(choices.map((c) => c.value).filter((x) => next.has(x) || choices.find((c) => c.value === x)?.locked));
  };
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {choices.map((c) => (
        <label
          key={c.value}
          className="flex items-start gap-2.5 rounded-lg border border-[var(--light-border)] px-3 py-2.5"
          style={settingsText.body}
        >
          <Checkbox
            className="mt-0.5"
            checked={c.locked || selected.has(c.value)}
            disabled={c.locked}
            onCheckedChange={(v) => toggle(c.value, !!v)}
          />
          <span>
            <span className="block font-medium text-light-text-primary dark:text-dark-text-primary">{c.label}</span>
            {c.hint && (
              <span className="block text-light-text-secondary dark:text-dark-text-secondary" style={settingsText.small}>
                {c.hint}
              </span>
            )}
          </span>
        </label>
      ))}
    </div>
  );
}
