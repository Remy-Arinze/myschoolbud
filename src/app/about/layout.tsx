import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'About us',
  description:
    'Schoolbud is school management software built in Lagos for Nigerian primary and secondary schools: results, fees, timetables, admissions and teaching in one place.',
  alternates: { canonical: '/about' },
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
