import { apiSlice } from './apiSlice';

// Enums
export enum SubscriptionTier {
  FREE = 'FREE',
  CORE = 'CORE',
  PRO = 'PRO',
  PRO_PLUS = 'PRO_PLUS',
  CUSTOM = 'CUSTOM',
}

export enum ToolStatus {
  ACTIVE = 'ACTIVE',
  TRIAL = 'TRIAL',
  EXPIRED = 'EXPIRED',
  DISABLED = 'DISABLED',
}

// Types
export interface ToolDto {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  monthlyPrice: number;
  yearlyPrice: number;
  isCore: boolean;
  isActive: boolean;
  features: { name: string; description: string }[] | null;
  targetRoles: string[];
}

export interface SchoolToolAccessDto {
  id: string;
  toolId: string;
  tool: ToolDto;
  status: ToolStatus;
  trialEndsAt: string | null;
  activatedAt: string | null;
  expiresAt: string | null;
}

export interface SubscriptionDto {
  id: string;
  schoolId: string;
  tier: SubscriptionTier;
  startDate: string;
  endDate: string | null;
  isActive: boolean;
  maxStudents: number;
  maxTeachers: number;
  maxAdmins: number;
  aiCredits: number;
  aiCreditsUsed: number;
  aiCreditsRemaining: number;
  toolAccess: SchoolToolAccessDto[];
}

export type SubscriptionBillingPhase = 'OK' | 'GRACE_PERIOD' | 'ADMIN_ACTION_REQUIRED';

export interface SubscriptionBillingSummaryDto {
  phase: SubscriptionBillingPhase;
  graceEndsAt: string | null;
  paidPeriodEndDate: string | null;
  isRecurring?: boolean;
  paystackSubscriptionCode?: string | null;
  /** Saved card is charged when the period ends */
  autoRenew?: boolean;
  billingYearly?: boolean;
  autoChargeFailures?: number;
  card?: { last4: string; brand: string | null; bank: string | null; expMonth: string | null; expYear: string | null } | null;
}

export interface SubscriptionSummaryDto {
  tier: SubscriptionTier;
  isActive: boolean;
  aiCredits: number;        // -1 = unlimited
  aiCreditsUsed: number;
  aiCreditsRemaining: number;
  /** When false, paid period has ended — AI is off even if credits remain (they roll over on renewal). */
  aiPeriodActive?: boolean;
  limits: {
    maxStudents: number;    // -1 = unlimited
    maxTeachers: number;    // -1 = unlimited
    maxAdmins: number;      // -1 = unlimited (Enterprise only)
  };
  usage?: {
    students: number;
    teachers: number;
    admins: number;
  };
  tools: {
    slug: string;
    name: string;
    status: ToolStatus;
    hasAccess: boolean;
  }[];
  billing?: SubscriptionBillingSummaryDto;
}

export interface BillingUiFlagsDto {
  showGraceBanner: boolean;
  blockAdminDashboard: boolean;
  /** @deprecated use teacherBillingLimited */
  teacherReadOnlyMode?: boolean;
  teacherBillingLimited?: boolean;
  /**
   * For teachers and admins who aren't the principal: the school's plan has ended (PLAN_ENDED) or
   * it moved to Free (ON_FREE). Students never get this.
   */
  staffNotice?: {
    kind: 'PLAN_ENDED' | 'ON_FREE';
    /** This admin can look but not change (beyond Free's admin seats) */
    viewOnly: boolean;
    overFreeLimits: boolean;
    canRemind: boolean;
  } | null;
}

export interface AdminBillingStateDto {
  phase: SubscriptionBillingPhase;
  tier: SubscriptionTier;
  paidEndDate: string | null;
  graceEndsAt: string | null;
  operationalStudentCount: number;
  freeTierStudentCap: number;
  graceDaysTotal: number;
  /** When the school moves to Free by itself if nobody renews */
  movesToFreeAt?: string | null;
  movedToFreeAt?: string | null;
}

