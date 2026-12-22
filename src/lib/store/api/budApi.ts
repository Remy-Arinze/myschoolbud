import { apiSlice } from './apiSlice';

export type BudStoredMessage = { id: string; role: 'student' | 'bud'; content: string; createdAt: string };
export type BudMemory = { enabled: boolean; lines: string[]; updatedAt: string | null };

export const budApi = apiSlice.enhanceEndpoints({ addTagTypes: ['Bud'] }).injectEndpoints({
  endpoints: (builder) => ({
    getBudMe: builder.query<any, void>({
      query: () => '/bud/me',
    }),
    getBudToday: builder.query<any, void>({
      query: () => '/bud/today',
    }),
    getBudPlans: builder.query<any, void>({
      query: () => '/bud/plans',
    }),
    confirmBudRename: builder.mutation<any, void>({
      query: () => ({ url: '/bud/rename/confirm', method: 'POST' }),
    }),
    hintBudRename: builder.mutation<any, { message: string }>({
      query: (body) => ({ url: '/bud/chat/rename-hint', method: 'POST', body }),
    }),
    chatWithBud: builder.mutation<any, { message: string }>({
      query: (body) => ({ url: '/bud/chat', method: 'POST', body }),
    }),
    /** Stored chat, oldest first */
    getBudMessages: builder.query<{ data: BudStoredMessage[] }, void>({
      query: () => '/bud/messages',
      providesTags: [{ type: 'Bud' as const, id: 'MESSAGES' }],
    }),
    clearBudMessages: builder.mutation<any, void>({
      query: () => ({ url: '/bud/messages', method: 'DELETE' }),
      invalidatesTags: [{ type: 'Bud' as const, id: 'MESSAGES' }],
    }),
    /** "What Bud remembers about me" */
    getBudMemory: builder.query<{ data: BudMemory }, void>({
      query: () => '/bud/memory',
      providesTags: [{ type: 'Bud' as const, id: 'MEMORY' }],
    }),
    updateBudMemory: builder.mutation<{ data: BudMemory }, { enabled?: boolean; lines?: string[] }>({
      query: (body) => ({ url: '/bud/memory', method: 'PATCH', body }),
      invalidatesTags: [{ type: 'Bud' as const, id: 'MEMORY' }],
    }),
    rateBudCard: builder.mutation<any, { cardId: string; rating: number }>({
      query: ({ cardId, rating }) => ({
        url: `/bud/cards/${cardId}/rate`,
        method: 'POST',
        body: { rating },
      }),
    }),
    generateBudDeck: builder.mutation<any, { weekId: string }>({
      query: ({ weekId }) => ({ url: `/bud/weeks/${weekId}/deck`, method: 'POST' }),
    }),
    recordBudSession: builder.mutation<any, { type: string; stableKeys?: string[] }>({
      query: (body) => ({ url: '/bud/sessions', method: 'POST', body }),
    }),
    subscribeBud: builder.mutation<any, { planId: string; callbackUrl?: string }>({
      query: (body) => ({ url: '/bud/subscribe', method: 'POST', body }),
    }),
    getBudBoost: builder.query<any, void>({
      query: () => '/bud/boost',
    }),
    buyBudBoost: builder.mutation<any, { callbackUrl?: string }>({
      query: (body) => ({ url: '/bud/boost', method: 'POST', body }),
    }),
    verifyBudPayment: builder.query<any, string>({
      query: (reference) => `/bud/payments/verify/${reference}`,
    }),
  }),
});

export const {
  useGetBudMeQuery,
  useGetBudTodayQuery,
  useGetBudPlansQuery,
  useConfirmBudRenameMutation,
  useHintBudRenameMutation,
  useChatWithBudMutation,
  useGetBudMessagesQuery,
  useClearBudMessagesMutation,
  useGetBudMemoryQuery,
  useUpdateBudMemoryMutation,
  useRateBudCardMutation,
  useGenerateBudDeckMutation,
  useRecordBudSessionMutation,
  useSubscribeBudMutation,
  useVerifyBudPaymentQuery,
  useGetBudBoostQuery,
  useBuyBudBoostMutation,
} = budApi;
