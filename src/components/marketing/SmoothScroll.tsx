'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';

/**
 * Smooth scrolling for public pages. Off when the visitor asks for reduced motion,
 * and never on touch (native momentum scrolling already feels right there).
 */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.11,
      smoothWheel: true,
      anchors: { offset: -88 },
      prevent: (node) => !!node.closest('[data-lenis-prevent], [role="dialog"]'),
    });

    return () => lenis.destroy();
  }, []);

  return null;
}
