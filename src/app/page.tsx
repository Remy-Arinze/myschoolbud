import type { Metadata } from 'next';
import HomeContent from './HomeContent';
import { HOME_FAQ } from '@/components/marketing/faq-data';
import { JsonLd } from '@/components/marketing/JsonLd';
import { getShowcaseSchools } from '@/components/marketing/showcase';

export const metadata: Metadata = {
  title: { absolute: 'Schoolbud | School Management Software for Nigerian Schools' },
  description:
    'Run your whole school from one place. Report cards and results, school fees and receipts, timetables, admissions and lesson planning for Nigerian primary and secondary schools.',
  alternates: { canonical: '/' },
};

export default async function Home() {
  const schools = await getShowcaseSchools();
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: HOME_FAQ.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        }}
      />
      <HomeContent schools={schools} />
    </>
  );
}
