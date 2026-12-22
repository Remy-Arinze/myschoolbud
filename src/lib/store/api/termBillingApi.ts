import { apiSlice } from './apiSlice';

/** Per-student, per-term billing (pricing plan phases 2–3). Money arrives in naira. */

export type TermBillStatus = 'OPEN' | 'PAID' | 'COVERED' | 'WAIVED' | 'VOID';
export type TermBillKind = 'TERM' | 'UPGRADE' | 'HOLDING';
export type BillingModel = 'FLAT_PERIOD' | 'PER_STUDENT_TERM';
export type TermTier = 'FREE' | 'CORE' | 'PRO' | 'PRO_PLUS' | 'CUSTOM';

export interface SectionCountDto {
  schoolType: 'PRIMARY' | 'SECONDARY' | 'TERTIARY' | null;
  students: number;
}

export interface TermBillBandDto {
  from: number;
  to: number;
  students: number;
  discountPercent: number;
  pricePerStudent: number;
  amount: number;
}

export interface TermBillDto {
  id: string;
  kind: TermBillKind;
  label: string;
  tier: TermTier;
  status: TermBillStatus;
  students: number;
  sectionCounts: SectionCountDto[];
  currency: string;
  subtotal: number;
  discount: number;
  credit: number;
  budAmount: number;
  amountDue: number;
  amountPaid: number | null;
  aiCredits: number;
  periodStart: string;
  periodEnd: string;
  countDay: string;
  dueDate: string;
  paidAt: string | null;
  paidVia: string | null;
  startsTermBilling: boolean;
  coversTerms: number;
  note: string | null;
  breakdown: {
    reason: string | null;
    bands: TermBillBandDto[];
    minimumApplied: boolean;
    termMinimum: number | null;
    pricePerStudent: number | null;
    multiplier: number;
    fraction: number;
    cap: number | null;
    trueUp: boolean;
    covered: boolean;
    /** Families' Schoolbud-line payments taken off this bill */
    lineCredit: number | null;
    from: TermTier | null;
    /** Bud AI plan lines the school collected itself, passed on to Schoolbud (in subtotal and amountDue) */
    bud: {
      amount: number;
      collected: { lines: number; amount: number } | null;
    } | null;
  };
  yearOption: { terms: number; subtotal: number; discount: number; amountDue: number } | null;
}

export interface PlanEstimateDto {
  tier: TermTier;
  pricingModel: BillingModel;
  perTerm: number;
  effectivePerStudent: number;
  pricePerStudent: number;
  termMinimum: number;
  minimumApplied: boolean;
  aiCredits: number;
  currency: string;
}

export interface TermBillingOverviewDto {
  billingModel: BillingModel;
  tier: TermTier;
  pendingTier: TermTier | null;
  endDate: string | null;
  billingPhase: 'OK' | 'GRACE_PERIOD' | 'ADMIN_ACTION_REQUIRED';
  autoRenew: boolean;
  card: { last4: string; brand: string | null } | null;
  hasSchoolYear: boolean;
  currentTerm: { label: string; start: string; end: string } | null;
  nextCount: { label: string; countDay: string; start: string; isSemester: boolean } | null;
  students: number;
  sections: SectionCountDto[];
  estimates: { CORE: PlanEstimateDto | null; PRO: PlanEstimateDto | null; chosen: TermTier };
  /** Still inside a monthly/yearly period paid for: the day it moves to term billing, on which plan, first bill capped at. */
  move: { on: string; tier: TermTier; cap: number | null } | null;
  /** Families' Schoolbud-line payments waiting to come off the next bill */
  lineCredit: number;
  openBills: TermBillDto[];
  bills: TermBillDto[];
}

export type ChoosePlanResult =
  | { action: 'PAY'; bill: TermBillDto }
  | { action: 'MOVES'; on: string; tier: TermTier }
  | { action: 'KEPT' | 'SCHEDULED' | 'SWITCHED' };

type Res<T> = { success: boolean; data: T };

export const termBillingApi = apiSlice.injectEndpoints({
  overrideExisting: true,
  endpoints: (builder) => ({
    getTermBillingOverview: builder.query<Res<TermBillingOverviewDto>, void>({
      query: () => '/term-billing/overview',
      providesTags: ['TermBilling'],
    }),
    chooseTermPlan: builder.mutation<Res<ChoosePlanResult>, { tier: 'CORE' | 'PRO' }>({
      query: (body) => ({ url: '/term-billing/choose', method: 'POST', body }),
      invalidatesTags: ['TermBilling', 'Subscription'],
    }),
    payTermBill: builder.mutation<
      Res<{ reference: string; authorizationUrl: string; amount: number }>,
      { id: string; wholeYear?: boolean; autoRenew?: boolean; callbackUrl?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/term-billing/bills/${id}/pay`, method: 'POST', body }),
    }),
    getSchoolTermBillsAdmin: builder.query<Res<TermBillDto[]>, string>({
      query: (schoolId) => `/term-billing/admin/schools/${schoolId}/bills`,
      providesTags: ['TermBilling'],
    }),
    getSchoolTermOverviewAdmin: builder.query<Res<TermBillingOverviewDto>, string>({
      query: (schoolId) => `/term-billing/admin/schools/${schoolId}/overview`,
      providesTags: ['TermBilling'],
    }),
    settleTermBillAdmin: builder.mutation<
      Res<TermBillDto>,
      { id: string; action: 'MARK_PAID' | 'WAIVE'; note: string; reference?: string; amount?: number }
    >({
      query: ({ id, ...body }) => ({ url: `/term-billing/admin/bills/${id}/settle`, method: 'POST', body }),
      invalidatesTags: ['TermBilling', 'Subscription'],
    }),
    getBudReportAdmin: builder.query<Res<BudReportDto>, void>({
      query: () => '/term-billing/admin/bud-report',
      providesTags: ['TermBilling'],
    }),
    runTermBillingAdmin: builder.mutation<Res<Record<string, number>>, void>({
      query: () => ({ url: '/term-billing/admin/run', method: 'POST' }),
      invalidatesTags: ['TermBilling', 'Subscription'],
    }),
  }),
});

export const {
  useGetTermBillingOverviewQuery,
  useChooseTermPlanMutation,
  usePayTermBillMutation,
  useGetSchoolTermBillsAdminQuery,
  useGetSchoolTermOverviewAdminQuery,
  useSettleTermBillAdminMutation,
  useRunTermBillingAdminMutation,
  useGetBudReportAdminQuery,
} = termBillingApi;

/** Bud money against approximate AI cost (naira), by month and school. */
export interface BudReportDto {
  from: string;
  ngnPerUsd: number;
  months: Array<{ month: string; students: number; boosts: number; fees: number; cost: number; revenue: number; margin: number | null }>;
  schools: Array<{ schoolId: string; name: string; feeRevenue: number; replies: number; cost: number }>;
  total: { revenue: number; cost: number; margin: number | null };
}

export const TIER_LABEL: Record<string, string> = { FREE: 'Free', CORE: 'Core', PRO: 'Pro', PRO_PLUS: 'Enterprise', CUSTOM: 'Custom' };
export const SECTION_LABEL: Record<string, string> = { PRIMARY: 'Primary', SECONDARY: 'Secondary', TERTIARY: 'Tertiary' };
