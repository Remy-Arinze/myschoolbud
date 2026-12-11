'use client';

import * as React from 'react';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

/**
 * Page-level view transitions (Next 16 + React's <ViewTransition>).
 *
 * - Wrap each page's content in <PageTransition> (in page.tsx, never a layout — layouts persist so
 *   enter/exit never fire there).
 * - Links tagged with transitionTypes slide directionally: <TransitionLink direction="forward">.
 * - Untyped navigations (sidebar, browser back) get a quiet cross-fade.
 * - Browsers without the View Transitions API, and reduced-motion users, see an instant swap.
 *
 * @types/react 18 does not declare ViewTransition yet, so it is read off the runtime React that the
 * App Router bundles; if it is ever missing we fall back to a Fragment.
 */
type VTProps = {
  children: ReactNode;
  name?: string;
  enter?: string | Record<string, string>;
  exit?: string | Record<string, string>;
  share?: string | Record<string, string>;
  update?: string | Record<string, string>;
  default?: string | Record<string, string>;
};

const RuntimeViewTransition = (React as unknown as { ViewTransition?: React.ComponentType<VTProps> }).ViewTransition;

export function ViewTransition(props: VTProps) {
  if (!RuntimeViewTransition) return <>{props.children}</>;
  return <RuntimeViewTransition {...props} />;
}

const ENTER = {
  'nav-forward': 'nav-forward',
  'nav-back': 'nav-back',
  'nav-tab': 'nav-tab',
  default: 'page-fade',
};
const EXIT = {
  'nav-forward': 'nav-forward',
  'nav-back': 'nav-back',
  'nav-tab': 'nav-tab',
  default: 'page-fade',
};

export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter={ENTER} exit={EXIT} default="none">
      <div className="min-w-0">{children}</div>
    </ViewTransition>
  );
}

/**
 * Keep an element perfectly still across navigations (e.g. a tab bar shared by sibling pages):
 * it is captured on its own, so the page transition around it doesn't move it.
 */
export function StaticElement({ name, children }: { name: string; children: ReactNode }) {
  return (
    <ViewTransition name={name} share="static" default="none">
      {children}
    </ViewTransition>
  );
}

/** Morph an element between two pages (e.g. a structure card → its builder header). */
export function SharedElement({ name, children }: { name: string; children: ReactNode }) {
  return (
    <ViewTransition name={name} share="morph" default="none">
      {children}
    </ViewTransition>
  );
}

type LinkProps = ComponentProps<typeof Link> & {
  direction?: 'forward' | 'back' | 'tab';
};

/**
 * next/link with a transition type attached: forward/back slide (drilling in and out),
 * tab is a quick fade for switching between sibling pages.
 */
export function TransitionLink({ direction = 'forward', ...props }: LinkProps) {
  const extra = { transitionTypes: [`nav-${direction}`] } as Record<string, unknown>;
  return <Link {...props} {...extra} />;
}
