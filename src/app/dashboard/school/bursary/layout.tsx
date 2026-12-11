import type { ReactNode } from 'react';
import { BursaryGate } from '@/components/bursary/access';

/** Bursary is part of Pro: the gate shows the upgrade screen on Free, or collect-only after a downgrade. */
export default function BursaryLayout({ children }: { children: ReactNode }) {
  return <BursaryGate>{children}</BursaryGate>;
}
