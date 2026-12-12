import { Schibsted_Grotesk } from 'next/font/google';

/** The marketing site's one typeface. Scoped to public pages via MarketingShell. */
export const marketingFont = Schibsted_Grotesk({
  subsets: ['latin'],
  variable: '--font-mk',
  display: 'swap',
});
