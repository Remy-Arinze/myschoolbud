import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/dashboard/', '/auth/', '/api/', '/payment/', '/payout-change/', '/verify/', '/sentry-test'],
    },
    sitemap: 'https://www.myschoolbud.com/sitemap.xml',
    host: 'https://www.myschoolbud.com',
  };
}
