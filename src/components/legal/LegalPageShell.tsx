import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { MarketingShell } from '@/components/marketing/MarketingShell';

export type LegalTocItem = { id: string; label: string };

export function LegalPageShell({
    title,
    lastUpdated,
    intro,
    toc,
    otherLegalHref,
    otherLegalLabel,
    children,
}: {
    title: string;
    /** Kept for callers; the legal pages no longer show an icon. */
    icon?: LucideIcon;
    lastUpdated: string;
    intro: string;
    toc: LegalTocItem[];
    otherLegalHref: string;
    otherLegalLabel: string;
    children: ReactNode;
}) {
    return (
        <MarketingShell>
            <div className="mk-wrap pb-24 pt-16 md:pt-20">
                <header className="max-w-3xl">
                    <h1 className="text-[2.4rem] font-extrabold leading-[1.05] tracking-[-0.03em] text-mk-ink md:text-[3.2rem]">{title}</h1>
                    <p className="mt-5 text-lg leading-relaxed text-mk-body">{intro}</p>
                    <p className="mt-4 text-sm text-mk-muted">
                        Last updated {lastUpdated}. See also our{' '}
                        <Link href={otherLegalHref} className="text-mk-blue underline decoration-mk-blue/30 underline-offset-4 hover:decoration-mk-blue">
                            {otherLegalLabel}
                        </Link>
                        .
                    </p>
                </header>

                <div className="mt-14 lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-16">
                    <nav aria-label="On this page" className="mb-12 lg:sticky lg:top-24 lg:mb-0 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto" data-lenis-prevent>
                        <h2 className="text-sm font-semibold text-mk-ink">On this page</h2>
                        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm lg:flex-col lg:gap-2">
                            {toc.map((item) => (
                                <li key={item.id}>
                                    <a href={`#${item.id}`} className="text-mk-body hover:text-mk-blue">
                                        {item.label}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    <div className="max-w-[44rem] space-y-12 text-[1rem] leading-[1.7] text-mk-body [&_a]:text-mk-blue [&_strong]:text-mk-ink">
                        {children}
                    </div>
                </div>
            </div>
        </MarketingShell>
    );
}

export function LegalSection({
    id,
    title,
    children,
}: {
    id: string;
    title: string;
    children: ReactNode;
}) {
    return (
        <section id={id} className="space-y-4 scroll-mt-24">
            <h2 className="text-[1.5rem] font-bold leading-tight text-mk-ink">
                {title}
            </h2>
            {children}
        </section>
    );
}

export function LegalH3({ children }: { children: ReactNode }) {
    return (
        <h3 className="pt-2 text-[1.1rem] font-semibold text-mk-ink">
            {children}
        </h3>
    );
}

export function LegalList({ children }: { children: ReactNode }) {
    return <ul className="list-disc pl-6 space-y-2">{children}</ul>;
}

export function LegalContactCard({
    title,
    lines,
}: {
    title: string;
    lines: ReactNode[];
}) {
    return (
        <div className="rounded-lg bg-mk-paper p-6">
            <p className="mb-2 font-semibold text-mk-ink">
                {title}
            </p>
            {lines.map((line, i) => (
                <p key={i}>{line}</p>
            ))}
        </div>
    );
}
