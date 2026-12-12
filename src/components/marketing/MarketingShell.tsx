import type { ReactNode } from 'react';
import { marketingFont } from './font';
import { MarketingNav } from './MarketingNav';
import { MarketingFooter } from './MarketingFooter';
import { SmoothScroll } from './SmoothScroll';

/** Frame for every public page: one typeface, fixed light palette, smooth scrolling. */
export function MarketingShell({ children }: { children: ReactNode }) {
  return (
    <div className={`mk ${marketingFont.variable}`}>
      <SmoothScroll />
      <MarketingNav />
      <main id="main" className="pt-[72px]">
        {children}
      </main>
      <MarketingFooter />
    </div>
  );
}
