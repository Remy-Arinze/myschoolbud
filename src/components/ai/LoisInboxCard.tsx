'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react';
import { useGetLoisInsightQuery, useGetLoisInsightsQuery, useMarkLoisInsightReadMutation } from '@/lib/store/api/aiApi';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { LoisInsightDto } from '@/lib/store/api/aiApi';
import { useLoisWorkspaceOptional } from './LoisWorkspace';
import { LoisOrb } from './LoisOrb';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/lib/utils';
import { insightListHref, insightListLabel, LOIS_INSIGHT_TYPE_LABEL, STUDENT_SAFETY_INSIGHT } from './loisInsightUi';
import { BudSafetyReport } from './BudSafetyReport';

export function useUnreadLoisInsightCount(schoolId?: string) {
  const { data } = useGetLoisInsightsQuery(
    { schoolId: schoolId || '', limit: 8 },
    { skip: !schoolId },
  );
  return (data?.data ?? []).filter((insight) => insight.unread).length;
}

/** Opens a Bud safety report from a link (the alert email and the bell use ?budSafety=<id>). */
function BudSafetyParamInner({ onOpen }: { onOpen: (id: string) => void }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const id = params.get('budSafety');
  useEffect(() => {
    if (!id) return;
    onOpen(id);
    const next = new URLSearchParams(params.toString());
    next.delete('budSafety');
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [id, onOpen, params, pathname, router]);
  return null;
}

/**
 * A Bud safety report in a pop-up on the Overview. Works on every plan, with or without Lois,
 * and marks the report read for this person.
 */
function useBudSafetyModal(schoolId: string, insights: LoisInsightDto[]) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [markRead] = useMarkLoisInsightReadMutation();
  const listed = openId ? insights.find((i) => i.id === openId) : undefined;
  const { data: fetched } = useGetLoisInsightQuery({ schoolId, insightId: openId || '' }, { skip: !openId || !!listed });
  const insight = listed ?? fetched?.data;
  useEffect(() => {
    if (insight?.unread) void markRead({ schoolId, insightId: insight.id });
  }, [insight?.id, insight?.unread, markRead, schoolId]);
  const open = useCallback((id: string) => setOpenId(id), []);
  const element = (
    <>
      <Suspense fallback={null}>
        <BudSafetyParamInner onOpen={open} />
      </Suspense>
      <Modal isOpen={!!openId && !!insight} onClose={() => setOpenId(null)} title={insight?.title ?? 'From Bud'} size="lg">
        {insight ? <BudSafetyReport insight={insight} schoolId={schoolId} /> : null}
      </Modal>
    </>
  );
  return { open, isOpen: !!openId, element };
}

