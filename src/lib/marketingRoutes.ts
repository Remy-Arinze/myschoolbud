/** Public marketing pages. They use a fixed light design, whatever theme the user picked for the dashboard. */
export const MARKETING_PATHS = ['/', '/pricing', '/about', '/contact', '/privacy', '/terms'];

export function isMarketingPath(pathname: string | null | undefined): boolean {
  return !!pathname && MARKETING_PATHS.includes(pathname.replace(/\/+$/, '') || '/');
}
