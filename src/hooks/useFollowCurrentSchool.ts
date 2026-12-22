'use client';

import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import type { RootState } from '@/lib/store/store';
import { setCredentials } from '@/lib/store/slices/authSlice';
import { useGetMyStudentEnrollmentsQuery, useSwitchStudentSchoolMutation } from '@/lib/store/api/schoolAdminApi';
import { maybeRedirectToSchoolPortal } from '@/lib/portal/finishLogin';

type Enrollment = {
  isActive?: boolean;
  school?: { id: string; name?: string; isActive?: boolean; lifecycleStatus?: string } | null;
};

/**
 * A student studies at one school at a time. When a transfer moved them while they were signed
 * in, their session still names the school they left: move it to the school they're enrolled at
 * now, once, and start that school's dashboard fresh. Records from schools they left stay on
 * their own pages (results, transcript), which read from the student's account, not a school.
 */
export function useFollowCurrentSchool() {
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);
  const isStudent = user?.role === 'STUDENT';
  const { data } = useGetMyStudentEnrollmentsQuery(undefined, { skip: !isStudent });
  const [switchSchool] = useSwitchStudentSchoolMutation();
  const tried = useRef(false);

  useEffect(() => {
    if (!isStudent || tried.current || !data?.data) return;
    const enrollments = data.data as Enrollment[];
    // Newest first from the server; a closed school is handled by its own page
    const current = enrollments.find(
      (e) => e.isActive && e.school?.id && e.school.isActive !== false && e.school.lifecycleStatus !== 'DEACTIVATED',
    );
    const target = current?.school;
    if (!target || target.id === user?.schoolId) return;

    // Once per tab and school: a refusal must never turn into a loop of reloads
    const key = `sb.followSchool:${target.id}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    tried.current = true;

    switchSchool({ schoolId: target.id })
      .unwrap()
      .then((result) => {
        const payload = result.data;
        if (!payload?.accessToken || !payload?.user) return;
        if (maybeRedirectToSchoolPortal(payload)) return;
        dispatch(
          setCredentials({
            accessToken: payload.accessToken,
            refreshToken: payload.refreshToken,
            user: payload.user,
            tenantId: payload.user.tenantId,
          }),
        );
        if (payload.user.schoolId) localStorage.setItem('currentSchoolId', payload.user.schoolId);
        toast.success(`You're now at ${target.name ?? 'your new school'}`);
        window.location.href = '/dashboard/student';
      })
      .catch(() => {
        // Stay put: the student keeps their own records, and the next sign-in opens the right school
      });
  }, [isStudent, data, user?.schoolId, switchSchool, dispatch]);
}
