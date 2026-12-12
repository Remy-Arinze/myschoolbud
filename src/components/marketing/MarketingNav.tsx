'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/#tour', label: 'Product' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
];

export function MarketingLogo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <Image src="/assets/logos/agora_main.png" alt="" width={28} height={28} className="h-7 w-7 object-contain" aria-hidden priority />
      <span className="text-[1.05rem] font-bold tracking-[-0.02em] text-mk-ink">Schoolbud</span>
    </span>
  );
}

export function MarketingNav() {
  const pathname = usePathname();
  const { isAuthenticated, getDashboardPath } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const signedIn = mounted && isAuthenticated;
  const isActive = (href: string) => !href.startsWith('/#') && pathname.startsWith(href);

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 bg-white/90 backdrop-blur-md transition-[box-shadow] duration-300',
        scrolled || open ? 'shadow-[0_1px_0_#DDE4EE]' : 'shadow-none',
      )}
    >
      <nav aria-label="Main" className="mk-wrap flex h-[72px] items-center justify-between">
        <Link href="/" aria-label="Schoolbud home" className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-mk-blue">
          <MarketingLogo />
        </Link>

        <ul className="hidden items-center gap-8 md:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={isActive(l.href) ? 'page' : undefined}
                className={cn(
                  'text-[0.95rem] transition-colors hover:text-mk-ink',
                  isActive(l.href) ? 'text-mk-ink font-semibold' : 'text-mk-body',
                )}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-5 md:flex">
          {signedIn ? (
            <Link href={getDashboardPath()} className="mk-btn mk-btn-primary">
              Open dashboard
            </Link>
          ) : (
            <>
              <Link href="/auth/login" className="text-[0.95rem] text-mk-body hover:text-mk-ink">
                Sign in
              </Link>
              <Link href="/auth/register-school" className="mk-btn mk-btn-primary">
                Set up your school
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="-mr-2 rounded-md p-2 text-mk-ink md:hidden"
          aria-expanded={open}
          aria-controls="mk-mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </nav>

      {open && (
        <div id="mk-mobile-menu" className="border-t border-mk-rule bg-white px-5 pb-6 pt-2 md:hidden">
          <ul>
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={() => setOpen(false)} className="block border-b border-mk-rule py-4 text-lg text-mk-ink">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-6 grid gap-3">
            {signedIn ? (
              <Link href={getDashboardPath()} className="mk-btn mk-btn-primary w-full">
                Open dashboard
              </Link>
            ) : (
              <>
                <Link href="/auth/register-school" className="mk-btn mk-btn-primary w-full">
                  Set up your school
                </Link>
                <Link href="/auth/login" className="mk-btn mk-btn-quiet w-full">
                  Sign in
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
