'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { ArrowUpRight, Mail, Phone } from 'lucide-react';
import type { RootState } from '@/lib/store/store';
import { BodyPortal } from '@/components/ui/BodyPortal';
import { EntityAvatar } from '@/components/ui/EntityAvatar';
import { useLazyGetPersonCardQuery, type PersonCard, type PersonKind } from '@/lib/store/api/peopleApi';
import { cn } from '@/lib/utils';

/** How long the pointer rests on a name before the card opens (half a second) */
const OPEN_DELAY = 500;
/** Grace period to move the pointer from the name onto the card */
const CLOSE_DELAY = 180;
const CARD_WIDTH = 300;

const STATUS: Record<NonNullable<PersonCard['status']>, { label: string; tone: string }> = {
  ACTIVE: { label: 'Active', tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' },
  NOT_ACTIVATED: { label: 'Not activated', tone: 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300' },
  SUSPENDED: { label: 'Suspended', tone: 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300' },
  ARCHIVED: { label: 'Archived', tone: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300' },
};

function lastSeen(card: PersonCard) {
  if (card.status === 'NOT_ACTIVATED') return 'Hasn’t claimed their account yet';
  if (!card.lastSeenAt) return 'Never signed in';
  const days = Math.floor((Date.now() - new Date(card.lastSeenAt).getTime()) / 86_400_000);
  if (days <= 0) return 'Signed in today';
  if (days === 1) return 'Last signed in yesterday';
  if (days < 30) return `Last signed in ${days} days ago`;
  return `Last signed in ${new Date(card.lastSeenAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

/**
 * Wrap a person's name or avatar to show a quick preview card after the pointer rests on it
 * (or it has keyboard focus) for half a second. The card is fetched as soon as the pointer arrives,
 * so it is usually ready by the time it opens, and it only shows what the viewer may see.
 */
export function PersonHover({
  kind,
  id,
  children,
  className,
  disabled,
}: {
  kind: PersonKind;
  id: string | null | undefined;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  const schoolId = useSelector((s: RootState) => s.auth.tenantId || s.auth.user?.schoolId) as string | undefined;
  const anchor = useRef<HTMLSpanElement>(null);
  const openTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [open, setOpen] = useState(false);
  const [fetchCard, { data, isFetching, isError }] = useLazyGetPersonCardQuery();
  const active = !disabled && !!id && !!schoolId;

  const clear = () => {
    clearTimeout(openTimer.current);
    clearTimeout(closeTimer.current);
  };
  const start = () => {
    if (!active) return;
    clear();
    fetchCard({ schoolId: schoolId!, kind, id: id! }, true);
    openTimer.current = setTimeout(() => setOpen(true), OPEN_DELAY);
  };
  const stop = () => {
    clearTimeout(openTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), CLOSE_DELAY);
  };
  const keep = () => clearTimeout(closeTimer.current);

  useEffect(() => clear, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onScroll = () => setOpen(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  if (!active) return <>{children}</>;

  return (
    <>
      <span
        ref={anchor}
        className={cn('inline-flex min-w-0 max-w-full cursor-pointer', className)}
        onMouseEnter={start}
        onMouseLeave={stop}
        onFocus={start}
        onBlur={stop}
      >
        {children}
      </span>
      {open && (
        <BodyPortal>
          <Floating anchor={anchor.current} onEnter={keep} onLeave={stop}>
            {data?.data && data.data.id === id ? (
              <CardBody card={data.data} />
            ) : isError ? (
              <p className="text-sm text-[var(--light-text-secondary)]">You can’t preview this person.</p>
            ) : (
              <CardSkeleton loading={isFetching} />
            )}
          </Floating>
        </BodyPortal>
      )}
    </>
  );
}

function Floating({
  anchor,
  children,
  onEnter,
  onLeave,
}: {
  anchor: HTMLElement | null;
  children: ReactNode;
  onEnter: () => void;
  onLeave: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  const place = useCallback(() => {
    if (!anchor || !ref.current) return;
    const a = anchor.getBoundingClientRect();
    const h = ref.current.offsetHeight;
    const gap = 8;
    const below = a.bottom + gap + h <= window.innerHeight - 8;
    const top = below ? a.bottom + gap : Math.max(8, a.top - gap - h);
    const left = Math.min(Math.max(8, a.left), window.innerWidth - CARD_WIDTH - 8);
    setPos({ top, left });
  }, [anchor]);

  useLayoutEffect(() => {
    place();
    if (!ref.current) return;
    const ro = new ResizeObserver(place);
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [place]);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Person preview"
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      // React passes events through portals: keep clicks in the card from reaching a clickable row behind it
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      style={{ width: CARD_WIDTH, top: pos?.top ?? -9999, left: pos?.left ?? -9999 }}
      className={cn(
        'fixed z-[90] rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xl shadow-slate-900/10 dark:border-white/10 dark:bg-[#151a23]',
        pos ? 'animate-in fade-in-0 zoom-in-95 duration-150' : 'opacity-0',
      )}
    >
      {children}
    </div>
  );
}

function CardBody({ card }: { card: PersonCard }) {
  const status = card.status ? STATUS[card.status] : null;
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3">
        <EntityAvatar name={card.name} imageUrl={card.photo} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-[var(--light-text-primary)] dark:text-white">{card.name}</p>
          <p className="truncate text-xs text-[var(--light-text-secondary)]">{card.headline}</p>
          {(status || card.publicId) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {status && <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium', status.tone)}>{status.label}</span>}
              {card.publicId && <span className="font-mono text-[11px] text-[var(--light-text-muted)]">{card.publicId}</span>}
            </div>
          )}
        </div>
      </div>

      {card.facts.length > 0 && (
        <dl className="space-y-1.5 border-t border-slate-100 pt-3 text-xs dark:border-white/10">
          {card.facts.map((f) => (
            <div key={f.label} className="grid grid-cols-[5.5rem_1fr] gap-2">
              <dt className="text-[var(--light-text-secondary)]">{f.label}</dt>
              <dd className="min-w-0 text-[var(--light-text-primary)] dark:text-slate-200">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {card.contact && (card.contact.email || card.contact.phone) && (
        <div className="space-y-1 border-t border-slate-100 pt-3 text-xs dark:border-white/10">
          {card.contact.email && (
            <a href={`mailto:${card.contact.email}`} className="flex items-center gap-2 truncate text-[var(--light-text-primary)] hover:text-blue-600 dark:text-slate-200">
              <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--light-text-muted)]" /> <span className="truncate">{card.contact.email}</span>
            </a>
          )}
          {card.contact.phone && (
            <a href={`tel:${card.contact.phone}`} className="flex items-center gap-2 text-[var(--light-text-primary)] hover:text-blue-600 dark:text-slate-200">
              <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--light-text-muted)]" /> {card.contact.phone}
            </a>
          )}
        </div>
      )}

      {(card.status || card.href) && (
        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] dark:border-white/10">
          <span className="text-[var(--light-text-muted)]">{card.status ? lastSeen(card) : ''}</span>
          {card.href && (
            <Link href={card.href} className="inline-flex shrink-0 items-center gap-0.5 font-medium text-blue-600 hover:underline dark:text-blue-400">
              Open profile <ArrowUpRight className="h-3 w-3" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

function CardSkeleton({ loading }: { loading: boolean }) {
  return (
    <div className="space-y-3" aria-busy={loading}>
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 animate-pulse rounded-full bg-slate-100 dark:bg-white/10" />
        <div className="flex-1 space-y-1.5">
          <div className="h-3.5 w-2/3 animate-pulse rounded bg-slate-100 dark:bg-white/10" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100 dark:bg-white/10" />
        </div>
      </div>
      <div className="h-10 animate-pulse rounded-lg bg-slate-50 dark:bg-white/5" />
    </div>
  );
}
