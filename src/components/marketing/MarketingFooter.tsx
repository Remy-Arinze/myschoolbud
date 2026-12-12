import Link from 'next/link';
import { MarketingLogo } from './MarketingNav';
import { WHATSAPP_URL } from './contact';

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { href: '/#tour', label: 'Product tour' },
      { href: '/pricing', label: 'Pricing' },
      { href: '/auth/register-school', label: 'Set up your school' },
      { href: '/auth/login', label: 'Sign in' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/about', label: 'About' },
      { href: '/contact', label: 'Contact' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { href: '/privacy', label: 'Privacy policy' },
      { href: '/terms', label: 'Terms of service' },
    ],
  },
];

export function MarketingFooter() {
  return (
    <footer className="border-t border-mk-rule bg-white">
      <div className="mk-wrap grid gap-12 py-16 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-xs">
          <MarketingLogo />
          <p className="mt-4 text-[0.95rem] leading-relaxed text-mk-body">
            School management software for Nigerian schools, and a record that stays with every student for life.
          </p>
          <p className="mt-4 text-sm text-mk-muted">
            <a href="mailto:support@myschoolbud.com" className="hover:text-mk-ink">support@myschoolbud.com</a>
          </p>
          <p className="mt-1.5 text-sm text-mk-muted">
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="hover:text-mk-ink">
              Chat with us on WhatsApp
            </a>
          </p>
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="text-sm font-semibold text-mk-ink">{col.title}</h2>
            <ul className="mt-4 space-y-3">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-[0.95rem] text-mk-body transition-colors hover:text-mk-blue">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="mk-wrap flex flex-col gap-2 border-t border-mk-rule py-6 text-sm text-mk-muted md:flex-row md:justify-between">
        <p>&copy; {new Date().getFullYear()} Schoolbud. All rights reserved.</p>
        <p>Built in Lagos, Nigeria.</p>
      </div>
    </footer>
  );
}
