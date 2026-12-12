import type { Metadata, Viewport } from 'next';
import { Montserrat, Geist } from 'next/font/google';
import './globals.css';
import StoreProvider from '@/lib/store/StoreProvider';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { Toaster } from 'react-hot-toast';
import { RumProvider } from '@/lib/observability/RumProvider';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { PortalProvider } from '@/components/portal/PortalProvider';
import { InlineScript } from '@/components/InlineScript';
import { MARKETING_PATHS } from '@/lib/marketingRoutes';

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['100', '200', '300', '400', '500', '600', '700', '800', '900'],
  style: ['normal', 'italic'],
  variable: '--font-montserrat',
  display: 'swap',
});

const geistSans = Geist({
  subsets: ['latin'],
  variable: '--font-geist-sans',
  display: 'swap',
});

const SITE_URL = 'https://www.myschoolbud.com';
const SITE_DESCRIPTION =
  'School management software for Nigerian primary and secondary schools: report cards and results, school fees and receipts, timetables, admissions and lesson planning, with an AI assistant built in.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Schoolbud | School Management Software for Nigerian Schools',
    template: '%s | Schoolbud',
  },
  description: SITE_DESCRIPTION,
  applicationName: 'Schoolbud',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Schoolbud',
  },
  keywords: [
    'school management software Nigeria',
    'school management system',
    'school portal',
    'report card software',
    'result computation software',
    'school fees payment',
    'school timetable generator',
    'online school admission',
    'CBT software for schools',
    'NERDC scheme of work',
    'Schoolbud',
    'Myschoolbud',
  ],
  authors: [{ name: 'Schoolbud' }],
  creator: 'Schoolbud',
  publisher: 'Schoolbud',
  openGraph: {
    type: 'website',
    locale: 'en_NG',
    url: SITE_URL,
    siteName: 'Schoolbud',
    title: 'Schoolbud: run your whole school from one place',
    description:
      'Results, school fees, timetables and admissions for Nigerian schools, with an assistant that knows your school.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Schoolbud: run your whole school from one place',
    description:
      'Results, school fees, timetables and admissions for Nigerian schools, with an assistant that knows your school.',
  },
  icons: {
    icon: [
      { url: '/assets/favicon.ico' },
      { url: '/assets/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/assets/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [{ url: '/assets/apple-touch-icon.png' }],
  },
  other: {
    'mobile-web-app-capable': 'yes',
  },
};

export const viewport: Viewport = {
  themeColor: '#007FFF',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${geistSans.variable} ${montserrat.variable}`} suppressHydrationWarning>
      <head>
        {/* Initial Theme Script to avoid FOUC */}
        <InlineScript
          html={`
              try {
                var stored = localStorage.getItem('agora-theme');
                var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                var path = location.pathname.replace(/\\/+$/, '') || '/';
                var marketing = ${JSON.stringify(MARKETING_PATHS)}.indexOf(path) !== -1;
                var theme = marketing ? 'light'
                          : stored === 'dark' ? 'dark'
                          : stored === 'system' ? (prefersDark ? 'dark' : 'light')
                          : 'light';
                if (theme === 'dark') {
                  document.documentElement.classList.add('dark');
                  document.documentElement.classList.remove('light');
                } else {
                  document.documentElement.classList.add('light');
                  document.documentElement.classList.remove('dark');
                }
              } catch (e) {}
            `}
        />
        {/* Structured data: who we are and what the product is */}
        <InlineScript
          type="application/ld+json"
          html={JSON.stringify({
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'Organization',
                '@id': `${SITE_URL}/#organization`,
                name: 'Schoolbud',
                alternateName: ['Myschoolbud', 'myschoolbud.com'],
                url: SITE_URL,
                logo: `${SITE_URL}/assets/android-chrome-512x512.png`,
                email: 'support@myschoolbud.com',
                contactPoint: {
                  '@type': 'ContactPoint',
                  contactType: 'customer support',
                  email: 'support@myschoolbud.com',
                  areaServed: 'NG',
                  availableLanguage: ['English'],
                },
                address: { '@type': 'PostalAddress', addressLocality: 'Lagos', addressCountry: 'NG' },
              },
              {
                '@type': 'WebSite',
                '@id': `${SITE_URL}/#website`,
                url: SITE_URL,
                name: 'Schoolbud',
                alternateName: 'myschoolbud.com',
                publisher: { '@id': `${SITE_URL}/#organization` },
                inLanguage: 'en-NG',
              },
              {
                '@type': 'SoftwareApplication',
                name: 'Schoolbud',
                applicationCategory: 'BusinessApplication',
                applicationSubCategory: 'School management software',
                operatingSystem: 'Web browser',
                url: SITE_URL,
                description: SITE_DESCRIPTION,
                areaServed: { '@type': 'Country', name: 'Nigeria' },
                publisher: { '@id': `${SITE_URL}/#organization` },
              },
            ],
          }).replace(/</g, '\\u003c')}
        />
      </head>
      <body className={geistSans.className} suppressHydrationWarning={true}>
        <ThemeProvider>
          <StoreProvider>
            <PortalProvider>
            <RumProvider>
              <ErrorBoundary>
                {children}
              </ErrorBoundary>
              <Toaster position="top-right" containerStyle={{ zIndex: 99999 }} />
            </RumProvider>
            </PortalProvider>
          </StoreProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
