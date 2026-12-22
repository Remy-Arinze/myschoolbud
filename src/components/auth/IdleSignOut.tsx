'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import type { RootState } from '@/lib/store/store';
import { logout } from '@/lib/store/slices/authSlice';
import { apiSlice } from '@/lib/store/api/apiSlice';
import { useRuntimePolicies } from '@/hooks/useRuntimePolicies';
import { LAST_ACTIVITY_KEY, lastActivity, markActivity, noteIdleSignOut } from '@/lib/auth/idle';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

const WARN_MS = 60_000;
const TICK_MS = 5_000;
/** Activity is written at most this often, so moving the mouse doesn't hammer storage. */
const WRITE_EVERY_MS = 10_000;
const EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;

/**
 * Signs staff out after the school's "sign out after inactivity" time (Security settings).
 * Activity in any tab counts for all of them; a minute before, a warning lets them stay.
 * Coming back to a browser left idle past the limit signs them out straight away.
 * Students aren't affected (their own phones, and their sessions hold no school records).
 */
export function IdleSignOut() {
  const role = useSelector((s: RootState) => s.auth.user?.role);
  const signedIn = useSelector((s: RootState) => !!s.auth.token);
  const { policies, isLoading } = useRuntimePolicies();
  const minutes = policies.sessionTimeoutMinutes ?? 480;
  const applies = signedIn && !isLoading && (role === 'SCHOOL_ADMIN' || role === 'TEACHER') && minutes > 0;
  const limitMs = minutes * 60_000;

  const router = useRouter();
  const dispatch = useDispatch();
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const lastWrite = useRef(0);
  const signingOut = useRef(false);

  const signOut = useCallback(async () => {
    if (signingOut.current) return;
    signingOut.current = true;
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';
      await fetch(`${baseUrl}/auth/logout`, { method: 'POST', credentials: 'include' });
    } catch {
      // signing out locally is what matters
    }
    noteIdleSignOut();
    dispatch(logout());
    dispatch(apiSlice.util.resetApiState());
    // The route guard usually gets there first, with a link back to this page; this covers the rest
    router.replace('/auth/login?reason=idle');
  }, [dispatch, router]);

  const stay = useCallback(() => {
    lastWrite.current = Date.now();
    markActivity(lastWrite.current);
    setSecondsLeft(null);
  }, []);

  useEffect(() => {
    if (!applies) return;
    signingOut.current = false;

    const check = () => {
      const last = lastActivity();
      if (last == null) {
        // First visit since this sign-in was recorded by an older version: start the clock now
        markActivity();
        return;
      }
      const idle = Date.now() - last;
      if (idle >= limitMs) {
        void signOut();
      } else if (idle >= limitMs - WARN_MS) {
        setSecondsLeft(Math.ceil((limitMs - idle) / 1000));
      } else {
        setSecondsLeft(null);
      }
    };

    const onActivity = () => {
      const now = Date.now();
      if (now - lastWrite.current < WRITE_EVERY_MS) return;
      // Any activity counts, including while the warning is up (the next check closes it)
      lastWrite.current = now;
      markActivity(now);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    // Another tab recorded activity (or signed out): re-check here
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === LAST_ACTIVITY_KEY) check();
    };

    check();
    const timer = window.setInterval(check, TICK_MS);
    EVENTS.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('storage', onStorage);
    return () => {
      window.clearInterval(timer);
      EVENTS.forEach((ev) => window.removeEventListener(ev, onActivity));
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('storage', onStorage);
    };
  }, [applies, limitMs, signOut]);

  // Count down smoothly while the warning is showing
  useEffect(() => {
    if (secondsLeft == null) return;
    const t = window.setTimeout(() => setSecondsLeft((s) => (s != null && s > 1 ? s - 1 : s)), 1000);
    return () => window.clearTimeout(t);
  }, [secondsLeft]);

  if (!applies) return null;
  return (
    <Modal
      isOpen={secondsLeft != null}
      onClose={stay}
      title="Still there?"
      size="sm"
      closeOnBackdrop={false}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => void signOut()}>
            Sign out now
          </Button>
          <Button onClick={stay}>Stay signed in</Button>
        </div>
      }
    >
      <p style={{ fontSize: 'var(--text-body)' }}>
        For safety, your school signs people out after {formatMinutes(minutes)} without activity. You&apos;ll be signed out in{' '}
        <b>{secondsLeft ?? 0}s</b>.
      </p>
    </Modal>
  );
}

export function formatMinutes(m: number): string {
  if (m % 1440 === 0) return m === 1440 ? '24 hours' : `${m / 1440} days`;
  if (m % 60 === 0) return m === 60 ? '1 hour' : `${m / 60} hours`;
  return `${m} minutes`;
}
