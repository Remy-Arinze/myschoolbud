'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

/**
 * A filled circle whose tick draws itself, with one thin ring that ripples out.
 * The "it worked" moment for setup flows. Flat colour, no glow.
 */
export function DrawCheck({
  size = 48,
  delay = 0,
  className,
  ripple = true,
}: {
  size?: number;
  delay?: number;
  className?: string;
  ripple?: boolean;
}) {
  const reduce = useReducedMotion();
  return (
    <span className={cn('relative inline-grid place-items-center', className)} style={{ width: size, height: size }}>
      {ripple && !reduce && (
        <motion.span
          aria-hidden
          className="absolute inset-0 rounded-full border-2 border-emerald-500"
          initial={{ scale: 1, opacity: 0.6 }}
          animate={{ scale: 1.7, opacity: 0 }}
          transition={{ delay: delay + 0.35, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />
      )}
      <motion.span
        className="absolute inset-0 rounded-full bg-emerald-500"
        initial={reduce ? false : { scale: 0.3, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay, type: 'spring', stiffness: 380, damping: 20 }}
      />
      <svg viewBox="0 0 24 24" className="relative" style={{ width: size * 0.5, height: size * 0.5 }} aria-hidden>
        <motion.path
          d="M5 12.5l4.5 4.5L19 7.5"
          fill="none"
          stroke="white"
          strokeWidth={2.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ delay: delay + 0.15, duration: 0.4, ease: [0.65, 0, 0.35, 1] }}
        />
      </svg>
    </span>
  );
}