export interface DowngradePreviewEnrollmentDto {
  enrollmentId: string;
  studentId: string;
  name: string;
  publicId: string | null;
  enrollmentDate: string;
  /** e.g. "JSS 1 A" */
  className: string;
}

export interface DowngradePreviewDto {
  operationalStudentCount: number;
  teacherCount?: number;
  /** More students or teachers than Free covers: no adding people or new term until renewal */
  overFreeLimits?: boolean;
  /** Admins who become view-only on Free (never the principal or owner) */
  adminsToViewOnly?: { id: string; name: string; role: string }[];
  movesToFreeAt?: string | null;
  freeMaxStudents: number;
  freeMaxTeachers: number;
  freeMaxAdmins: number;
  studentsToLockIfNoSelection: number;
  teachersToSuspendIfNoAction: number;
  adminsToSuspendIfNoAction: number;
  enrollments: DowngradePreviewEnrollmentDto[];
  requiresStudentPick: boolean;
  pickExactly: number;
  /** Staff who lose access on Free, newest first */
  staffToPause: { id: string; name: string; role: 'Teacher' | 'Admin' }[];
}

export interface ToolAccessResultDto {
  hasAccess: boolean;
  status: ToolStatus | null;
  tool: ToolDto | null;
  reason?: string;
  trialDaysRemaining?: number;
}

export type AiUsagePeriod = 'day' | 'week' | 'month';

export interface AiUsageLogDto {
  id: string;
  action: string;
  creditsUsed: number;
  createdAt: string;
  user: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
    profileImage?: string | null;
  };
}

export interface AiCreditsResultDto {
  success: boolean;
  creditsUsed: number;
  creditsRemaining: number;
  message?: string;
}

export interface UseAiCreditsRequest {
  credits: number;
  action?: string;
}

export interface TopUpAiCreditsRequest {
  credits: number;
}

// Response wrapper
export interface ResponseDto<T> {
  success: boolean;
  data: T;
}

export interface FeatureDto {
  text: string;
  included: boolean;
  isGlowing?: boolean;
}

export interface SubscriptionPlanDto {
  id: string;
  tierCode: SubscriptionTier;
  name: string;
  description: string | null;
  monthlyPrice: number;
  yearlyPrice: number;
  features: FeatureDto[];
  highlight: boolean;
  cta: string;
  accent: string;
  isPublic: boolean;
  customSchoolId: string | null;
  customSchool?: { name: string; } | null;
  maxStudents: number;
  maxTeachers: number;
  maxAdmins: number;
  aiCredits: number;
  /** How new purchases are billed: monthly/yearly price, or per student each term. */
  pricingModel?: PlanPricingModel;
  volumeBands?: VolumeBand[] | null;
  aiCreditsPerStudent?: number;
  minAiCredits?: number;
  prices?: PlanPriceDto[];
}

export type PlanPricingModel = 'FLAT_PERIOD' | 'PER_STUDENT_TERM';

export interface VolumeBand {
  from: number;
  discountPercent: number;
}

/** A plan's price in one country (money arrives as strings from Prisma Decimal). */
export interface PlanPriceDto {
  id?: string;
  country: string;
  currency: string;
  termPricePerStudent: number | string;
  termMinimum: number | string;
  processingFee: number | string | null;
  isActive: boolean;
}

export interface PlanPriceInput {
  country: string;
  currency: string;
  termPricePerStudent: number;
  termMinimum: number;
  processingFee: number | null;
  isActive: boolean;
}

export interface TermQuoteBandDto {
  from: number;
  to: number;
  students: number;
  discountPercent: number;
  pricePerStudent: number;
  amount: number;
}

