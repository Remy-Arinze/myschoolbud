'use client';

import { useEffect, useState } from 'react';
import { LayoutGrid, Rows3 } from 'lucide-react';
import { Segmented } from '@/components/ui/Segmented';

type Mode = 'grid' | 'list';

interface ViewToggleProps {
  value: Mode;
  onChange: (value: Mode) => void;
  className?: string;
}

/** Grid / list switch. Pair with usePersistedView so each page remembers the choice. */
export function ViewToggle({ value, onChange, className }: ViewToggleProps) {
  return (
    <Segmented<Mode>
      aria-label="Layout"
      value={value}
      onChange={onChange}
      className={className}
      options={[
        { value: 'list', icon: <Rows3 className="h-4 w-4" />, ariaLabel: 'List view' },
        { value: 'grid', icon: <LayoutGrid className="h-4 w-4" />, ariaLabel: 'Grid view' },
      ]}
    />
  );
}

/** Grid/list choice kept in localStorage per page key. */
export function usePersistedView(key: string, fallback: Mode = 'list'): [Mode, (m: Mode) => void] {
  const storageKey = `schoolbud:view:${key}`;
  const [mode, setMode] = useState<Mode>(fallback);
  useEffect(() => {
    const saved = window.localStorage.getItem(storageKey);
    if (saved === 'grid' || saved === 'list') setMode(saved);
  }, [storageKey]);
  const update = (m: Mode) => {
    setMode(m);
    try {
      window.localStorage.setItem(storageKey, m);
    } catch {
      /* private mode */
    }
  };
  return [mode, update];
}
