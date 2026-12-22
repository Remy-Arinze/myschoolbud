'use client';

import { Suspense, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { FadeInUp } from '@/components/ui/FadeInUp';
import { TabPanel } from '@/components/ui/SectionTabs';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType, useCurrentAdminPermissions } from '@/hooks/usePermissions';
import { useSelector } from 'react-redux';
import { RootState } from '@/lib/store/store';
import {
  SchoolSettingsTabs,
  useSchoolSettingsTab,
} from '@/components/settings/SchoolSettingsTabs';
import { SchoolSettingsTabContent } from '@/components/settings/tabs/SchoolSettingsTab';
import { CalendarSettingsTab } from '@/components/settings/tabs/CalendarSettingsTab';
import { GradingSettingsTab } from '@/components/settings/tabs/GradingSettingsTab';
import { PermissionsSettingsTab } from '@/components/settings/tabs/PermissionsSettingsTab';
import { AdmissionsSettingsTab } from '@/components/settings/tabs/AdmissionsSettingsTab';
import { TimetableSettingsTab } from '@/components/settings/tabs/TimetableSettingsTab';
import { AttendanceSettingsTab } from '@/components/settings/tabs/AttendanceSettingsTab';
import { CommunicationsSettingsTab } from '@/components/settings/tabs/CommunicationsSettingsTab';
import { CurriculumAISettingsTab } from '@/components/settings/tabs/CurriculumAISettingsTab';
import { SecuritySettingsTab } from '@/components/settings/tabs/SecuritySettingsTab';
import { DataSettingsTab } from '@/components/settings/tabs/DataSettingsTab';

function SettingsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const activeTab = useSchoolSettingsTab('school');
  const { isPrincipal, isLoading: permsLoading } = useCurrentAdminPermissions();
  // Fees moved to Bursary settings: old Finance links, and anyone who isn't the principal, go there
  const goToBursary = !token && !permsLoading && (!isPrincipal || searchParams.get('tab') === 'finance');
  useEffect(() => {
    if (goToBursary) router.replace('/dashboard/school/bursary/settings');
  }, [goToBursary, router]);

  const user = useSelector((state: RootState) => state.auth.user);
  const schoolId = user?.schoolId;
  const showSchoolTabs = isPrincipal || !!token;

  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PermissionGate resource={PermissionResource.SETTINGS} type={PermissionType.READ}>
        <div className="w-full max-w-6xl mx-auto p-6">
          <FadeInUp from={{ opacity: 0, y: -20 }} to={{ opacity: 1, y: 0 }} duration={0.5} className="mb-6">
            <h1
              className="font-bold text-light-text-primary dark:text-dark-text-primary mb-1"
              style={{ fontSize: 'var(--text-page-title)' }}
            >
              Settings
            </h1>
            <p
              className="text-light-text-secondary dark:text-dark-text-secondary"
              style={{ fontSize: 'var(--text-page-subtitle)' }}
            >
              Your school&apos;s profile, calendar, people, grading, timetable, AI and security.
            </p>
          </FadeInUp>

          <SchoolSettingsTabs activeTab={activeTab} />

          <TabPanel tabKey={activeTab}>
          {showSchoolTabs && (activeTab === 'school' || token) && (
            <SchoolSettingsTabContent token={token} router={router} />
          )}
          {showSchoolTabs && activeTab === 'calendar' && !token && <CalendarSettingsTab />}
          {showSchoolTabs && activeTab === 'grading' && !token && <GradingSettingsTab />}
          {showSchoolTabs && activeTab === 'permissions' && !token && <PermissionsSettingsTab />}
          {showSchoolTabs && activeTab === 'admissions' && !token && <AdmissionsSettingsTab />}
          {showSchoolTabs && activeTab === 'timetable' && !token && <TimetableSettingsTab />}
          {showSchoolTabs && activeTab === 'attendance' && !token && <AttendanceSettingsTab />}
          {showSchoolTabs && activeTab === 'communications' && !token && <CommunicationsSettingsTab />}
          {showSchoolTabs && activeTab === 'lois' && schoolId && !token && <CurriculumAISettingsTab schoolId={schoolId} />}
          {showSchoolTabs && activeTab === 'data' && schoolId && !token && <DataSettingsTab schoolId={schoolId} />}
          {showSchoolTabs && activeTab === 'security' && !token && <SecuritySettingsTab />}
          </TabPanel>
        </div>
      </PermissionGate>
    </ProtectedRoute>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-24">
          <LoadingSpinner size="lg" />
        </div>
      }
    >
      <SettingsPageContent />
    </Suspense>
  );
}