export interface SchoolTermQuoteDto {
  planId: string;
  tier: SubscriptionTier;
  planName: string;
  pricingModel: PlanPricingModel;
  country: string;
  currency: string;
  pricePerStudent: number;
  termMinimum: number;
  processingFee: number | null;
  bands: VolumeBand[];
  aiCreditsPerStudent: number;
  minAiCredits: number;
  quote: {
    students: number;
    bands: TermQuoteBandDto[];
    subtotal: number;
    termMinimum: number;
    minimumApplied: boolean;
    total: number;
    effectivePerStudent: number;
    aiCredits: number;
  };
  year: { fullYear: number; upfront: number };
}

// API Slice
export const subscriptionsApi = apiSlice.injectEndpoints({
  overrideExisting: true,
  endpoints: (builder) => ({
    // Get current school's subscription
    getMySubscription: builder.query<ResponseDto<SubscriptionDto>, void>({
      query: () => '/subscriptions/my-subscription',
      providesTags: ['Subscription'],
    }),

    // Get subscription summary (lightweight)
    getSubscriptionSummary: builder.query<ResponseDto<SubscriptionSummaryDto | null>, void>({
      query: () => '/subscriptions/summary',
      providesTags: ['Subscription'],
    }),

    // Get a specific school's subscription tier (Super Admin only)
    getSchoolSubscriptionTier: builder.query<
      { success: boolean; data: { tier: string; isActive: boolean } },
      string
    >({
      query: (schoolId) => `/schools/${schoolId}/subscription-tier`,
      providesTags: (_r, _e, schoolId) => [{ type: 'Subscription', id: `school-${schoolId}` }],
    }),

    getBillingUiFlags: builder.query<ResponseDto<BillingUiFlagsDto | null>, void>({
      query: () => '/subscriptions/billing/ui-flags',
      providesTags: ['Subscription'],
    }),

    getAdminBillingState: builder.query<ResponseDto<AdminBillingStateDto | null>, void>({
      query: () => '/subscriptions/billing/admin-state',
      providesTags: ['Subscription'],
    }),

    getDowngradePreview: builder.query<ResponseDto<DowngradePreviewDto | null>, void>({
      query: () => '/subscriptions/billing/downgrade-preview',
      providesTags: ['Subscription'],
    }),

    downgradeToFree: builder.mutation<ResponseDto<{ message: string }>, { keepEnrollmentIds: string[] }>({
      query: (body) => ({
        url: '/subscriptions/billing/downgrade-to-free',
        method: 'POST',
        body,
      }),
      // No refetch: the page reloads into Subscription, and the preview is refused once on Free
    }),

    remindPrincipal: builder.mutation<ResponseDto<{ sent: boolean; alreadyToday: boolean }>, void>({
      query: () => ({ url: '/subscriptions/billing/remind-principal', method: 'POST' }),
    }),

    // Check tool access
    checkToolAccess: builder.query<ResponseDto<ToolAccessResultDto>, string>({
      query: (toolSlug) => `/subscriptions/tools/${toolSlug}/access`,
      providesTags: (_result, _error, toolSlug) => [{ type: 'Subscription', id: `tool-${toolSlug}` }],
    }),

    // Get all available tools
    getAllTools: builder.query<ResponseDto<ToolDto[]>, void>({
      query: () => '/subscriptions/tools',
      providesTags: ['Subscription'],
    }),

    // Get tools for current user's role
    getMyTools: builder.query<ResponseDto<ToolDto[]>, void>({
      query: () => '/subscriptions/tools/my-tools',
      providesTags: ['Subscription'],
    }),

    // Use AI credits
    useAiCredits: builder.mutation<ResponseDto<AiCreditsResultDto>, UseAiCreditsRequest>({
      query: (body) => ({
        url: '/subscriptions/ai-credits/use',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Subscription'],
    }),

    topUpAiCredits: builder.mutation<ResponseDto<AiCreditsResultDto>, TopUpAiCreditsRequest>({
      query: (body) => ({
        url: '/subscriptions/ai-credits/top-up',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Subscription'],
    }),

    // AI Usage History
    getAiUsageHistory: builder.query<ResponseDto<AiUsageLogDto[]>, AiUsagePeriod | void>({
      query: (period = 'week') => ({
        url: '/subscriptions/ai-usage',
        params: { period },
      }),
      providesTags: ['Subscription'],
    }),

    // Plans
    getPublicPlans: builder.query<ResponseDto<SubscriptionPlanDto[]>, void>({
      query: () => '/subscription-plans/public',
      providesTags: ['SubscriptionPlan'],
    }),

    getPlansForSchool: builder.query<ResponseDto<SubscriptionPlanDto[]>, void>({
      query: () => '/subscription-plans/school',
      providesTags: ['SubscriptionPlan'],
    }),

    getAllPlansAdmin: builder.query<ResponseDto<SubscriptionPlanDto[]>, void>({
      query: () => '/subscription-plans/admin',
      providesTags: ['SubscriptionPlan'],
    }),

    createPlanAdmin: builder.mutation<ResponseDto<SubscriptionPlanDto>, Partial<SubscriptionPlanDto>>({
      query: (body) => ({
        url: '/subscription-plans/admin',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['SubscriptionPlan'],
    }),

    updatePlanAdmin: builder.mutation<ResponseDto<SubscriptionPlanDto>, { id: string; data: Partial<SubscriptionPlanDto> }>({
      query: ({ id, data }) => ({
        url: `/subscription-plans/admin/${id}`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: ['SubscriptionPlan'],
    }),

    setPlanPricesAdmin: builder.mutation<ResponseDto<PlanPriceDto[]>, { id: string; prices: PlanPriceInput[] }>({
      query: ({ id, prices }) => ({
        url: `/subscription-plans/admin/${id}/prices`,
        method: 'PUT',
        body: { prices },
      }),
      invalidatesTags: ['SubscriptionPlan'],
    }),

    /** Public estimator: a public plan's term price for a student count in a country. */
    getPlanQuote: builder.query<ResponseDto<SchoolTermQuoteDto>, { tier: SubscriptionTier; students: number; country?: string }>({
      query: ({ tier, students, country }) => ({
        url: '/subscription-plans/quote',
        params: { tier, students, ...(country ? { country } : {}) },
      }),
      providesTags: ['SubscriptionPlan'],
    }),

    /** The school's own quote; omit students to use its current count. */
    getSchoolPlanQuote: builder.query<ResponseDto<SchoolTermQuoteDto>, { tier: SubscriptionTier; students?: number }>({
      query: ({ tier, students }) => ({
        url: '/subscription-plans/school/quote',
        params: { tier, ...(students !== undefined ? { students } : {}) },
      }),
      providesTags: ['SubscriptionPlan'],
    }),

    deletePlanAdmin: builder.mutation<ResponseDto<void>, string>({
      query: (id) => ({
        url: `/subscription-plans/admin/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['SubscriptionPlan'],
    }),
  }),
});

// Export hooks
export const {
  useGetMySubscriptionQuery,
  useGetSubscriptionSummaryQuery,
  useGetSchoolSubscriptionTierQuery,
  useGetBillingUiFlagsQuery,
  useGetAdminBillingStateQuery,
  useGetDowngradePreviewQuery,
  useDowngradeToFreeMutation,
  useRemindPrincipalMutation,
  useCheckToolAccessQuery,
  useGetAllToolsQuery,
  useGetMyToolsQuery,
  useUseAiCreditsMutation,
  useTopUpAiCreditsMutation,
  useGetPublicPlansQuery,
  useGetPlansForSchoolQuery,
  useGetAllPlansAdminQuery,
  useCreatePlanAdminMutation,
  useUpdatePlanAdminMutation,
  useDeletePlanAdminMutation,
  useSetPlanPricesAdminMutation,
  useGetPlanQuoteQuery,
  useGetSchoolPlanQuoteQuery,
  useGetAiUsageHistoryQuery,
} = subscriptionsApi;

