'use client';

import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { FloatingAiCta } from './FloatingAiCta';
import { useSelector } from 'react-redux';
import { RootState } from '@/lib/store/store';
import { usePathname } from 'next/navigation';
import { useGetSubscriptionSummaryQuery } from '@/lib/store/api/subscriptionsApi';
import { useLoisWorkspaceOptional } from './LoisWorkspace';

const AiChatDrawer = lazy(() =>
  import('./AiChatDrawer').then((mod) => ({ default: mod.AiChatDrawer }))
);

function TeacherReadinessGate({ children }: { children: (ready: boolean) => React.ReactNode }) {
  const { useTeacherDashboard } = require('@/hooks/useTeacherDashboard');
  const { isReady } = useTeacherDashboard();
  return <>{children(isReady)}</>;
}

export const GlobalAiAssistant: React.FC = () => {
  const [isHydrated, setIsHydrated] = useState(false);
  const workspace = useLoisWorkspaceOptional();

  const user = useSelector((state: RootState) => state.auth.user);
  const tenantId = useSelector((state: RootState) => state.auth.tenantId);
  const pathname = usePathname();
  // Auth school id only — route `id` on class/student/staff pages is the entity, not the school.
  const schoolId = tenantId || user?.schoolId;

  // Only the summary is needed here; the full billing hook also loads prices and the plan record.
  const { data: summaryRes, isLoading: isLoadingSub } = useGetSubscriptionSummaryQuery(undefined, { skip: !user });
  const summary = summaryRes?.data ?? null;

  const isSchoolAdmin = user?.role === 'SCHOOL_ADMIN';
  const isAuthorized =
    isSchoolAdmin ||
    user?.role === 'SUPER_ADMIN' ||
    user?.role === 'TEACHER';

  const isFullscreenLois = pathname?.startsWith('/dashboard/teacher/lois');
  const isHiddenPage = isSchoolAdmin
    ? isFullscreenLois
    : pathname?.includes('/assessments/new') ||
      pathname?.includes('/assessments/edit') ||
      (pathname?.includes('/assessments/') && pathname.split('/').length > 4) ||
      isFullscreenLois ||
      pathname?.includes('/timetables') ||
      pathname?.includes('/settings') ||
      pathname?.includes('/calendar');

  const isOpen = workspace ? workspace.isOpen : false;
  const [localOpen, setLocalOpen] = useState(false);
  const [drawerMounted, setDrawerMounted] = useState(false);
  const [chatEpoch, setChatEpoch] = useState(0);
  const panelOpen = workspace ? isOpen : localOpen;
  const hidePanel = useCallback(() => {
    if (workspace) workspace.hide();
    else setLocalOpen(false);
  }, [workspace]);
  const closePanel = useCallback(() => {
    if (workspace) workspace.close();
    else setLocalOpen(false);
    setDrawerMounted(false);
    setChatEpoch((n) => n + 1);
  }, [workspace]);
  const openPanel = useCallback(() => {
    if (workspace) workspace.setOpen(true);
    else setLocalOpen(true);
  }, [workspace]);

  useEffect(() => {
    if (panelOpen) setDrawerMounted(true);
  }, [panelOpen]);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  if (!isHydrated) return null;
  if (!isAuthorized || !user || !schoolId || isHiddenPage) return null;

  const hasAiAccess = !summary ? true : (summary?.tools?.find(t => t.slug === 'agora-ai')?.hasAccess ?? true);
  // Hide only until the first answer. Once we know the plan, a later refetch
  // must not yank Lois off the screen mid-conversation.
  if (isLoadingSub && !summary) return null;
  if (!hasAiAccess) return null;

  const renderAssistant = (dataReady: boolean) => {
    if (!dataReady) return null;
    return (
      <>
        {!panelOpen && !drawerMounted && (
          <FloatingAiCta
            onClick={openPanel}
            onBriefingClick={
              isSchoolAdmin && workspace ? () => workspace.openBriefing() : undefined
            }
            schoolId={isSchoolAdmin ? schoolId : undefined}
          />
        )}
        {drawerMounted && (
          <Suspense fallback={null}>
            <AiChatDrawer
              key={chatEpoch}
              schoolId={schoolId}
              isOpen={panelOpen}
              onHide={hidePanel}
              onExpand={openPanel}
              onClose={closePanel}
              docked={isSchoolAdmin}
              pageContext={workspace?.focus}
            />
          </Suspense>
        )}
      </>
    );
  };

  if (user.role === 'TEACHER') {
    return <TeacherReadinessGate>{renderAssistant}</TeacherReadinessGate>;
  }

  return <>{renderAssistant(true)}</>;
};
