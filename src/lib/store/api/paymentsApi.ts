import { apiSlice } from './apiSlice';
import { SubscriptionTier } from './subscriptionsApi';

// Types
export interface PricingPlan {
  monthly: number | null;
  yearly: number | null;
  features: string[];
}

export interface PricingResponse {
  FREE: PricingPlan;
  /** Only present once Core is public */
  CORE?: PricingPlan;
  PRO: PricingPlan;
  PRO_PLUS: PricingPlan;
  CUSTOM?: PricingPlan;
}

export interface InitializePaymentRequest {
  tier: SubscriptionTier;
  isYearly?: boolean;
  callbackUrl?: string;
  /** Keep the card and charge it when the period ends */
  autoRenew?: boolean;
}

export interface InitializePaymentResponse {
  success: boolean;
  message: string;
  data?: {
    reference: string;
    authorizationUrl: string;
    accessCode: string;
  };
}

export interface VerifyPaymentResponse {
  success: boolean;
  data: {
    success: boolean;
    reference: string;
    amount: number;
    status: string;
  };
}

// Response wrapper
export interface ResponseDto<T> {
  success: boolean;
  data: T;
}

// API Slice
export const paymentsApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    // Get pricing plans
    getPricing: builder.query<ResponseDto<PricingResponse>, void>({
      query: () => '/payments/pricing',
    }),

    // Initialize subscription payment
    initializePayment: builder.mutation<InitializePaymentResponse, InitializePaymentRequest>({
      query: (body) => ({
        url: '/payments/subscribe',
        method: 'POST',
        body,
      }),
    }),

    setAutoRenew: builder.mutation<ResponseDto<{ autoRenew: boolean }>, { enabled: boolean }>({
      query: (body) => ({ url: '/payments/auto-renew', method: 'PATCH', body }),
      invalidatesTags: ['Subscription'],
    }),

    removeSavedCard: builder.mutation<ResponseDto<{ removed: boolean }>, void>({
      query: () => ({ url: '/payments/card', method: 'DELETE' }),
      invalidatesTags: ['Subscription'],
    }),

    // Verify payment
    /** What paying for a plan costs now, and whether it starts, renews or upgrades a plan */
    getCheckoutQuote: builder.query<
      ResponseDto<{ amount: number; mode: 'NEW' | 'RENEW' | 'UPGRADE'; fullPrice: number }>,
      { tier: string; yearly?: boolean }
    >({
      query: ({ tier, yearly }) => `/payments/quote?tier=${tier}&yearly=${yearly ? 'true' : 'false'}`,
      providesTags: ['Subscription'],
    }),

    verifyPayment: builder.query<VerifyPaymentResponse, string>({
      query: (reference) => `/payments/verify/${reference}`,
    }),
  }),
});

// Export hooks
export const {
  useGetPricingQuery,
  useInitializePaymentMutation,
  useLazyVerifyPaymentQuery,
  useGetCheckoutQuoteQuery,
  useSetAutoRenewMutation,
  useRemoveSavedCardMutation,
} = paymentsApi;


















