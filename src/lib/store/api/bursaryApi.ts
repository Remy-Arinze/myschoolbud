import { apiSlice } from './apiSlice';

/**
 * Schoolbud Bursary — fee items, fee structures, invoices, payments, receipts.
 * Backend: backend/src/bursary (ADR-025). Parent access is ON ICE: no parent endpoints here.
 */

interface Res<T> {
  success: boolean;
  data: T;
  message?: string;
}

export type FeeKind = 'MANDATORY' | 'OPTIONAL';
export type FeeFrequency = 'ONE_OFF' | 'PER_TERM' | 'PER_SESSION';
export type StructureStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type TargetScope = 'SCHOOL' | 'FACULTY' | 'CLASS_LEVEL' | 'CLASS_ARM';
export type InvoiceStatus = 'ISSUED' | 'PARTIALLY_PAID' | 'PAID' | 'WAIVED' | 'VOID';
export type PaymentChannel = 'PAYSTACK' | 'BANK_TRANSFER' | 'REMITA' | 'CASH' | 'POS' | 'OTHER';
export type PaymentStatus = 'PENDING' | 'CONFIRMED' | 'SETTLED' | 'REJECTED' | 'REVERSED' | 'DISPUTED';
export type AdjustmentType = 'DISCOUNT' | 'WAIVER' | 'SCHOLARSHIP' | 'PENALTY' | 'WRITE_OFF' | 'OPENING_BALANCE';
export type ClearanceMode = 'BLOCK' | 'WARN' | 'OFF';

export interface FeeItem {
  id: string;
  name: string;
  description: string | null;
  kind: FeeKind;
  frequency: FeeFrequency;
  clearanceRelevant: boolean;
  glCode: string | null;
  isActive: boolean;
  usedIn: number;
}

export interface StructureLine {
  id?: string;
  categoryId: string;
  name?: string;
  kind?: FeeKind;
  amount: number;
  dueDate: string;
  isOptional: boolean;
}

export interface StructureTarget {
  id?: string;
  scope: TargetScope;
  scopeId: string | null;
  label?: string;
}

export interface FeeStructure {
  id: string;
  name: string;
  description: string | null;
  status: StructureStatus;
  pocketId?: string | null;
  version: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  academicSession: { id: string; name: string } | null;
  term: { id: string; name: string; number: number } | null;
  invoiceCount: number;
  perStudentMandatory: number;
  perStudentOptional: number;
  lines: StructureLine[];
  targets: StructureTarget[];
  stats?: { invoices: number; billed: number; collected: number; outstanding: number };
  issued?: { matched: number; created: number; skipped: number; failed: number };
}

export interface UpsertStructureBody {
  name: string;
  description?: string;
  academicSessionId?: string | null;
  termId?: string | null;
  /** `categoryId` for an existing item, or `itemName` (templates): matched or created by the server. */
  lines: Array<{ categoryId?: string; itemName?: string; amount: number; dueDate: string; isOptional?: boolean }>;
  targets: Array<{ scope: TargetScope; scopeId?: string | null }>;
}


// ---------- Fee plans (standing fees) ----------

export type FeeRecurrence = 'PER_TERM' | 'PER_SESSION' | 'ONE_OFF';
export type PocketStatus = 'ACTIVE' | 'PAUSED' | 'ARCHIVED';
export type RosterStatus = 'PAID' | 'PARTIAL' | 'UNPAID';

export interface CycleStats {
  students?: number;
  paid?: number;
  expected?: number;
  collected?: number;
  outstanding?: number;
  /** When this bill is due (earliest across its students). */
  dueDate?: string | null;
}

export interface PocketSummary {
  id: string;
  name: string;
  description: string | null;
  template: string | null;
  recurrence: FeeRecurrence;
  status: PocketStatus;
  autoBill: boolean;
  /** Per-term plans: every bill carries the Bud AI plan line */
  includesBud: boolean;
  dueOffsetDays: number;
  createdAt: string;
  updatedAt: string;
  lineCount: number;
  priceRange: { min: number; max: number; optional: number };
  cycleCount: number;
  current: (CycleStats & { cycleId: string; label: string }) | null;
  /** A period that is due but not billed yet (e.g. a new term). */
  pending: { label: string } | null;
}

export interface PocketUnbilled {
  count: number;
  /** In classes the plan leaves unpriced: on purpose, not a gap. */
  notPriced: number;
  classes: Array<{ name: string; count: number }>;
  sample: string[];
}

export interface PocketDetail extends Omit<PocketSummary, 'lineCount' | 'cycleCount' | 'current'> {
  dueDate: string | null;
  targets: Array<{ scope: TargetScope; scopeId: string | null }>;
  lines: Array<{
    categoryId: string;
    name: string;
    amount: number;
    isOptional: boolean;
    rates: Array<{ classLevelId: string; name: string; amount: number }>;
  }>;
  cycles: Array<CycleStats & { id: string; label: string; publishedAt: string | null }>;
  /** Sections this plan covers still waiting for their term (or session) to start, e.g. ['Primary']. */
  waiting?: string[];
}

export interface PocketBody {
  name: string;
  description?: string;
  template?: string;
  recurrence: FeeRecurrence;
  autoBill?: boolean;
  includesBud?: boolean;
  dueOffsetDays?: number;
  dueDate?: string;
  targets: Array<{ scope: TargetScope; scopeId?: string | null }>;
  lines: Array<{ categoryId?: string; itemName?: string; amount: number; isOptional?: boolean; rates?: Record<string, number> }>;
}

// ---------- Fee plan prices (changes, history, yearly review) ----------

export type PriceEffective = 'NEXT_BILL' | 'NEXT_SESSION' | 'NOW';
export type PriceChangeStatus = 'PENDING' | 'SCHEDULED' | 'APPLIED' | 'REJECTED' | 'CANCELLED';

