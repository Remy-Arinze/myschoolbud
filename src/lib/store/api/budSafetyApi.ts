import { apiSlice } from './apiSlice';

/** Mark a Bud safety report handled (or open it again). The report itself is a Lois heads-up. */
export const budSafetyApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    setBudSafetyHandled: builder.mutation<
      { success: boolean; data: { handled: boolean; handledByName: string | null; handledAt: string | null } },
      { schoolId: string; flagId: string; handled: boolean }
    >({
      query: ({ schoolId, flagId, handled }) => ({
        url: `/schools/${schoolId}/bud-safety/flags/${flagId}`,
        method: 'PATCH',
        body: { handled },
      }),
      invalidatesTags: ['LoisInsights'],
    }),
  }),
});

export const { useSetBudSafetyHandledMutation } = budSafetyApi;