function BriefItem({
  insight,
  onOpenBriefing,
}: {
  insight: LoisInsightDto;
  onOpenBriefing: (id: string) => void;
}) {
  const listHref = insightListHref(insight);

  return (
    <div className="min-w-0">
      <div className="flex items-start justify-between gap-3">
        <p className="flex min-w-0 items-start gap-2 font-medium text-light-text-primary dark:text-dark-text-primary">
          {insight.unread ? (
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" aria-hidden />
          ) : null}
          <span className="min-w-0">{insight.title}</span>
        </p>
        {LOIS_INSIGHT_TYPE_LABEL[insight.type] ? (
          <span
            className="shrink-0 text-light-text-muted dark:text-dark-text-muted"
            style={{ fontSize: 'var(--text-small)' }}
          >
            {LOIS_INSIGHT_TYPE_LABEL[insight.type]}
          </span>
        ) : null}
      </div>
      {insight.summary ? (
        <p
          className="mt-1 text-light-text-secondary dark:text-dark-text-secondary line-clamp-2"
          style={{ fontSize: 'var(--text-body)' }}
        >
          {insight.summary}
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
          style={{ fontSize: 'var(--text-small)' }}
          onClick={() => onOpenBriefing(insight.id)}
        >
          {insight.type === STUDENT_SAFETY_INSIGHT ? 'Read report' : insight.unread ? 'Read briefing' : 'Open in Lois'}
        </button>
        {listHref ? (
          <Link
            href={listHref}
            className="text-light-text-secondary hover:underline dark:text-dark-text-secondary"
            style={{ fontSize: 'var(--text-small)' }}
          >
            {insightListLabel(insight.type)}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        'rounded-md p-1 text-light-text-muted dark:text-dark-text-muted hover:bg-black/5 dark:hover:bg-white/10 hover:text-light-text-primary dark:hover:text-dark-text-primary',
        disabled && 'pointer-events-none opacity-30',
      )}
    >
      {children}
    </button>
  );
}

export function LoisInboxCard({ schoolId, variant = 'inline' }: { schoolId: string; variant?: 'inline' | 'panel' }) {
  if (variant === 'panel') return <LoisNoticedReel schoolId={schoolId} />;
  return <LoisInboxInline schoolId={schoolId} />;
}

const REEL_MS = 7000;
const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * The Overview's "Lois noticed": one briefing at a time, story-style progress bars
 * on top that fill while it plays, pause on hover or focus, and jump on click.
 */
function LoisNoticedReel({ schoolId }: { schoolId: string }) {
  const workspace = useLoisWorkspaceOptional();
  const { data, isLoading } = useGetLoisInsightsQuery({ schoolId, limit: 20 }, { skip: !schoolId });
  const insights = data?.data ?? [];
  const unread = insights.filter((i) => i.unread).length;
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [paused, setPaused] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const reduce = useReducedMotion();
  const count = insights.length;
  const current = count ? insights[Math.min(index, count - 1)] : null;
  const safety = useBudSafetyModal(schoolId, insights);

  const go = useCallback(
    (next: number, d: 1 | -1) => {
      if (!count) return;
      setDir(d);
      setIndex(((next % count) + count) % count);
    },
    [count],
  );

  // Advance after the bar fills. Keyed on index so a jump restarts the timer.
  useEffect(() => {
    if (count < 2 || paused || expanded || safety.isOpen || reduce) return;
    const t = window.setTimeout(() => go(index + 1, 1), REEL_MS);
    return () => window.clearTimeout(t);
  }, [count, paused, expanded, safety.isOpen, reduce, index, go]);

  const openBriefing = (id: string) => {
    setExpanded(false);
    if (insights.find((i) => i.id === id)?.type === STUDENT_SAFETY_INSIGHT) safety.open(id);
    else workspace?.openBriefing(id);
  };
  const listHref = current ? insightListHref(current) : null;

  return (
    <section
      aria-label="Lois noticed"
      className="flex h-full flex-col rounded-3xl border border-[var(--light-border)] bg-white p-6 dark:border-[var(--dark-border)] dark:bg-[var(--dark-surface)]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(index + 1, 1);
        if (e.key === 'ArrowLeft') go(index - 1, -1);
      }}
    >
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <LoisOrb size="xs" />
          <h2 className="font-semibold">Lois noticed</h2>
          <AnimatePresence>
            {unread > 0 && (
              <motion.span
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0 }}
                className="rounded-full bg-[var(--agora-blue)] px-2 py-0.5 font-medium text-white tabular-nums"
                style={{ fontSize: 'var(--text-tiny)' }}
              >
                {unread} new
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        {count > 1 && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="text-[var(--light-text-muted)] transition-colors hover:text-[var(--agora-blue)]"
            style={{ fontSize: 'var(--text-small)' }}
          >
            See all {count}
          </button>
        )}
      </header>

      {count > 1 && (
        <div className="mt-4 flex gap-1.5" role="tablist" aria-label="Briefings">
          {insights.map((ins, i) => (
            <button
              key={ins.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Briefing ${i + 1}: ${ins.title}`}
              onClick={() => go(i, i >= index ? 1 : -1)}
              className="group relative h-1 flex-1 overflow-hidden rounded-full bg-black/[0.07] py-0 dark:bg-white/10"
            >
              {i < index && <span className="absolute inset-0 rounded-full bg-[var(--agora-blue)]/40" />}
              {i === index && (
                <motion.span
                  key={`${ins.id}-${paused}`}
                  className="absolute inset-y-0 left-0 rounded-full bg-[var(--agora-blue)]"
                  initial={{ width: paused || reduce ? '100%' : '0%' }}
                  animate={{ width: '100%' }}
                  transition={{ duration: paused || reduce ? 0 : REEL_MS / 1000, ease: 'linear' }}
                />
              )}
            </button>
          ))}
        </div>
      )}

      <div className="relative mt-5 flex-1">
        {isLoading ? (
          <div className="space-y-3" aria-busy="true">
            <div className="h-3 w-24 animate-pulse rounded-full bg-black/[0.06]" />
            <div className="h-5 w-3/4 animate-pulse rounded-full bg-black/[0.06]" />
            <div className="h-4 w-full animate-pulse rounded-full bg-black/[0.06]" />
            <div className="h-4 w-2/3 animate-pulse rounded-full bg-black/[0.06]" />
          </div>
        ) : !current ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 py-8 text-center">
            <motion.div animate={reduce ? undefined : { y: [0, -4, 0] }} transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}>
              <LoisOrb size="sm" />
            </motion.div>
            <p className="max-w-xs text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
              All quiet. Lois keeps watch over grades, attendance, fees and admissions, and flags anything worth your time here.
            </p>
          </div>
        ) : (
          <AnimatePresence mode="wait" custom={dir} initial={false}>
            <motion.article
              key={current.id}
              custom={dir}
              initial={reduce ? false : { opacity: 0, x: dir * 24, filter: 'blur(4px)' }}
              animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
              exit={reduce ? undefined : { opacity: 0, x: dir * -16, filter: 'blur(2px)' }}
              transition={{ duration: 0.35, ease: EASE }}
              className="flex h-full flex-col"
            >
              <div className="flex items-center gap-2 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                {current.unread && <span className="h-1.5 w-1.5 rounded-full bg-[var(--agora-blue)]" aria-label="New" />}
                <span className="uppercase tracking-wide">{LOIS_INSIGHT_TYPE_LABEL[current.type] ?? 'Briefing'}</span>
                {count > 1 && <span className="tabular-nums">· {index + 1} of {count}</span>}
              </div>
              <h3 className="mt-2 text-xl font-semibold leading-snug tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
                {current.title}
              </h3>
              {current.summary && (
                <p className="mt-2 line-clamp-3 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-body)' }}>
                  {current.summary}
                </p>
              )}
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
                <button
                  type="button"
                  onClick={() => openBriefing(current.id)}
                  className="group inline-flex items-center gap-1.5 rounded-full bg-[var(--agora-blue)] px-4 py-2 font-medium text-white transition-colors hover:bg-[color-mix(in_srgb,var(--agora-blue)_88%,black)]"
                  style={{ fontSize: 'var(--text-small)' }}
                >
                  {current.type === STUDENT_SAFETY_INSIGHT ? 'Read report' : current.unread ? 'Read briefing' : 'Open in Lois'}
                  <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </button>
                {listHref && (
                  <Link
                    href={listHref}
                    className="rounded-full px-3 py-2 text-[var(--light-text-secondary)] transition-colors hover:bg-[var(--light-hover)]"
                    style={{ fontSize: 'var(--text-small)' }}
                  >
                    {insightListLabel(current.type)}
                  </Link>
                )}
                {count > 1 && (
                  <span className="ml-auto flex items-center gap-1">
                    <IconButton label="Previous briefing" onClick={() => go(index - 1, -1)}>
                      <ChevronLeft className="h-4 w-4" />
                    </IconButton>
                    <IconButton label="Next briefing" onClick={() => go(index + 1, 1)}>
                      <ChevronRight className="h-4 w-4" />
                    </IconButton>
                  </span>
                )}
              </div>
            </motion.article>
          </AnimatePresence>
        )}
      </div>

      <Modal isOpen={expanded} onClose={() => setExpanded(false)} title="Lois noticed" size="lg">
        <ul className="divide-y divide-[var(--light-border)] dark:divide-[var(--dark-border)]">
          {insights.map((insight) => (
            <li key={insight.id} className="py-4 first:pt-0 last:pb-0">
              <BriefItem insight={insight} onOpenBriefing={openBriefing} />
            </li>
          ))}
        </ul>
      </Modal>
      {safety.element}
    </section>
  );
}

function LoisInboxInline({ schoolId }: { schoolId: string }) {
  const panel = false;
  const workspace = useLoisWorkspaceOptional();
  const { data, isLoading, isError } = useGetLoisInsightsQuery(
    { schoolId, limit: 20 },
    { skip: !schoolId },
  );
  const insights = data?.data ?? [];
  const [expanded, setExpanded] = useState(false);
  const [paused, setPaused] = useState(false);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const visible = insights;
  const multiple = visible.length > 1;

  const updateScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) {
      setCanPrev(false);
      setCanNext(false);
      return;
    }
    const max = el.scrollWidth - el.clientWidth;
    setCanPrev(el.scrollLeft > 8);
    setCanNext(max - el.scrollLeft > 8);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    const frame = requestAnimationFrame(updateScrollState);
    if (!el) return () => cancelAnimationFrame(frame);
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [visible.length, updateScrollState]);

  const scrollByCard = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    if (direction > 0 && max - el.scrollLeft <= 8) {
      el.scrollTo({ left: 0, behavior: 'smooth' });
      return;
    }
    if (direction < 0 && el.scrollLeft <= 8) {
      el.scrollTo({ left: max, behavior: 'smooth' });
      return;
    }
    el.scrollBy({ left: direction * el.clientWidth, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!multiple || expanded || paused) return;
    const id = window.setInterval(() => scrollByCard(1), 6500);
    return () => window.clearInterval(id);
  }, [multiple, expanded, paused, visible.length]);

  const openBriefing = (id: string) => {
    setExpanded(false);
    workspace?.openBriefing(id);
  };

  if (!panel && (isLoading || isError)) return null;
  if (!panel && visible.length === 0) return null;

  return (
    <section
      className={cn(panel ? 'h-full rounded-3xl bg-[var(--light-card)] dark:bg-[var(--dark-surface)] p-6' : 'mb-6 rounded-lg border border-[var(--light-border)] dark:border-[var(--dark-border)] bg-[var(--light-card)] dark:bg-[var(--dark-surface)] p-5')}
      aria-label="Lois noticed"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setPaused(false);
        }
      }}
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <LoisOrb size="xs" />
          <h2 className="font-semibold text-light-text-primary dark:text-dark-text-primary">
            Lois noticed
          </h2>
        </div>
        <div className="flex items-center gap-0.5">
          <span className="mr-2 text-light-text-muted dark:text-dark-text-muted" style={{ fontSize: 'var(--text-small)' }}>
            For your access
          </span>
          {multiple ? (
            <>
              <IconButton label="Previous briefing" onClick={() => scrollByCard(-1)} disabled={!canPrev}>
                <ChevronLeft className="h-4 w-4" />
              </IconButton>
              <IconButton label="Next briefing" onClick={() => scrollByCard(1)} disabled={!canNext}>
                <ChevronRight className="h-4 w-4" />
              </IconButton>
              <IconButton label="View all briefings" onClick={() => setExpanded(true)}>
                <Maximize2 className="h-3.5 w-3.5" />
              </IconButton>
            </>
          ) : null}
        </div>
      </div>
      {panel && visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-light-text-muted dark:text-dark-text-muted">
          <LoisOrb size="xs" />
          <p className="text-sm">{isLoading ? 'Lois is looking through your school...' : 'Nothing new right now. Lois will flag anything worth your attention.'}</p>
        </div>
      ) : (
        <div
          ref={scrollerRef}
          onScroll={updateScrollState}
          className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {visible.map((insight) => (
            <div
              key={insight.id}
              data-brief-card
              className={cn(
                'w-full min-w-full snap-start shrink-0',
                panel ? 'rounded-2xl bg-black/[0.03] dark:bg-white/5 px-4 py-3.5' : 'rounded-md border border-[var(--light-border)] dark:border-[var(--dark-border)] px-3 py-3',
                insight.unread && 'bg-[var(--agora-blue)]/[0.04]',
              )}
            >
              <BriefItem insight={insight} onOpenBriefing={openBriefing} />
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={expanded} onClose={() => setExpanded(false)} title="Lois noticed" size="lg">
        <ul className="divide-y divide-[var(--light-border)] dark:divide-[var(--dark-border)]">
          {visible.map((insight) => (
            <li key={insight.id} className="py-4 first:pt-0 last:pb-0">
              <BriefItem insight={insight} onOpenBriefing={openBriefing} />
            </li>
          ))}
        </ul>
      </Modal>
    </section>
  );
}

export function LoisInsightBadge({ schoolId, className }: { schoolId?: string; className?: string }) {
  const count = useUnreadLoisInsightCount(schoolId);
  if (!count) return null;
  return (
    <span
      className={cn(
        'min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-semibold flex items-center justify-center',
        className,
      )}
    >
      {count > 9 ? '9+' : count}
    </span>
  );
}

