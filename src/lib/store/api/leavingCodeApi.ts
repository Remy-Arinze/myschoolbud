import { apiSlice } from './apiSlice';

interface R<T> {
  success: boolean;
  data: T;
  message?: string;
}

/** A school the student graduated from or left, and the code that takes their records to the next one. */
export interface LeavingSchool {
  schoolId: string;
  schoolName: string;
  lastClass: string | null;
  studentNumber: string | null;
  reason: 'GRADUATED' | 'LEFT';
  leftOn: string;
  code: { tac: string; expiresAt: string | null } | null;
}

export interface IssuedLeavingCode {
  transferId: string;
  tac: string;
  studentId: string;
  studentName: string;
  expiresAt: string | null;
  guardians?: Array<{ name: string; relationship: string | null; phone: string | null; email: string | null }>;
}

export const leavingCodeApi = apiSlice.injectEndpoints({
  endpoints: (b) => ({
    getMyLeavingCodes: b.query<R<LeavingSchool[]>, void>({
      query: () => '/students/me/leaving-code',
      providesTags: ['Student'],
    }),
    issueMyLeavingCode: b.mutation<R<IssuedLeavingCode>, { schoolId: string; fresh?: boolean }>({
      query: (body) => ({ url: '/students/me/leaving-code', method: 'POST', body }),
      invalidatesTags: ['Student'],
    }),
  }),
});

export const { useGetMyLeavingCodesQuery, useIssueMyLeavingCodeMutation } = leavingCodeApi;