/** One price that changed, for some classes (null = everyone the fee reaches). */
export interface PriceBand { classLevelIds: string[] | null; label: string; from: number; to: number }
export interface FeeChange {
  categoryId: string;
  name: string;
  kind: 'ADDED' | 'REMOVED' | 'CHANGED';
  optional: boolean;
  optionalChanged: boolean;
  bands: PriceBand[];
}
export interface BillImpact {
  bills: number;
  unpaid: number;
  partial: number;
  paid: number;
  up: number;
  down: number;
  credit: number;
  creditStudents: number;
  skippedPaid: number;
}
export interface PricePreview {
  fees: FeeChange[];
  otherChanges: string[];
  timing: {
    nextBill: { label: string };
    nextSession: { label: string } | null;
    now: { label: string; withPaid: BillImpact; withoutPaid: BillImpact } | null;
    nowBlocked: string | null;
  };
  needsApproval: boolean;
  blockedByPending: boolean;
  replacesScheduled: string | null;
}
export interface PriceSaveOptions { effective?: PriceEffective; includePaid?: boolean; notify?: boolean; reason?: string }
export interface PriceSaveResult {
  id: string;
  result: { status: PriceChangeStatus; startsLabel: string; billsChanged?: number; changeId?: string };
}
export interface PriceChangeEntry {
  id: string;
  status: PriceChangeStatus;
  effective: PriceEffective;
  startsLabel: string;
  fees: FeeChange[];
  includePaid: boolean;
  reason: string | null;
  billsChanged: number;
  netChange: number;
  requestedBy: string;
  requestedByMe: boolean;
  decidedBy: string | null;
  createdAt: string;
  decidedAt: string | null;
  appliedAt: string | null;
}
export interface PriceHistory { canApprove: boolean; changes: PriceChangeEntry[] }
export interface ReviewLine { categoryId: string; name: string; isOptional: boolean; amount: number; rates: Record<string, number> }
export interface PriceReview {
  session: { name: string; endDate: string } | null;
  nextSessionLabel: string;
  classes: Array<{ id: string; name: string }>;
  plans: Array<{
    id: string;
    name: string;
    template: string | null;
    recurrence: FeeRecurrence;
    status: PocketStatus;
    classLevelIds: string[];
    lines: ReviewLine[];
    scheduled: { id: string; lines: ReviewLine[]; createdAt: string } | null;
  }>;
}
export interface PriceReviewStatus { due: boolean; sessionName: string | null; daysLeft: number | null; plans: number; scheduled: number }

export interface BillResult {
  cycleId: string;
  matched: number;
  created: number;
  skipped: number;
  failed: number;
  notPriced?: number;
  newCycle: boolean;
}

export interface RosterRow {
  invoiceId: string;
  invoiceNumber: string;
  studentId: string;
  name: string;
  publicId: string | null;
  profileImage: string | null;
  classLevelId: string | null;
  className: string;
  levelName: string;
  /** PRIMARY / SECONDARY / TERTIARY, from the class. */
  section?: string | null;
  billed: number;
  paid: number;
  balance: number;
  status: RosterStatus;
  overdue: boolean;
  dueDate: string;
  updatedAt: string;
}

export interface PocketRoster {
  cycle: { id: string; label: string } | null;
  cycles: Array<{ id: string; label: string }>;
  totals: { students: number; expected: number; collected: number; outstanding: number };
  statusCounts: { ALL: number; PAID: number; PARTIAL: number; UNPAID: number; OVERDUE: number };
  classes: Array<{ classLevelId: string | null; name: string; section?: string | null; students: number; paid: number; expected: number; collected: number }>;
  rows: RosterRow[];
  page: number;
  pageSize: number;
  total: number;
}

export interface RosterQuery {
  id: string;
  cycleId?: string;
  status?: 'ALL' | RosterStatus | 'OVERDUE';
  classLevelId?: string;
  q?: string;
  sort?: 'status' | 'paid' | 'name' | 'balance';
  page?: number;
  pageSize?: number;
}

export interface FeeSetupHints {
  /** Last amount charged per fee item, keyed by lower-case item name. */
  lastAmounts: Record<string, number>;
  /** Most recent published structures, newest first — for one-tap "repeat". */
}

export interface FeeAudience {
  studentCount: number;
  byClass: Array<{ classLevelId: string | null; name: string; students: number }>;
}

export interface FeeAudienceBody {
  academicSessionId?: string | null;
  termId?: string | null;
  targets: Array<{ scope: TargetScope; scopeId?: string | null }>;
}

export interface StructurePreview {
  studentCount: number;
  newStudentCount: number;
  alreadyInvoiced: number;
  perStudentMandatory: number;
  perStudentOptional: number;
  expectedTotal: number;
  byClass: Array<{ classLevelId: string | null; name: string; students: number }>;
  sample: Array<{ studentId: string; name: string; className: string }>;
}

export interface BursaryOptions {
  sessions: Array<{
    id: string;
    name: string;
    status: string;
    schoolType: string | null;
    terms: Array<{ id: string; name: string; number: number; status: string; startDate: string; endDate: string }>;
  }>;
  levels: Array<{ id: string; name: string; type: string; facultyId: string | null; classArms: Array<{ id: string; name: string }> }>;
  faculties: Array<{ id: string; name: string }>;
  schoolTypes: { hasPrimary: boolean; hasSecondary: boolean; hasTertiary: boolean } | null;
}

export interface StudentRef {
  id: string;
  name: string;
  publicId?: string | null;
  profileImage?: string | null;
  className?: string | null;
}

export interface InvoiceRow {
  id: string;
  number: string;
  title: string;
  status: InvoiceStatus;
  overdue: boolean;
  total: number;
  amountPaid: number;
  balance: number;
  dueDate: string;
  issuedAt: string;
  student: StudentRef;
}

