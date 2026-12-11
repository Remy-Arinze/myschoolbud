'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { animate, motion, useAnimationControls, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { cn } from '@/lib/utils';

gsap.registerPlugin(ScrollTrigger);

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const FROM = {
  up: { y: 48 },
  left: { x: -56 },
  right: { x: 56 },
} as const;

/** Scroll-triggered entrance. `from` picks the direction the block travels in from. */
export function Reveal({
  children,
  className,
  delay = 0,
  from = 'up',
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  from?: keyof typeof FROM;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0, scale: 0.97, filter: 'blur(6px)', ...FROM[from] },
        {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          filter: 'blur(0px)',
          duration: 0.9,
          delay,
          ease: 'power3.out',
          clearProps: 'transform,filter,opacity',
          scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        },
      );
    }, el);
    return () => ctx.revert();
  }, [delay, from]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/** Staggers every `[data-reveal-item]` descendant in as the group scrolls into view. */
export function RevealStagger({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el.querySelectorAll('[data-reveal-item]'),
        { opacity: 0, y: 36, scale: 0.92 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.8,
          ease: 'back.out(1.4)',
          stagger: 0.1,
          clearProps: 'transform,opacity',
          scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        },
      );
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

const TONE =
  'bg-white text-[var(--light-text-primary)] dark:bg-white/5 dark:text-white';

/** Pastel tile palettes: azure tint plus a warm peach that complements it. */
const TILE_TONES = {
  sky: {
    card: 'bg-[#dcecff] text-[#02173D] dark:bg-white/5 dark:text-white',
    chip: 'bg-white/70 text-[#1e6bd1] dark:bg-[var(--agora-blue)]/10 dark:text-[var(--agora-blue)]',
  },
  peach: {
    card: 'bg-[#ffe3d6] text-[#02173D] dark:bg-white/5 dark:text-white',
    chip: 'bg-white/70 text-[#c2410c] dark:bg-[var(--agora-blue)]/10 dark:text-[var(--agora-blue)]',
  },
} as const;

/** Animates a formatted number; tweens again whenever the value changes. */
function CountUp({ value }: { value: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const lastNumeric = useRef<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const target = Number(value.replace(/,/g, ''));
    if (!Number.isFinite(target) || prefersReducedMotion()) {
      el.textContent = value;
      if (Number.isFinite(target)) lastNumeric.current = target;
      return;
    }

    const start = lastNumeric.current ?? 0;
    lastNumeric.current = target;
    el.textContent = Math.round(start).toLocaleString();
    if (start === target) {
      el.textContent = value;
      return;
    }

    const counter = { n: start };
    const ctx = gsap.context(() => {
      gsap.to(counter, {
        n: target,
        duration: start === 0 ? 1.2 : 0.7,
        ease: 'power2.out',
        overwrite: true,
        onUpdate: () => {
          el.textContent = Math.round(counter.n).toLocaleString();
        },
        onComplete: () => {
          el.textContent = value;
        },
      });
    }, el);
    return () => ctx.revert();
  }, [value]);

  return (
    <p
      ref={ref}
      className="text-2xl font-semibold tracking-tight tabular-nums"
      style={{ fontFamily: 'var(--font-geist-sans), system-ui, sans-serif' }}
    >
      {value}
    </p>
  );
}

export function OverviewStatTile({
  title,
  value,
  change,
  changeType = 'neutral',
  icon,
  tone,
}: {
  title: string;
  value: string;
  change?: string;
  changeType?: 'positive' | 'negative' | 'neutral';
  icon: React.ReactNode;
  tone?: keyof typeof TILE_TONES;
}) {
  const palette = tone ? TILE_TONES[tone] : null;
  return (
    <div
      data-reveal-item
      className={cn(
        'flex flex-col justify-between rounded-3xl p-4 min-h-[120px] transition-transform duration-300 hover:-translate-y-1',
        palette ? palette.card : TONE,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-[var(--light-text-secondary)] leading-snug">{title}</p>
        <span className={cn(
          'flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full',
          palette ? palette.chip : 'bg-[var(--agora-blue)]/10 text-[var(--agora-blue)]',
        )}>
          {icon}
        </span>
      </div>
      <div className="flex items-end justify-between gap-2">
        <CountUp value={value} />
        {change && (
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-[11px] font-semibold',
              palette ? palette.chip : 'bg-[var(--agora-blue)]/10 text-[var(--agora-blue)]',
              changeType === 'negative' && 'text-red-600 dark:text-red-300',
            )}
          >
            {change}
          </span>
        )}
      </div>
    </div>
  );
}

