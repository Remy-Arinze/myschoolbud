'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useDispatch } from 'react-redux';
import { setCredentials } from '@/lib/store/slices/authSlice';
import { postLoginPath } from '@/lib/auth/postLoginPath';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

type ExchangeResult = {
  accessToken: string;
  refreshToken?: string;
  user: {
    schoolId?: string;
    tenantId?: string;
    [key: string]: unknown;
  };
};

const exchangeByCode = new Map<string, Promise<ExchangeResult>>();

function exchangePortalCode(code: string): Promise<ExchangeResult> {
  const existing = exchangeByCode.get(code);
  if (existing) return existing;

  const request = (async () => {
    const response = await fetch(`${API}/auth/exchange-portal-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ code }),
    });
    const data = await response.json();
    if (!response.ok || !data.success || !data.data?.accessToken) {
      throw new Error(data.message || 'This sign-in link has expired. Please log in again.');
    }
    return data.data as ExchangeResult;
  })();

  exchangeByCode.set(code, request);
  request.catch(() => {
    exchangeByCode.delete(code);
  });
  return request;
}

function CompleteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useDispatch();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const code = searchParams?.get('code');
    if (!code) {
      const timer = window.setTimeout(() => {
        setError('This sign-in link is missing. Please log in again.');
      }, 1500);
      return () => window.clearTimeout(timer);
    }

    let cancelled = false;

    exchangePortalCode(code)
      .then((payload) => {
        if (cancelled) return;
        dispatch(
          setCredentials({
            accessToken: payload.accessToken,
            refreshToken: payload.refreshToken,
            user: payload.user as never,
            tenantId: payload.user.tenantId,
          }),
        );
        if (payload.user.schoolId) {
          localStorage.setItem('currentSchoolId', payload.user.schoolId);
        }
        if (payload.user.tenantId) {
          localStorage.setItem('tenantId', payload.user.tenantId);
        }
        router.replace(postLoginPath(payload.user as Parameters<typeof postLoginPath>[0]));
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Sign-in failed');
      });

    return () => {
      cancelled = true;
    };
  }, [dispatch, router, searchParams]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6">
        <div className="text-center space-y-3">
          <p className="text-[var(--light-text-primary)] dark:text-[var(--dark-text-primary)]">{error}</p>
          <a href="/auth/login" className="text-[#2490FD] hover:underline">
            Back to login
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <LoadingSpinner />
    </div>
  );
}

export default function AuthCompletePage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><LoadingSpinner /></div>}>
      <CompleteContent />
    </Suspense>
  );
}