export interface InvoiceDetail {
  id: string;
  number: string;
  title: string;
  status: InvoiceStatus;
  dueDate: string;
  issuedAt: string;
  voidReason: string | null;
  overdue: boolean;
  subtotal: number;
  adjustmentsTotal: number;
  total: number;
  amountPaid: number;
  balance: number;
  student: StudentRef;
  lines: Array<{
    id: string;
    description: string;
    amount: number;
    amountPaid: number;
    dueDate: string;
    isOptional: boolean;
    accepted: boolean;
    clearanceRelevant: boolean;
    /** The Schoolbud line (families cover Schoolbud inside their fees) */
    isSchoolbudLine?: boolean;
    /** The Bud line: paying it switches Bud on for the student */
    isBudLine?: boolean;
  }>;
  adjustments: Array<{
    id: string;
    type: AdjustmentType;
    label: string;
    amount: number;
    signedAmount: number;
    reason: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    createdAt: string;
  }>;
  payments: Array<{ id: string; status: PaymentStatus; channel: PaymentChannel; paidAt: string; amount: number; receipt: { id: string; number: string } | null }>;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface PaymentRow {
  id: string;
  amount: number;
  channel: PaymentChannel;
  channelLabel: string;
  status: PaymentStatus;
  collectedBy: 'SCHOOLBUD' | 'EXTERNAL';
  reference: string | null;
  payerName: string | null;
  narration: string | null;
  proofUrl: string | null;
  paidAt: string;
  recordedByRole: string | null;
  rejectionReason: string | null;
  reversalReason: string | null;
  createdAt: string;
  student: StudentRef;
  receipt: { id: string; number: string; voided: boolean } | null;
  /** On proofs waiting for review: another payment that looks like the same money. */
  possibleDuplicate?: DuplicateHint | null;
  /** Waiting proofs: whether two different people must confirm it */
  twoPersonCheck?: boolean;
  /** Waiting proofs: who did the first check, if anyone */
  firstCheck?: { userId: string; name: string; at: string } | null;
}

export interface DuplicateHint {
  id: string;
  reason: 'SAME_REFERENCE' | 'SAME_AMOUNT_AND_DAY';
  amount: number;
  paidAt: string;
  status: PaymentStatus;
  reference: string | null;
  receiptNumber: string | null;
}

export interface PaymentDetail extends PaymentRow {
  allocations: Array<{ id: string; amount: number; invoiceId: string; invoiceNumber: string; description: string }>;
  openInvoices: Array<{ id: string; number: string; title: string; balance: number; dueDate: string }>;
  accountBalance: number;
}

export interface ClearanceStatus {
  cleared: boolean;
  clearanceRelevantBalance: number;
  accountBalance: number;
  openInvoices: number;
  lastReceiptNumber: string | null;
  asOf: string;
}

export interface StudentAccount {
  student: StudentRef & { firstName: string; lastName: string };
  balance: number;
  clearance: ClearanceStatus;
  invoices: Array<{
    id: string;
    number: string;
    title: string;
    status: InvoiceStatus;
    total: number;
    amountPaid: number;
    balance: number;
    dueDate: string;
    overdue: boolean;
    pendingAdjustments: number;
    lines: Array<{ id: string; description: string; amount: number; amountPaid: number; isOptional: boolean; accepted: boolean }>;
  }>;
  payments: Array<{ id: string; amount: number; channel: PaymentChannel; status: PaymentStatus; paidAt: string; reference: string | null; receipt: { id: string; number: string } | null }>;
  statement: Array<{ id: string; date: string; type: string; description: string; debit: number; credit: number; balance: number }>;
}

export interface Overview {
  hasStructures: boolean;
  totals: {
    billed: number;
    collected: number;
    outstanding: number;
    overdue: number;
    overdueInvoices: number;
    invoices: number;
    collectionRate: number;
    collected30d: number;
    payments30d: number;
    debtors: number;
  };
  queues: { pendingProofs: number; pendingAdjustments: number };
  series: Array<{ date: string; amount: number }>;
  ageing: { current: number; d1_30: number; d31_60: number; d61_90: number; d90plus: number };
  byClass: Array<{ name: string; billed: number; paid: number; rate: number }>;
  topDebtors: Array<{ studentId: string; name: string; profileImage: string | null; className: string | null; balance: number }>;
  recentPayments: Array<{
    id: string;
    amount: number;
    channel: PaymentChannel;
    channelLabel: string;
    paidAt: string;
    receipt: { id: string; number: string } | null;
    student: StudentRef;
  }>;
}

export interface Adjustment {
  id: string;
  type: AdjustmentType;
  amount: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  decidedAt: string | null;
  requestedBy: string | null;
  decidedBy: string | null;
  requestedById: string;
  invoice: { id: string; number: string; title: string; balance: number; studentId: string; studentName: string };
}

export interface Receipt {
  id: string;
  number: string;
  verifyCode: string;
  issuedAt: string;
  voided: boolean;
  voidReason: string | null;
  amount: number;
  unallocated: number;
  school: { name: string; logo: string | null; address: string; phone: string | null; email: string | null; footer: string | null };
  student: { id: string; name: string; publicId: string | null; className: string | null };
  payment: { channel: PaymentChannel; channelLabel: string; reference: string | null; payerName: string | null; paidAt: string; platformFee: number };
  lines: Array<{ description: string; invoiceNumber: string; invoiceTitle: string; amount: number }>;
  balanceAfter: number;
}

export interface BursarySettings {
  feeVisibleToStudents: boolean;
  transferClearanceMode: ClearanceMode;
  platformFeeBearer: 'PAYER' | 'SCHOOL';
  receiptFooter: string | null;
  paymentMethods: unknown;
  remindersEnabled: boolean;
  emailFeeNotices: boolean;
  emailGuardians: boolean;
  /** Payment proofs need two different people to confirm them */
  proofTwoPersonCheck: boolean;
  /** Only proofs of at least this amount need the second person; null = every proof */
  proofTwoPersonMinAmount: number | null;
  /** How many people can confirm payments (the two-person check needs at least two) */
  confirmers: number;
  onlinePayments: { status: string; bankName: string | null; accountLast4: string | null };
}

export interface FeeReminderRule {
  id: string;
  pocket: { id: string; name: string } | null;
  /** Days from the due date: negative = before, 0 = on the day, positive = after. */
  offsetDays: number;
  repeatEveryDays: number | null;
  repeatUntilDays: number | null;
  message: string | null;
  isActive: boolean;
  preview: { title: string; body: string };
}

export interface FeeReminders {
  /** false on Free: the standard reminders, which can't be changed (custom rules are Core and Pro) */
  editable?: boolean;
  enabled: boolean;
  emailFeeNotices: boolean;
  emailGuardians: boolean;
  feeVisibleToStudents: boolean;
  rules: FeeReminderRule[];
}

export interface FeeReminderBody {
  pocketId?: string | null;
  offsetDays: number;
  repeatEveryDays?: number | null;
  repeatUntilDays?: number | null;
  message?: string | null;
  isActive?: boolean;
}

export type RemindWho = 'OWING' | 'OVERDUE' | 'UNPAID' | 'PARTIAL';

export interface InsightsAccess {
  canView: boolean;
  isOwner: boolean;
  owner: { name: string } | null;
  /** Owner only: everyone else on staff and whether they can see insights. */
  people: Array<{ adminId: string; name: string; title: string; profileImage: string | null; canView: boolean; since: string | null }> | null;
}

export interface TermInsight {
  id: string;
  label: string;
  short: string;
  number: number;
  sessionName: string;
  isCurrent: boolean;
  billed: number;
  collected: number;
  outstanding: number;
  students: number;
  rate: number;
}

type Delta = { label: string; billed: number | null; collected: number | null; students: number | null };

export interface FinanceInsights {
  generatedAt: string;
  current: (TermInsight & { vsPrevious: Delta | null; vsLastYear: Delta | null; perStudent: number }) | null;
  terms: TermInsight[];
  months: Array<{ month: string; label: string; amount: number }>;
  channels: Array<{ channel: string; amount: number }>;
  classes: Array<{ name: string; billed: number; collected: number; students: number; rate: number }>;
  fees: Array<{ name: string; billed: number; collected: number; rate: number }>;
  owed: {
    total: number;
    students: number;
    aging: Array<{ key: string; label: string; amount: number; count: number }>;
    top: Array<{ studentId: string; name: string; profileImage: string | null; className: string; balance: number; daysLate: number }>;
  };
}

export type { OnlineFeeRule } from '@/components/bursary/onlineCharge';
import type { OnlineFeeRule } from '@/components/bursary/onlineCharge';

export interface BursaryAccess {
  /** FULL on Core and up; BASIC on Free (everything but the paid extras). */
  mode: 'FULL' | 'BASIC';
  tier: string;
  /** The school is still being reviewed: Bursary waits for verification whatever the plan. */
  underReview?: boolean;
  upgradeTo: { name: string } | null;
}

export interface OnlineAccount {
  /** Paystack keys present on the server. */
  configured: boolean;
  feeNaira: number;
  /** Owner or principal: may connect or change the payout account. */
  canManage: boolean;
  status: 'NOT_SET_UP' | 'PENDING' | 'ACTIVE' | 'SUSPENDED' | string;
  bankName: string | null;
  accountName: string | null;
  accountLast4: string | null;
  verifiedAt: string | null;
  /** A confirmed change waiting out its 24 hours; money still goes to the current account. */
  pendingChange?: {
    bankName: string | null;
    accountName: string;
    accountLast4: string;
    effectiveAt: string | null;
    requestedBy: string | null;
  } | null;
}

export interface PayoutChangeRequest {
  changeId: string;
  /** Masked email the code went to. */
  sentTo: string;
  accountName: string;
  bankName: string | null;
}

export interface PayoutChangeStopResult {
  outcome: 'STOPPED' | 'ALREADY_STOPPED' | 'ALREADY_APPLIED';
  schoolName: string;
  bankName: string | null;
  accountLast4: string;
}

export interface PayoutAccountSnap { bankName?: string; accountLast4?: string; accountName?: string }
export interface PayoutAudit {
  connected: boolean;
  payouts: Array<{ id: string; status: 'PAID' | 'ON_THE_WAY' | 'FAILED'; date: string | null; amount: number }>;
  /** Paid online but not in a payout yet (Paystack usually pays out the next business day). */
  waiting: { count: number; amount: number };
  /** Last 90 days. */
  totals: { paidOut: number; received: number };
  history: Array<{ id: string; action: string; at: string; by: string; before: PayoutAccountSnap | null; after: PayoutAccountSnap | null }>;
}
export interface PayoutLine { reference: string; student: string; studentId: string | null; amount: number; paidAt: string | null; receipt: { id: string; number: string } | null }

export interface PayCheckout { reference: string; authorizationUrl: string; accessCode: string; amount: number; fee: number; total: number }
export interface PayResult { status: PaymentStatus; amount: number; receipt: { id: string; number: string } | null; reason: string | null }

export interface MyFees {
  visible: boolean;
  balance?: number;
  totalBilled?: number;
  totalPaid?: number;
  clearance?: ClearanceStatus;
  nextDue?: { invoiceId: string; dueDate: string; amount: number } | null;
  onlinePaymentsEnabled?: boolean;
  /** How the processing fee on an online payment is worked out (Schoolbud + Paystack, payer covers both). */
  onlineFeeRule?: OnlineFeeRule | null;
  paymentMethods?: unknown;
  invoices?: Array<{
    id: string;
    number: string;
    title: string;
    status: InvoiceStatus;
    dueDate: string;
    issuedAt: string;
    overdue: boolean;
    total: number;
    amountPaid: number;
    balance: number;
    lines: Array<{ id: string; description: string; amount: number; amountPaid: number; isOptional: boolean; accepted: boolean }>;
    adjustments: Array<{ type: AdjustmentType; label: string; amount: number; reason: string }>;
  }>;
  payments?: Array<{
    id: string;
    amount: number;
    channel: PaymentChannel;
    channelLabel: string;
    status: PaymentStatus;
    paidAt: string;
    reference: string | null;
    rejectionReason: string | null;
    receipt: { id: string; number: string; issuedAt: string } | null;
  }>;
}

export interface ReceiptVerification {
  valid: boolean;
  voided?: boolean;
  number?: string;
  amount?: number;
  issuedAt?: string;
  paidAt?: string;
  channel?: string;
  school?: { name: string; logo: string | null };
  studentName?: string;
}

export interface PlatformFeeInfo {
  amountNaira: number;
  source: 'SETTING' | 'ENV';
  envDefaultNaira: number;
  schoolOverrides: number;
  history: Array<{ id: string; amountNaira: number; effectiveFrom: string; reason: string | null; changedBy: string | null }>;
}

const B = '/school-admin/bursary';
const api = apiSlice.enhanceEndpoints({
  addTagTypes: ['BursaryOverview', 'FeeItem', 'FeeStructure', 'Invoice', 'BursaryPayment', 'Adjustment', 'StudentAccount', 'BursarySettings', 'MyFees', 'PlatformFee', 'FeePocket', 'FeeReminder', 'Insights', 'OnlineAccount', 'PriceReview', 'BursaryAccess'],
});

const ALL_MONEY = ['BursaryOverview', 'Invoice', 'BursaryPayment', 'StudentAccount', 'Adjustment', 'FeePocket', 'Insights', { type: 'FeeStructure' as const, id: 'LIST' }] as const;

export const bursaryApi = api.injectEndpoints({
  // Hot reload re-runs this module in dev; let it replace its own endpoints quietly.
  overrideExisting: process.env.NODE_ENV !== 'production',
  endpoints: (b) => ({
    // ---- overview & lookups
    getBursaryOverview: b.query<Res<Overview>, void>({ query: () => `${B}/overview`, providesTags: ['BursaryOverview'] }),
    getBursaryOptions: b.query<Res<BursaryOptions>, void>({ query: () => `${B}/options` }),
    searchBursaryStudents: b.query<Res<Array<StudentRef & { balance: number }>>, string>({
      query: (q) => ({ url: `${B}/students/search`, params: { q } }),
    }),
    getStudentAccount: b.query<Res<StudentAccount>, string>({
      query: (id) => `${B}/students/${id}/account`,
      providesTags: (_r, _e, id) => [{ type: 'StudentAccount', id }],
    }),

    // ---- fee items
    getFeeItems: b.query<Res<FeeItem[]>, void>({ query: () => `${B}/fee-items`, providesTags: ['FeeItem'] }),
    createFeeItem: b.mutation<Res<FeeItem>, Partial<FeeItem> & { name: string }>({
      query: (body) => ({ url: `${B}/fee-items`, method: 'POST', body }),
      invalidatesTags: ['FeeItem'],
    }),
    updateFeeItem: b.mutation<Res<FeeItem>, { id: string } & Partial<FeeItem>>({
      query: ({ id, ...body }) => ({ url: `${B}/fee-items/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['FeeItem'],
    }),
    seedFeeItems: b.mutation<Res<FeeItem[]>, void>({
      query: () => ({ url: `${B}/fee-items/starter`, method: 'POST' }),
      invalidatesTags: ['FeeItem'],
    }),

    // ---- structures
    getFeeStructures: b.query<Res<FeeStructure[]>, void>({ query: () => `${B}/structures`, providesTags: [{ type: 'FeeStructure', id: 'LIST' }] }),
    // Detail uses its own tag so publishing does not remount the builder mid-celebration;
    // the publish dialog refreshes it explicitly when it closes.
    getFeeStructure: b.query<Res<FeeStructure>, string>({
      query: (id) => `${B}/structures/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'FeeStructure', id: `detail-${id}` }],
    }),
    previewFeeStructure: b.query<Res<StructurePreview>, string>({
      query: (id) => `${B}/structures/${id}/preview`,
      providesTags: (_r, _e, id) => [{ type: 'FeeStructure', id }],
    }),
    listPockets: b.query<Res<PocketSummary[]>, void>({
      query: () => `${B}/pockets`,
      providesTags: [{ type: 'FeePocket', id: 'LIST' }],
    }),
    getPocket: b.query<Res<PocketDetail>, string>({
      query: (id) => `${B}/pockets/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'FeePocket', id }],
    }),
    /** Students the plan's latest bill should reach but doesn't yet. */
    getPocketUnbilled: b.query<Res<PocketUnbilled>, string>({
      query: (id) => `${B}/pockets/${id}/unbilled`,
      providesTags: (_r, _e, id) => [{ type: 'FeePocket', id: `roster-${id}` }],
    }),
    getPocketRoster: b.query<Res<PocketRoster>, RosterQuery>({
      query: ({ id, ...params }) => ({ url: `${B}/pockets/${id}/roster`, params }),
      providesTags: (_r, _e, a) => [{ type: 'FeePocket', id: `roster-${a.id}` }, 'Invoice'],
    }),
    createPocket: b.mutation<Res<{ pocket: PocketDetail; issued: BillResult | null; notBilledReason: string | null }>, PocketBody & { startNow?: boolean }>({
      query: (body) => ({ url: `${B}/pockets`, method: 'POST', body }),
      invalidatesTags: [...ALL_MONEY, { type: 'FeePocket', id: 'LIST' }],
    }),
    /** What an edit changes (saves nothing). */
    previewPocketEdit: b.mutation<Res<PricePreview>, { id: string; body: PocketBody }>({
      query: ({ id, body }) => ({ url: `${B}/pockets/${id}/price-preview`, method: 'POST', body }),
    }),
    /** Save an edit; new prices start from the next bill unless `effective` says otherwise. */
    updatePocket: b.mutation<Res<PriceSaveResult>, { id: string; body: PocketBody & PriceSaveOptions }>({
      query: ({ id, body }) => ({ url: `${B}/pockets/${id}`, method: 'PATCH', body }),
      invalidatesTags: (_r, _e, a) =>
        a.body.effective === 'NOW'
          ? [...ALL_MONEY, { type: 'FeePocket', id: a.id }, { type: 'FeePocket', id: 'LIST' }, { type: 'FeePocket', id: `roster-${a.id}` }, { type: 'FeePocket', id: `prices-${a.id}` }, 'PriceReview']
          : [{ type: 'FeePocket', id: a.id }, { type: 'FeePocket', id: 'LIST' }, { type: 'FeePocket', id: `prices-${a.id}` }, 'PriceReview'],
    }),
    getPocketPrices: b.query<Res<PriceHistory>, string>({
      query: (id) => `${B}/pockets/${id}/prices`,
      providesTags: (_r, _e, id) => [{ type: 'FeePocket', id: `prices-${id}` }],
    }),
    decidePriceChange: b.mutation<Res<{ status: PriceChangeStatus; billsChanged?: number }>, { changeId: string; pocketId: string; action: 'approve' | 'reject' | 'cancel' }>({
      query: ({ changeId, action }) => ({ url: `${B}/pockets/price-changes/${changeId}/${action}`, method: 'POST' }),
      invalidatesTags: (_r, _e, a) => [
        ...(a.action === 'approve' ? ALL_MONEY : []),
        { type: 'FeePocket', id: a.pocketId },
        { type: 'FeePocket', id: 'LIST' },
        { type: 'FeePocket', id: `roster-${a.pocketId}` },
        { type: 'FeePocket', id: `prices-${a.pocketId}` },
        'PriceReview',
      ],
    }),
    getPriceReview: b.query<Res<PriceReview>, void>({ query: () => `${B}/pockets/price-review`, providesTags: ['PriceReview'] }),
    getPriceReviewStatus: b.query<Res<PriceReviewStatus>, void>({ query: () => `${B}/pockets/price-review/status`, providesTags: ['PriceReview'] }),
    savePriceReview: b.mutation<
      Res<{ scheduled: number; cleared: number; failed: Array<{ id: string; name: string; error: string }> }>,
      { plans: Array<{ id: string; lines: Array<{ categoryId: string; amount: number; isOptional?: boolean; rates?: Record<string, number> }> }>; notify?: boolean }
    >({
      query: (body) => ({ url: `${B}/pockets/price-review`, method: 'POST', body }),
      invalidatesTags: ['PriceReview', 'FeePocket'],
    }),
    billPocket: b.mutation<Res<BillResult>, string>({
      query: (id) => ({ url: `${B}/pockets/${id}/bill`, method: 'POST' }),
      invalidatesTags: (_r, _e, id) => [...ALL_MONEY, { type: 'FeePocket', id }, { type: 'FeePocket', id: 'LIST' }, { type: 'FeePocket', id: `roster-${id}` }],
    }),
    setPocketStatus: b.mutation<Res<PocketDetail>, { id: string; status: PocketStatus }>({
      query: ({ id, status }) => ({ url: `${B}/pockets/${id}/status`, method: 'PATCH', body: { status } }),
      invalidatesTags: (_r, _e, a) => [{ type: 'FeePocket', id: a.id }, { type: 'FeePocket', id: 'LIST' }],
    }),
    getFeeSetupHints: b.query<Res<FeeSetupHints>, void>({
      query: () => `${B}/structures/setup-hints`,
      providesTags: [{ type: 'FeeStructure', id: 'LIST' }, 'FeeItem'],
    }),
    getFeeAudience: b.query<Res<FeeAudience>, FeeAudienceBody>({
      query: (body) => ({ url: `${B}/structures/audience`, method: 'POST', body }),
      keepUnusedDataFor: 30,
    }),
    createFeeStructure: b.mutation<Res<FeeStructure>, UpsertStructureBody>({
      query: (body) => ({ url: `${B}/structures`, method: 'POST', body }),
      invalidatesTags: ['FeeStructure'],
    }),
    updateFeeStructure: b.mutation<Res<FeeStructure>, { id: string; body: UpsertStructureBody }>({
      query: ({ id, body }) => ({ url: `${B}/structures/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['FeeStructure'],
    }),
    deleteFeeStructure: b.mutation<Res<{ id: string }>, string>({
      query: (id) => ({ url: `${B}/structures/${id}`, method: 'DELETE' }),
      invalidatesTags: ['FeeStructure'],
    }),
    cloneFeeStructure: b.mutation<Res<FeeStructure>, string>({
      query: (id) => ({ url: `${B}/structures/${id}/clone`, method: 'POST' }),
      invalidatesTags: ['FeeStructure'],
    }),
    publishFeeStructure: b.mutation<Res<FeeStructure>, string>({
      query: (id) => ({ url: `${B}/structures/${id}/publish`, method: 'POST' }),
      invalidatesTags: [...ALL_MONEY],
    }),
    syncFeeStructure: b.mutation<Res<{ matched: number; created: number; skipped: number; failed: number }>, string>({
      query: (id) => ({ url: `${B}/structures/${id}/sync`, method: 'POST' }),
      invalidatesTags: (_r, _e, id) => [...ALL_MONEY, { type: 'FeeStructure' as const, id: `detail-${id}` }],
    }),
    archiveFeeStructure: b.mutation<Res<FeeStructure>, string>({
      query: (id) => ({ url: `${B}/structures/${id}/archive`, method: 'POST' }),
      invalidatesTags: ['FeeStructure'],
    }),

    // ---- invoices & adjustments
    getInvoices: b.query<
      Res<Paged<InvoiceRow> & { totals: { billed: number; paid: number; outstanding: number } }>,
      { page?: number; pageSize?: number; status?: string; q?: string; structureId?: string; classLevelId?: string; overdue?: boolean }
    >({
      query: ({ overdue, ...params }) => ({ url: `${B}/invoices`, params: { ...params, ...(overdue ? { overdue: 'true' } : {}) } }),
      providesTags: ['Invoice'],
    }),
    getInvoice: b.query<Res<InvoiceDetail>, string>({
      query: (id) => `${B}/invoices/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Invoice', id }],
    }),
    voidInvoice: b.mutation<Res<unknown>, { id: string; reason: string }>({
      query: ({ id, reason }) => ({ url: `${B}/invoices/${id}/void`, method: 'POST', body: { reason } }),
      invalidatesTags: [...ALL_MONEY],
    }),
    setInvoiceLine: b.mutation<Res<InvoiceDetail>, { id: string; lineId: string; accept: boolean }>({
      query: ({ id, lineId, accept }) => ({ url: `${B}/invoices/${id}/lines/${lineId}/${accept ? 'accept' : 'decline'}`, method: 'POST' }),
      invalidatesTags: [...ALL_MONEY],
    }),
    requestAdjustment: b.mutation<Res<unknown>, { invoiceId: string; type: AdjustmentType; amount: number; reason: string }>({
      query: ({ invoiceId, ...body }) => ({ url: `${B}/invoices/${invoiceId}/adjustments`, method: 'POST', body }),
      invalidatesTags: ['Adjustment', 'Invoice', 'StudentAccount', 'BursaryOverview'],
    }),
    getAdjustments: b.query<Res<Adjustment[]>, string | void>({
      query: (status) => ({ url: `${B}/adjustments`, params: status ? { status } : {} }),
      providesTags: ['Adjustment'],
    }),
    decideAdjustment: b.mutation<Res<unknown>, { id: string; approve: boolean }>({
      query: ({ id, approve }) => ({ url: `${B}/adjustments/${id}/${approve ? 'approve' : 'reject'}`, method: 'POST' }),
      invalidatesTags: [...ALL_MONEY],
    }),

    // ---- payments
    getBursaryPayments: b.query<
      Res<Paged<PaymentRow> & { sum: number; pendingCount: number }>,
      { page?: number; pageSize?: number; status?: string; channel?: string; q?: string; from?: string; to?: string }
    >({
      query: (params) => ({ url: `${B}/payments`, params }),
      providesTags: ['BursaryPayment'],
    }),
    getBursaryPayment: b.query<Res<PaymentDetail>, string>({
      query: (id) => `${B}/payments/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'BursaryPayment', id }],
    }),
    recordPayment: b.mutation<
      Res<PaymentDetail>,
      { studentId: string; amount: number; channel: PaymentChannel; paidAt: string; reference?: string; payerName?: string; narration?: string; invoiceId?: string }
    >({
      query: (body) => ({ url: `${B}/payments`, method: 'POST', body }),
      invalidatesTags: [...ALL_MONEY],
    }),
    confirmPayment: b.mutation<Res<PaymentDetail>, { id: string; invoiceId?: string }>({
      query: ({ id, invoiceId }) => ({ url: `${B}/payments/${id}/confirm`, method: 'POST', body: { invoiceId } }),
      invalidatesTags: [...ALL_MONEY],
    }),
    rejectPayment: b.mutation<Res<PaymentDetail>, { id: string; reason: string }>({
      query: ({ id, reason }) => ({ url: `${B}/payments/${id}/reject`, method: 'POST', body: { reason } }),
      invalidatesTags: [...ALL_MONEY],
    }),
    reversePayment: b.mutation<Res<PaymentDetail>, { id: string; reason: string }>({
      query: ({ id, reason }) => ({ url: `${B}/payments/${id}/reverse`, method: 'POST', body: { reason } }),
      invalidatesTags: [...ALL_MONEY],
    }),
    getAdminReceipt: b.query<Res<Receipt>, string>({ query: (id) => `${B}/receipts/${id}` }),

    // ---- settings
    // ---- owner insights
    /** Which Bursary the school's plan allows: everything, collect-only (Free after a downgrade) or the upgrade screen. */
    getBursaryAccess: b.query<Res<BursaryAccess>, void>({ query: () => `${B}/access`, providesTags: ['BursaryAccess', 'Subscription'], keepUnusedDataFor: 120 }),
    getInsightsAccess: b.query<Res<InsightsAccess>, void>({ query: () => `${B}/insights/access`, providesTags: ['Insights'] }),
    setInsightsAccess: b.mutation<Res<InsightsAccess>, { adminId: string; allow: boolean }>({
      query: ({ adminId, allow }) => ({ url: `${B}/insights/access/${adminId}`, method: 'PUT', body: { allow } }),
      invalidatesTags: ['Insights'],
    }),
    getFinanceInsights: b.query<Res<FinanceInsights>, void>({ query: () => `${B}/insights`, providesTags: ['Insights'] }),
    // ---- reminders
    getFeeReminders: b.query<Res<FeeReminders>, void>({ query: () => `${B}/reminders`, providesTags: ['FeeReminder'] }),
    createFeeReminder: b.mutation<Res<FeeReminders>, FeeReminderBody>({
      query: (body) => ({ url: `${B}/reminders`, method: 'POST', body }),
      invalidatesTags: ['FeeReminder'],
    }),
    updateFeeReminder: b.mutation<Res<FeeReminders>, Partial<FeeReminderBody> & { id: string }>({
      query: ({ id, ...body }) => ({ url: `${B}/reminders/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['FeeReminder'],
    }),
    deleteFeeReminder: b.mutation<Res<FeeReminders>, string>({
      query: (id) => ({ url: `${B}/reminders/${id}`, method: 'DELETE' }),
      invalidatesTags: ['FeeReminder'],
    }),
    previewFeeReminder: b.mutation<Res<{ email: string | null }>, { offsetDays: number; message?: string | null }>({
      query: (body) => ({ url: `${B}/reminders/preview`, method: 'POST', body }),
    }),
    remindPocket: b.mutation<Res<{ students: number; reached: number }>, { id: string; who?: RemindWho; message?: string | null }>({
      query: ({ id, ...body }) => ({ url: `${B}/pockets/${id}/remind`, method: 'POST', body }),
    }),
    getBursarySettings: b.query<Res<BursarySettings>, void>({ query: () => `${B}/settings`, providesTags: ['BursarySettings'] }),
    updateBursarySettings: b.mutation<
      Res<BursarySettings>,
      Partial<Pick<BursarySettings, 'feeVisibleToStudents' | 'transferClearanceMode' | 'receiptFooter' | 'remindersEnabled' | 'emailFeeNotices' | 'emailGuardians' | 'proofTwoPersonCheck' | 'proofTwoPersonMinAmount'>> & { paymentMethods?: string[] }
    >({
      query: (body) => ({ url: `${B}/settings`, method: 'PATCH', body }),
      invalidatesTags: ['BursarySettings', 'FeeReminder'],
    }),

    // ---- Schoolbud line (families cover the Schoolbud cost inside one fee plan)
    getSchoolbudLine: b.query<Res<SchoolbudLineSettings>, void>({ query: () => `${B}/schoolbud-line`, providesTags: ['BursarySettings'] }),
    updateSchoolbudLine: b.mutation<Res<SchoolbudLineSettings>, { on?: boolean; label?: string; pocketId?: string | null }>({
      query: (body) => ({ url: `${B}/schoolbud-line`, method: 'PATCH', body }),
      invalidatesTags: ['BursarySettings', 'FeeItem'],
    }),

    // ---- Bud AI plan in fees (switched on per fee plan)
    getBudBundle: b.query<Res<BudBundleSettings>, void>({ query: () => `${B}/bud-bundle`, providesTags: ['BursarySettings', { type: 'FeePocket', id: 'LIST' }] }),
    getBudStudents: b.query<Res<BudStudentList>, string | void>({
      query: (periodKey) => (periodKey ? `${B}/bud-students?periodKey=${encodeURIComponent(periodKey)}` : `${B}/bud-students`),
      providesTags: ['BursarySettings', { type: 'FeePocket', id: 'LIST' }],
    }),

    // ---- online payments (school payout account)
    getOnlineAccount: b.query<Res<OnlineAccount>, void>({ query: () => `${B}/online/account`, providesTags: ['OnlineAccount'] }),
    getPayoutBanks: b.query<Res<Array<{ name: string; code: string }>>, void>({ query: () => `${B}/online/banks`, keepUnusedDataFor: 3600 }),
    resolvePayoutAccount: b.mutation<Res<{ accountName: string }>, { bankCode: string; accountNumber: string }>({
      query: (body) => ({ url: `${B}/online/resolve`, method: 'POST', body }),
    }),
    /** Step 1 of connecting or changing the payout account: emails the requester a code. */
    requestPayoutChange: b.mutation<Res<PayoutChangeRequest>, { bankCode: string; accountNumber: string }>({
      query: (body) => ({ url: `${B}/online/account/request`, method: 'POST', body }),
    }),
    /** Step 2: the code. Connects at once, or schedules a change for 24 hours later. */
    confirmPayoutChange: b.mutation<Res<OnlineAccount>, { changeId: string; code: string }>({
      query: (body) => ({ url: `${B}/online/account/confirm`, method: 'POST', body }),
      onQueryStarted: (_a, { dispatch, queryFulfilled }) => mergeOnlineAccount(dispatch, queryFulfilled),
      invalidatesTags: ['OnlineAccount', 'BursarySettings'],
    }),
    cancelPayoutChange: b.mutation<Res<OnlineAccount>, void>({
      query: () => ({ url: `${B}/online/account/pending`, method: 'DELETE' }),
      onQueryStarted: (_a, { dispatch, queryFulfilled }) => mergeOnlineAccount(dispatch, queryFulfilled),
      invalidatesTags: ['OnlineAccount'],
    }),
    /** Public: the emailed "This wasn't me" link. */
    stopPayoutChangeByLink: b.mutation<Res<PayoutChangeStopResult>, { token: string }>({
      query: (body) => ({ url: `/public/payout-change/stop`, method: 'POST', body }),
    }),
    pauseOnlinePayments: b.mutation<Res<OnlineAccount>, { paused: boolean }>({
      query: (body) => ({ url: `${B}/online/pause`, method: 'POST', body }),
      onQueryStarted: (_a, { dispatch, queryFulfilled }) => mergeOnlineAccount(dispatch, queryFulfilled),
      invalidatesTags: ['OnlineAccount', 'BursarySettings'],
    }),
    getPayoutAudit: b.query<Res<PayoutAudit>, void>({ query: () => `${B}/online/payouts`, providesTags: ['OnlineAccount'] }),
    getPayout: b.query<Res<PayoutLine[]>, string>({ query: (id) => `${B}/online/payouts/${encodeURIComponent(id)}`, keepUnusedDataFor: 600 }),

    // ---- student
    startFeePayment: b.mutation<Res<PayCheckout>, { amount: number; invoiceId?: string }>({
      query: (body) => ({ url: '/students/me/fees/pay', method: 'POST', body }),
    }),
    verifyFeePayment: b.mutation<Res<PayResult>, string>({
      query: (ref) => ({ url: `/students/me/fees/pay/${encodeURIComponent(ref)}/verify`, method: 'POST' }),
      invalidatesTags: ['MyFees'],
    }),
    getMyFees: b.query<Res<MyFees>, void>({ query: () => '/students/me/fees', providesTags: ['MyFees'] }),
    getMyReceipt: b.query<Res<Receipt>, string>({ query: (id) => `/students/me/fees/receipts/${id}` }),
    setMyOptionalLine: b.mutation<Res<MyFees>, { invoiceId: string; lineId: string; accept: boolean }>({
      query: ({ invoiceId, lineId, accept }) => ({
        url: `/students/me/fees/invoices/${invoiceId}/lines/${lineId}/${accept ? 'accept' : 'decline'}`,
        method: 'POST',
      }),
      invalidatesTags: ['MyFees'],
    }),
    submitPaymentProof: b.mutation<Res<{ id: string; status: PaymentStatus }>, FormData>({
      query: (body) => ({ url: '/students/me/fees/proof', method: 'POST', body }),
      invalidatesTags: ['MyFees'],
    }),

    // ---- public
    verifyReceipt: b.query<Res<ReceiptVerification>, string>({ query: (code) => `/public/receipts/verify/${encodeURIComponent(code)}` }),

    // ---- super admin
    getPlatformFee: b.query<Res<PlatformFeeInfo>, void>({ query: () => '/super-admin/platform-fees', providesTags: ['PlatformFee'] }),
    updatePlatformFee: b.mutation<Res<PlatformFeeInfo>, { amountNaira: number; reason: string }>({
      query: (body) => ({ url: '/super-admin/platform-fees', method: 'PUT', body }),
      invalidatesTags: ['PlatformFee'],
    }),
  }),
});

export const {
  useGetSchoolbudLineQuery,
  useUpdateSchoolbudLineMutation,
  useGetBudBundleQuery,
  useGetBudStudentsQuery,
  useGetBursaryOverviewQuery,
  useGetBursaryOptionsQuery,
  useSearchBursaryStudentsQuery,
  useGetStudentAccountQuery,
  useGetFeeItemsQuery,
  useCreateFeeItemMutation,
  useUpdateFeeItemMutation,
  useSeedFeeItemsMutation,
  useGetFeeStructuresQuery,
  useGetFeeStructureQuery,
  usePreviewFeeStructureQuery,
  useGetFeeSetupHintsQuery,
  useListPocketsQuery,
  useGetPocketQuery,
  useGetPocketRosterQuery,
  useCreatePocketMutation,
  useUpdatePocketMutation,
  usePreviewPocketEditMutation,
  useGetPocketPricesQuery,
  useDecidePriceChangeMutation,
  useGetPriceReviewQuery,
  useGetPriceReviewStatusQuery,
  useSavePriceReviewMutation,
  useBillPocketMutation,
  useGetPocketUnbilledQuery,
  useSetPocketStatusMutation,
  useGetFeeAudienceQuery,
  useCreateFeeStructureMutation,
  useUpdateFeeStructureMutation,
  useDeleteFeeStructureMutation,
  useCloneFeeStructureMutation,
  usePublishFeeStructureMutation,
  useSyncFeeStructureMutation,
  useArchiveFeeStructureMutation,
  useGetInvoicesQuery,
  useGetInvoiceQuery,
  useVoidInvoiceMutation,
  useSetInvoiceLineMutation,
  useRequestAdjustmentMutation,
  useGetAdjustmentsQuery,
  useDecideAdjustmentMutation,
  useGetBursaryPaymentsQuery,
  useGetBursaryPaymentQuery,
  useRecordPaymentMutation,
  useConfirmPaymentMutation,
  useRejectPaymentMutation,
  useReversePaymentMutation,
  useGetAdminReceiptQuery,
  useGetBursarySettingsQuery,
  useGetFeeRemindersQuery,
  useGetInsightsAccessQuery,
  useGetBursaryAccessQuery,
  useSetInsightsAccessMutation,
  useGetFinanceInsightsQuery,
  useCreateFeeReminderMutation,
  useUpdateFeeReminderMutation,
  useDeleteFeeReminderMutation,
  usePreviewFeeReminderMutation,
  useRemindPocketMutation,
  useUpdateBursarySettingsMutation,
  useGetMyFeesQuery,
  useGetOnlineAccountQuery,
  useGetPayoutBanksQuery,
  useResolvePayoutAccountMutation,
  useRequestPayoutChangeMutation,
  useConfirmPayoutChangeMutation,
  useCancelPayoutChangeMutation,
  useStopPayoutChangeByLinkMutation,
  usePauseOnlinePaymentsMutation,
  useGetPayoutAuditQuery,
  useGetPayoutQuery,
  useStartFeePaymentMutation,
  useVerifyFeePaymentMutation,
  useGetMyReceiptQuery,
  useSetMyOptionalLineMutation,
  useSubmitPaymentProofMutation,
  useVerifyReceiptQuery,
  useGetPlatformFeeQuery,
  useUpdatePlatformFeeMutation,
} = bursaryApi;

/** Pull a friendly message out of an RTK Query error. */
export function bursaryError(err: unknown, fallback = 'Something went wrong'): string {
  const e = err as { data?: { message?: string | string[] | { message?: string } } };
  const m = e?.data?.message;
  if (Array.isArray(m)) return m[0] ?? fallback;
  if (typeof m === 'string') return m;
  if (m && typeof m === 'object' && typeof m.message === 'string') return m.message;
  return fallback;
}

/** Merge a payout-account reply (account fields only) into the cached account panel. */
async function mergeOnlineAccount(dispatch: (a: unknown) => unknown, queryFulfilled: Promise<{ data: Res<OnlineAccount> }>) {
  try {
    const { data } = await queryFulfilled;
    dispatch(
      bursaryApi.util.updateQueryData('getOnlineAccount', undefined, (draft) => {
        if (draft?.data) Object.assign(draft.data, data.data);
      }),
    );
  } catch {
    // The mutation's own error handling shows the problem.
  }
}

export interface SchoolbudLineSettings {
  on: boolean;
  label: string;
  pocketId: string | null;
  suggestedPocketId: string | null;
  pockets: Array<{ id: string; name: string }>;
  /** Schoolbud's price per student per term on the school's plan; null on Free */
  ourRate: number | null;
  /** What families see on the bill per term: always our price */
  amount: number | null;
  available: boolean;
  /** Online line payments go to Schoolbud in the split (off until Paystack confirms) */
  splitLive: boolean;
}

export interface BudStudentList {
  periods: Array<{ key: string; label: string }>;
  periodKey: string | null;
  totals: { lines: number; paid: number; billedAmount: number; paidOnline: number; owedBySchool: number; passedOn: number } | null;
  rows: Array<{
    studentId: string;
    name: string;
    amount: number;
    paid: boolean;
    paidAt: string | null;
    /** SCHOOLBUD: paid online, straight to Schoolbud; SCHOOL: paid to the school, passed on in its term bill */
    paidTo: 'SCHOOLBUD' | 'SCHOOL' | 'BOTH' | null;
    passedOn: boolean;
    budOn: boolean;
    usagePercent: number | null;
  }>;
}

export interface BudBundleSettings {
  /** Bud line price per student per term in fees; null when not priced in the school's country */
  rate: number | null;
  /** What a student pays alone for a term, for comparison */
  individualRate: number | null;
  /** Adding Bud to fees needs a Core or Pro plan billed per term */
  canBuy: boolean;
  feePlans: Array<{ id: string; name: string }>;
  studentsWithBud: number;
}