export function ProgressRing({
  percent,
  size = 120,
  stroke = 12,
  label,
  onDark = false,
}: {
  onDark?: boolean;
  percent: number;
  size?: number;
  stroke?: number;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const arcRef = useRef<SVGCircleElement>(null);
  const numRef = useRef<HTMLSpanElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const centerRef = useRef<HTMLDivElement>(null);
  const tickRef = useRef<SVGPathElement>(null);
  const lastPercent = useRef<number | null>(null);

  useEffect(() => {
    const arc = arcRef.current;
    const num = numRef.current;
    if (!arc || !num) return;
    const start = lastPercent.current ?? 0;
    lastPercent.current = clamped;
    const tick = tickRef.current;
    const done = clamped >= 100;
    if (prefersReducedMotion()) {
      arc.style.strokeDashoffset = String(circumference * (1 - clamped / 100));
      num.textContent = `${Math.round(clamped)}%`;
      if (tick) tick.style.strokeDashoffset = done ? '0' : '1';
      if (centerRef.current) centerRef.current.style.opacity = done ? '0' : '1';
      return;
    }
    const counter = { n: start };
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ overwrite: true });
      tl.fromTo(
        arc,
        { strokeDashoffset: circumference * (1 - start / 100) },
        {
          strokeDashoffset: circumference * (1 - clamped / 100),
          duration: start === 0 ? 1.2 : 0.7,
          ease: 'power3.out',
        },
        0,
      ).fromTo(
        counter,
        { n: start },
        {
          n: clamped,
          duration: start === 0 ? 1.2 : 0.7,
          ease: 'power3.out',
          onUpdate: () => {
            num.textContent = `${Math.round(counter.n)}%`;
          },
          onComplete: () => {
            num.textContent = `${Math.round(clamped)}%`;
          },
        },
        0,
      );
      // Progress went up since last time: a small pop so the change is felt, not just read.
      if (start > 0 && clamped > start && wrapRef.current) {
        tl.fromTo(wrapRef.current, { scale: 1 }, { scale: 1.06, duration: 0.18, ease: 'power2.out', yoyo: true, repeat: 1 }, 0.35);
      }
      // Everything done: the number gives way to a tick that draws itself.
      if (tick && centerRef.current) {
        if (done) {
          tl.to(centerRef.current, { opacity: 0, scale: 0.8, duration: 0.25, ease: 'power2.in' }, '>-0.1')
            .fromTo(tick, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.5, ease: 'power3.out' }, '>-0.05');
        } else {
          gsap.set(tick, { strokeDashoffset: 1 });
          gsap.set(centerRef.current, { opacity: 1, scale: 1 });
        }
      }
    });
    return () => ctx.revert();
  }, [clamped, circumference]);

  return (
    <div ref={wrapRef} className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className={onDark ? "stroke-white/25" : "stroke-black/10"}
        />
        <circle
          ref={arcRef}
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          className={onDark ? "stroke-white" : "stroke-[var(--agora-blue)]"}
          strokeDasharray={circumference}
          strokeDashoffset={circumference}
        />
      </svg>
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute inset-0 m-auto" style={{ width: size * 0.34, height: size * 0.34 }} aria-hidden>
        <path
          ref={tickRef}
          d="M5 12.5l4.5 4.5L19 7.5"
          fill="none"
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1}
          className={onDark ? 'stroke-white' : 'stroke-[var(--agora-blue)]'}
        />
      </svg>
      <div ref={centerRef} className="absolute inset-0 flex flex-col items-center justify-center">
        <span ref={numRef} className="text-2xl font-semibold tabular-nums">
          0%
        </span>
        {label && <span className="text-[11px] opacity-70">{label}</span>}
      </div>
    </div>
  );
}

/**
 * A ring split into one segment per item (setup steps, or the term's weeks).
 * Done segments draw in one after another; the current one breathes; the number
 * counts up; a segment that turns done later draws in and the ring pops.
 */
