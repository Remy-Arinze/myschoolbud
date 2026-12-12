import type { Metadata } from 'next';
import { MarketingShell } from '@/components/marketing/MarketingShell';
import { WHATSAPP_URL } from '@/components/marketing/contact';

export const metadata: Metadata = {
  title: 'Contact us',
  description:
    'Ask about Schoolbud for your school, get help with your account, or send a privacy request. We’re based in Lagos, Nigeria.',
  alternates: { canonical: '/contact' },
};

const QUESTIONS_MAILTO =
  'mailto:sales@myschoolbud.com?subject=Question%20about%20Schoolbud&body=School%20name%3A%0ATown%20or%20city%3A%0ANumber%20of%20students%3A%0AYour%20question%3A%0A';

type Route = {
  id: string;
  title: string;
  body: string;
  action: { href: string; label: string; external?: boolean };
  secondary?: { href: string; label: string };
  detail: string;
  primary?: boolean;
};

const ROUTES: Route[] = [
  {
    id: 'questions',
    title: 'Questions before you sign up',
    body: 'Not sure Schoolbud fits how your school works, or which plan you need? Message us on WhatsApp for a quick answer, or email us with a little about your school.',
    action: { href: WHATSAPP_URL, label: 'Chat on WhatsApp', external: true },
    secondary: { href: QUESTIONS_MAILTO, label: 'Email instead' },
    detail: 'sales@myschoolbud.com',
    primary: true,
  },
  {
    id: 'support',
    title: 'Help with your account',
    body: 'Already using Schoolbud? Tell us your school’s name and what you were trying to do, and include a screenshot if you can.',
    action: { href: 'mailto:support@myschoolbud.com', label: 'Email support' },
    detail: 'support@myschoolbud.com',
  },
  {
    id: 'privacy',
    title: 'Privacy and data requests',
    body: 'To see, correct or delete personal data, or to raise a privacy concern. If your request is about a student, we may route it through their school.',
    action: { href: 'mailto:privacy@myschoolbud.com', label: 'Email our privacy team' },
    detail: 'privacy@myschoolbud.com',
  },
];

export default function ContactPage() {
  return (
    <MarketingShell>
      <section aria-labelledby="contact-title" className="mk-wrap pb-24 pt-16 md:pt-24">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div>
            <h1 id="contact-title" className="text-[2.6rem] font-extrabold leading-[1.04] tracking-[-0.035em] text-mk-ink md:text-[3.6rem]">
              Talk to us
            </h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-mk-body">
              We usually reply within one working day. We’re based in Lagos and work with schools across Nigeria.
            </p>
          </div>

          <div className="border-t border-mk-rule">
            {ROUTES.map((r) => (
              <div key={r.id} id={r.id} className="scroll-mt-24 border-b border-mk-rule py-8">
                <h2 className="text-[1.4rem] font-bold text-mk-ink">{r.title}</h2>
                <p className="mt-3 max-w-[36rem] leading-relaxed text-mk-body">{r.body}</p>
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
                  <a
                    href={r.action.href}
                    className={`mk-btn ${r.primary ? 'mk-btn-primary' : 'mk-btn-quiet'}`}
                    {...(r.action.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  >
                    {r.action.label}
                  </a>
                  {r.secondary && (
                    <a href={r.secondary.href} className="mk-btn mk-btn-quiet">
                      {r.secondary.label}
                    </a>
                  )}
                  <span className="text-sm text-mk-muted">{r.detail}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
