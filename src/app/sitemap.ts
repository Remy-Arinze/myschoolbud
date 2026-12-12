import type { MetadataRoute } from 'next';

const BASE_URL = 'https://www.myschoolbud.com';

/**
 * Public pages only. Bump `updated` when a page's content meaningfully changes:
 * a fresh date on every request tells search engines nothing.
 */
const PAGES: { path: string; updated: string; priority: number; changeFrequency: 'weekly' | 'monthly' | 'yearly' }[] = [
  { path: '/', updated: '2026-12-11', priority: 1, changeFrequency: 'weekly' },
  { path: '/pricing', updated: '2026-12-11', priority: 0.9, changeFrequency: 'monthly' },
  { path: '/about', updated: '2026-12-11', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/contact', updated: '2026-12-11', priority: 0.7, changeFrequency: 'yearly' },
  { path: '/privacy', updated: '2026-09-05', priority: 0.3, changeFrequency: 'yearly' },
  { path: '/terms', updated: '2026-09-05', priority: 0.3, changeFrequency: 'yearly' },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((p) => ({
    url: `${BASE_URL}${p.path === '/' ? '' : p.path}`,
    lastModified: new Date(p.updated),
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));
}
