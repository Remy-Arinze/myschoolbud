import { apiSlice } from './apiSlice';

interface R<T> {
  success: boolean;
  data: T;
  message?: string;
}

const base = (schoolId: string, id: string) => `/schools/${schoolId}/students/admissions/applications/${id}`;
const refresh = (_r: unknown, _e: unknown, a: { schoolId: string }) => [{ type: 'School' as const, id: a.schoolId }, 'Student' as const];

export interface OfferDraft {
  classArmId: string | null;
  className: string;
  expiresAt: string;
  letter: string;
  validDays: number;
}

export interface ApplicationFeeAvailability {
  available: boolean;
  /** PLAN: not on Pro; PAYOUT: online payments not live */
  reason: 'PLAN' | 'PAYOUT' | null;
  amount: number | null;
}

export const admissionStagesApi = apiSlice.injectEndpoints({
  endpoints: (b) => ({
    getApplicationFeeAvailability: b.query<R<ApplicationFeeAvailability>, string>({
      query: (schoolId) => `/schools/${schoolId}/students/admissions/application-fee`,
      providesTags: ['SchoolSettings'],
    }),
    inviteToScreening: b.mutation<R<unknown>, { schoolId: string; id: string; type: 'EXAM' | 'INTERVIEW'; at: string; venue?: string; note?: string }>({
      query: ({ schoolId, id, ...body }) => ({ url: `${base(schoolId, id)}/screening`, method: 'POST', body }),
      invalidatesTags: refresh,
    }),
    recordScreening: b.mutation<R<unknown>, { schoolId: string; id: string; result: 'PASSED' | 'FAILED'; score?: string; remarks?: string }>({
      query: ({ schoolId, id, ...body }) => ({ url: `${base(schoolId, id)}/screening-result`, method: 'POST', body }),
      invalidatesTags: refresh,
    }),
    getOfferDraft: b.query<R<OfferDraft>, { schoolId: string; id: string; classArmId?: string; expires?: string }>({
      query: ({ schoolId, id, classArmId, expires }) => ({ url: `${base(schoolId, id)}/offer-draft`, params: { classArmId: classArmId || undefined, expires: expires || undefined } }),
      keepUnusedDataFor: 0,
    }),
    sendOffer: b.mutation<R<unknown>, { schoolId: string; id: string; classArmId: string; expires?: string; letter?: string }>({
      query: ({ schoolId, id, ...body }) => ({ url: `${base(schoolId, id)}/offer`, method: 'POST', body }),
      invalidatesTags: refresh,
    }),
  }),
});

export const { useGetApplicationFeeAvailabilityQuery, useInviteToScreeningMutation, useRecordScreeningMutation, useGetOfferDraftQuery, useSendOfferMutation } = admissionStagesApi;