export function SegmentedRing({
  segments,
  size = 120,
  stroke = 10,
  label,
  onDark = false,
}: {
  segments: { done: boolean; current?: boolean; title?: string }[];
  size?: number;
  stroke?: number;
  label?: string;
  onDark?: boolean;
}) {
  const reduce = useReducedMotion();
  const n = Math.max(1, segments.length);
  const doneCount = segments.filter((s) => s.done).length;
  const percent = Math.round((doneCount / n) * 100);
  const r = (size - stroke) / 2;
  const c = size / 2;
  // Gap between segments shrinks as their number grows, so 14 weeks still read as a ring.
  // Round caps reach stroke/2 past each end, so the visible gap needs that added back.
  const capDeg = (stroke / r) * (180 / Math.PI);
  const gapDeg = Math.min(capDeg + 6, (360 / n) * 0.55);
  const seg = 360 / n;

  const count = useMotionValue(0);
  const shown = useTransform(count, (v) => `${Math.round(v)}%`);
  const controls = useAnimationControls();
  const lastDone = useRef<number | null>(null);

  useEffect(() => {
    const first = lastDone.current === null;
    const grew = !first && doneCount > (lastDone.current ?? 0);
    lastDone.current = doneCount;
    if (reduce) {
      count.set(percent);
      return;
    }
    const a = animate(count, percent, { duration: first ? 0.25 + doneCount * 0.09 + 0.4 : 0.6, ease: [0.22, 1, 0.36, 1] });
    if (grew) controls.start({ scale: [1, 1.07, 1], transition: { duration: 0.45, ease: 'easeOut' } });
    return () => a.stop();
  }, [percent, doneCount, reduce, count, controls]);

  const track = onDark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.08)';
  const fill = onDark ? '#fff' : 'var(--agora-blue)';
  const complete = doneCount === n && n > 0;
  // Order in which done segments draw: by position, so the ring fills clockwise.
  let drawOrder = 0;

  return (
    <motion.div animate={controls} whileHover={reduce ? undefined : { rotate: 4 }} transition={{ type: 'spring', stiffness: 200, damping: 14 }} className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        {segments.map((s, i) => {
          const start = i * seg + gapDeg / 2;
          const end = (i + 1) * seg - gapDeg / 2;
          const d = arcPath(c, c, r, start, end);
          const order = s.done ? drawOrder++ : 0;
          return (
            <g key={i}>
              <path d={d} fill="none" stroke={track} strokeWidth={stroke} strokeLinecap="round" />
              {s.current && !s.done && (
                <motion.path
                  d={d}
                  fill="none"
                  stroke={fill}
                  strokeWidth={stroke}
                  strokeLinecap="round"
                  initial={{ opacity: 0 }}
                  animate={reduce ? { opacity: 0.45 } : { opacity: [0.15, 0.6, 0.15] }}
                  transition={reduce ? undefined : { duration: 2, repeat: Infinity, ease: 'easeInOut', delay: 0.4 + doneCount * 0.09 }}
                />
              )}
              <motion.path
                d={d}
                fill="none"
                stroke={fill}
                strokeWidth={stroke}
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: s.done ? 1 : 0, opacity: s.done ? 1 : 0 }}
                transition={reduce ? { duration: 0 } : { delay: s.done ? 0.2 + order * 0.09 : 0, duration: 0.45, ease: [0.65, 0, 0.35, 1] }}
              >
                {s.title && <title>{`${s.title}${s.done ? ' (done)' : ''}`}</title>}
              </motion.path>
            </g>
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {complete ? (
          <svg viewBox="0 0 24 24" style={{ width: size * 0.32, height: size * 0.32 }} aria-label="Complete">
            <motion.path
              d="M5 12.5l4.5 4.5L19 7.5"
              fill="none"
              stroke={fill}
              strokeWidth={2.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduce ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ delay: 0.25 + n * 0.09, duration: 0.45, ease: [0.65, 0, 0.35, 1] }}
            />
          </svg>
        ) : (
          <>
            <motion.span className="text-2xl font-semibold tabular-nums">{shown}</motion.span>
            {label && <span className="text-[11px] opacity-70">{label}</span>}
          </>
        )}
      </div>
    </motion.div>
  );
}

function arcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number) {
  const p = (deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  const [sx, sy] = p(startDeg);
  const [ex, ey] = p(endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${sx} ${sy} A ${r} ${r} 0 ${large} 1 ${ex} ${ey}`;
}
