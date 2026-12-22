import { apiSlice } from './apiSlice';
import { toObjectUrl } from '@/lib/download';
import type { School } from './schoolsApi';
import type { AdminAccessTier } from '@/lib/constants/roles';

// Dashboard types (matching backend DTOs)
export interface DashboardStats {
  totalStudents: number;
  studentsChange: number;
  totalTeachers: number;
  teachersChange: number;
  activeCourses: number;
  coursesChange: number;
  pendingAdmissions: number;
  pendingAdmissionsChange: number;
}

export interface GrowthTrendData {
  name: string;
  students: number;
  teachers: number;
  courses: number;
}

export interface StudentDistributionData {
  name: string;
  students: number;
}

export interface WeeklyActivityData {
  name: string;
  admissions: number;
  transfers: number;
}

export interface RecentStudent {
  id: string;
  name: string;
  profileImage?: string | null;
  classLevel: string;
  admissionNumber: string;
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface SchoolDashboard {
  stats: DashboardStats;
  recentStudents: RecentStudent[];
}

export interface SchoolDashboardCharts {
  growthTrends: GrowthTrendData[];
  studentDistribution: StudentDistributionData[];
  weeklyActivity: WeeklyActivityData[];
}

export interface SchoolSetupProgress {
  hasActiveSession: boolean;
  hasSubjects: boolean;
  hasClasses: boolean;
  hasStaff: boolean;
  hasSchoolDay?: boolean;
  hasTimetable: boolean;
  hasCurriculum: boolean;
  hasStudents: boolean;
  hasMidtermDates: boolean;
  hasExamDates: boolean;
  hasHolidays: boolean;
  isFoundationComplete: boolean;
  completedCount: number;
  totalCount: number;
  suggestedClassId?: string | null;
}

// Staff list types
export type AccountStatus = 'SHADOW' | 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED';

export interface CurrentActivity {
  type: string;
  title: string;
  location?: string;
  context?: string;
  startTime: string;
  endTime: string;
}

export interface StaffListItem {
  id: string;
  type: 'teacher' | 'admin';
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string;
  /** Display title only. For authority, read `accessTier`. */
  role: string | null;
  /** Authority tier. Null for teachers, who hold no admin authority. */
  accessTier: AdminAccessTier | null;
  subject: string | null;
  employeeId: string | null;
  isTemporary: boolean;
  status: 'active' | 'inactive';
  accountStatus: AccountStatus; // SHADOW=pending activation, ACTIVE=activated
  profileImage: string | null;
  schoolType: string | null;
  assignedClass?: { id: string; name: string } | null;
  currentActivity?: CurrentActivity | null;
  createdAt: string;
  user?: {
    id: string;
    email: string | null;
    phone: string | null;
    role: string;
    accountStatus: AccountStatus;
  };
  userId?: string; // For backward compatibility
}

export interface AccountStatusCounts {
  active: number;
  pending: number;
  suspended: number;
  archived: number;
}

export interface StaffListMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
  statusCounts?: AccountStatusCounts;
}

export interface StaffListResponse {
  items: StaffListItem[];
  meta: StaffListMeta;
  availableRoles: string[];
}

// Teacher Subject Types
export interface TeacherSubject {
  id: string;
  name: string;
  code?: string | null;
  schoolType?: string | null;
  classLevelId?: string | null;
  classLevelName?: string | null;
  assignedClassCount: number;
}

export interface TeacherWithSubjects {
  id: string;
  firstName: string;
  lastName: string;
  subjects: TeacherSubject[];
  totalAssignments: number;
}

export interface AssignableSubject {
  id: string;
  name: string;
  code?: string | null;
  alreadyAssigned: boolean;
}

export interface UpdateTeacherSubjectsDto {
  subjectIds: string[];
}

export interface AddTeacherSubjectDto {
  subjectId: string;
}

export enum PermissionResource {
  OVERVIEW = 'OVERVIEW',
  ANALYTICS = 'ANALYTICS',
  SUBSCRIPTIONS = 'SUBSCRIPTIONS',
  STUDENTS = 'STUDENTS',
  STAFF = 'STAFF',
  CLASSES = 'CLASSES',
  SUBJECTS = 'SUBJECTS',
  TIMETABLES = 'TIMETABLES',
  CALENDAR = 'CALENDAR',
  ADMISSIONS = 'ADMISSIONS',
  SESSIONS = 'SESSIONS',
  EVENTS = 'EVENTS',
  // New resources for complete coverage
  GRADES = 'GRADES',
  CURRICULUM = 'CURRICULUM',
  SCHEME_OF_WORK = 'SCHEME_OF_WORK',
  RESOURCES = 'RESOURCES',
  TRANSFERS = 'TRANSFERS',
  INTEGRATIONS = 'INTEGRATIONS',
  SETTINGS = 'SETTINGS',
  BURSARY = 'BURSARY',
  /** Graduation / exit clearance (phase 3). Granted nowhere in the UI yet. */
  CLEARANCE = 'CLEARANCE',
}

// Subscription Types
export enum SubscriptionTier {
  FREE = 'FREE',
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

export interface SubscriptionSummaryDto {
  tier: SubscriptionTier;
  isActive: boolean;
  aiCredits: number;
  aiCreditsUsed: number;
  aiCreditsRemaining: number;
  limits: {
    maxStudents: number;
    maxTeachers: number;
    maxAdmins: number;
  };
  tools: {
    slug: string;
    name: string;
    status: ToolStatus;
    hasAccess: boolean;
  }[];
}

export interface SchemeOfWorkWeek {
  id: string;
  weekNumber: number;
  topic: string;
  subTopics: string[];
  learningOutcomes: string[];
  studentFriendlyOutcomes: string[];
  suggestedActivities: string[];
  resources: string[];
  assessmentType: string | null;
  teacherNotes: string | null;
  privateTeacherNotes: string | null;
  isDelivered: boolean;
  deliveredAt: string | null;
  deliveryNote?: string | null;
  catchUpReason?: 'MISSED' | 'CATCH_UP' | 'COMBINED' | null;
  lessonNoteUrl?: string | null;
  lessonNoteFileName?: string | null;
  deliveryConfidence?: number;
  isCurrent?: boolean;
  weekStatus?: 'PENDING' | 'IN_PROGRESS' | 'DELIVERED' | 'SKIPPED' | 'COMBINED';
  stableKeys?: string[];
  stableKey?: string;
  calendarStartDate?: string | null;
  calendarEndDate?: string | null;
  isCatchUp?: boolean;
  outsideCalendar?: boolean;
}

export interface SchemeOfWork {
  id: string;
  schoolId: string;
  classId: string | null;
  classArmId: string | null;
  subjectId: string;
  subjectName?: string | null;
  termId: string;
  status: 'GENERATING' | 'DRAFT' | 'APPROVED' | 'PUBLISHED' | 'FAILED';
  version: number;
  weeks: SchemeOfWorkWeek[];
  availableSubjects?: Array<{
    subjectId: string;
    subjectName: string;
    subjectCode: string | null;
    schemeId: string;
    status: string;
    termId: string;
  }>;
  calendarCoverage?: {
    instructionalWeeks: number;
    planWeeks: number;
    unscheduledWeeks: number;
    bufferWeeks: number;
    mismatch: 'ALIGNED' | 'SHORT' | 'LONG';
  };
  createdAt: string;
  updatedAt: string;
}

export type SchemeDeliveryCatchUpReason = 'MISSED' | 'CATCH_UP' | 'COMBINED';

export interface UpdateSchemeOfWorkWeekDto {
  isDelivered?: boolean;
  privateTeacherNotes?: string;
  teacherNotes?: string;
  deliveryNote?: string;
  catchUpReason?: SchemeDeliveryCatchUpReason;
  classArmId?: string;
  weekStatus?: 'PENDING' | 'IN_PROGRESS' | 'DELIVERED' | 'SKIPPED' | 'COMBINED';
  combinedIntoWeekId?: string;
}

export enum PermissionType {
  READ = 'READ',
  WRITE = 'WRITE',
  ADMIN = 'ADMIN',
}

export interface Permission {
  id: string;
  resource: PermissionResource;
  type: PermissionType;
  description?: string;
}

export interface StaffPermissions {
  adminId: string;
  adminName: string;
  /** Display title only. For authority, read `accessTier`. */
  role: string;
  accessTier: AdminAccessTier;
  permissions: Permission[];
  /** Your own access only (permissions/me): beyond the Free plan's admin seats, everything is View */
  viewOnly?: boolean;
}

export interface GetStaffListParams {
  page?: number;
  limit?: number;
  search?: string;
  role?: string;
  schoolType?: string;
  status?: 'active' | 'pending' | 'suspended';
}

export interface ClassRemovalCheck {
  id: string;
  name: string;
  students: number;
  hasHistory: boolean;
  timetablePeriods: number;
  teacherAssignments: number;
  siblings: { id: string; name: string; students: number; capacity: number | null }[];
  /** How spreading the students across the other arms would split them (null with fewer than two other arms). */
  spread: { id: string; name: string; adds: number }[] | null;
}

export interface ResponseDto<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp?: string;
  warnings?: string[];
}

// School type types
export type SchoolType = 'PRIMARY' | 'SECONDARY' | 'TERTIARY';

export interface SchoolTypeContext {
  hasPrimary: boolean;
  hasSecondary: boolean;
  hasTertiary: boolean;
  isMixed: boolean;
  availableTypes: SchoolType[];
  primaryType: SchoolType | 'MIXED';
}

// Teacher subjects response (for grading authorization)
export interface TeacherGradingSubject {
  id: string;
  name: string;
  code?: string | null;
  source: 'PRIMARY_CLASS_TEACHER' | 'CLASS_TEACHER_ASSIGNMENT' | 'LEGACY_CLASS_TEACHER' | 'TIMETABLE' | 'COURSE_ASSIGNMENT';
}

export interface TeacherSubjectsResponse {
  subjects: TeacherGradingSubject[];
  schoolType: SchoolType;
  isPrimaryTeacher: boolean;
  canGradeAllSubjects: boolean;
}

// Class/Course types
export type ClassType = 'PRIMARY' | 'SECONDARY' | 'TERTIARY';

export interface ClassTeacher {
  id: string;
  teacherId: string;
  firstName: string;
  lastName: string;
  email: string | null;
  subject: string | null;
  isPrimary: boolean;
  isFormTeacher?: boolean;
  createdAt: string;
}

export interface Class {
  id: string;
  name: string;
  code: string | null;
  classLevel: string | null;
  type: ClassType;
  academicYear: string;
  creditHours: number | null;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  teachers: ClassTeacher[];
  studentsCount: number;
  // Optional: Only present for ClassArm-based classes (PRIMARY/SECONDARY)
  classArmId?: string;
  classLevelId?: string;
}

export interface CreateClassDto {
  name: string;
  code?: string;
  classLevel?: string;
  type: ClassType;
  academicYear: string;
  creditHours?: number;
  description?: string;
}

export interface AssignTeacherToClassDto {
  teacherId: string;
  subject?: string;
  isPrimary?: boolean;
}

export interface ClassResource {
  id: string;
  name: string;
  fileName: string;
  filePath: string;
  fileSize: number;
  mimeType: string;
  fileType: string;
  description: string | null;
  classId: string;
  uploadedBy: string;
  uploadedByName?: string;
  createdAt: string;
  updatedAt: string;
  downloadUrl?: string;
}

export interface CreateClassResourceDto {
  description?: string;
}

// ============================================
// NERDC Curriculum Types
// ============================================

export interface AgoraSubject {
  id: string;
  name: string;
  code: string;
  category: string | null;
  schoolTypes: string[];
  description: string | null;
  isActive: boolean;
}

export interface AgoraCurriculumWeek {
  id: string;
  weekNumber: number;
  topic: string;
  subTopics: string[];
  objectives: string[];
  activities: string[];
  resources: string[];
  assessment: string | null;
  duration: string | null;
}

export interface AgoraCurriculumTemplate {
  id: string;
  classLevel: string;
  term: number;
  description: string | null;
  subject: AgoraSubject;
  weeks: AgoraCurriculumWeek[];
}

// ============================================
// School Curriculum Document Types
// ============================================

export interface SchoolCurriculumDoc {
  id: string;
  schoolId: string;
  subjectId: string;
  gradeLevel: string;
  termNumber: number | null;
  sourceType: 'MANUAL' | 'FILE_UPLOAD';
  fileName: string | null;
  fileUrl: string | null;
  fileType: string | null;
  status: 'PENDING_PARSE' | 'PARSING' | 'COMPLETED' | 'FAILED';
  parsedData: any | null;
  parseErrors: string | null;
  uploadedBy: string;
  createdAt: string;
  updatedAt: string;
}

// ============================================
// Curriculum Item Types (Enhanced)
// ============================================

export type CurriculumStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'ACTIVE' | 'COMPLETED' | 'REJECTED';
export type WeekStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED';

export interface CurriculumItem {
  id: string;
  curriculumId: string;
  weekNumber: number;
  topic: string;
  subTopics: string[];
  objectives: string[];
  activities: string[];
  resources: string[];
  assessment: string | null;
  order: number;
  // Customization tracking
  isCustomized: boolean;
  originalTopic: string | null;
  // Progress tracking
  status: WeekStatus;
  taughtAt: string | null;
  teacherNotes: string | null;
  completedBy: string | null;
  createdAt: string;
  updatedAt: string;
  // Legacy
  week?: number;
  weekStatus?: 'PENDING' | 'IN_PROGRESS' | 'DELIVERED' | 'SKIPPED' | 'COMBINED';
  stableKey?: string;
  stableKeys?: string[];
  calendarStartDate?: string | null;
  calendarEndDate?: string | null;
  isCatchUp?: boolean;
  outsideCalendar?: boolean;
}

// ============================================
// Curriculum Types (Enhanced)
// ============================================

export interface Curriculum {
  id: string;
  schoolId: string | null;
  classId: string | null;
  classLevelId: string | null;
  subjectId: string | null;
  subject: string | null;
  teacherId: string;
  teacherName?: string;
  academicYear: string;
  termId: string | null;
  termName?: string;
  // Agora Integration
  agoraCurriculumTemplateId: string | null;
  isAgoraBased: boolean;
  customizations: number;
  // Status & Approval
  status: CurriculumStatus;
  submittedAt: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  items: CurriculumItem[];
  // Computed stats
  totalWeeks?: number;
  completedWeeks?: number;
  progressPercentage?: number;
  calendarCoverage?: {
    instructionalWeeks: number;
    planWeeks: number;
    unscheduledWeeks: number;
    bufferWeeks: number;
    mismatch: 'ALIGNED' | 'SHORT' | 'LONG';
  };
  structureEditable?: boolean;
  structureLockReason?: string | null;
}

// ============================================
// Curriculum Summary Types
// ============================================

export interface CurriculumSummary {
  subjectId: string;
  subjectName: string;
  subjectCode: string | null;
  isRequired: boolean;
  curriculumId: string | null;
  status: CurriculumStatus | null;
  teacherId: string | null;
  teacherName: string | null;
  weeksTotal: number;
  weeksCompleted: number;
  isAgoraBased: boolean;
  periodsPerWeek: number;
  teachers?: { id: string; name: string }[];
}

export interface TimetableSubject {
  subjectId: string;
  subjectName: string;
  subjectCode: string | null;
  periodsPerWeek: number;
  teachers: { id: string; name: string }[];
}

// ============================================
// Curriculum DTOs
// ============================================

export interface CreateCurriculumItemDto {
  weekNumber: number;
  topic: string;
  subTopics?: string[];
  objectives: string[];
  activities?: string[];
  resources: string[];
  assessment?: string;
  order?: number;
  week?: number; // Legacy
}

export interface CreateCurriculumDto {
  classId: string;
  subjectId?: string;
  subject?: string;
  academicYear: string;
  termId: string;
  agoraCurriculumTemplateId?: string;
  items: CreateCurriculumItemDto[];
}

export interface GenerateCurriculumDto {
  classLevelId: string;
  subjectId: string;
  termId: string;
  teacherId?: string;
}

export interface BulkGenerateCurriculumDto {
  classLevelId: string;
  termId: string;
  subjectIds: string[];
  teacherId?: string;
}

export interface UpdateCurriculumDto {
  academicYear?: string;
  termId?: string;
  items?: CreateCurriculumItemDto[];
}

export type GradeType = 'CA' | 'ASSIGNMENT' | 'EXAM';

export interface Grade {
  id: string;
  enrollmentId: string;
  teacherId: string;
  subject: string;
  gradeType: GradeType;
  assessmentName: string | null;
  assessmentDate: string | null;
  sequence: number | null;
  score: number;
  maxScore: number;
  term: string;
  academicYear: string;
  remarks: string | null;
  isPublished: boolean;
  signedAt: string;
  createdAt: string;
  updatedAt: string;
  student?: {
    id: string;
    firstName: string;
    lastName: string;
    uid: string;
    publicId?: string;
  };
  teacher?: {
    id: string;
    firstName: string;
    lastName: string;
    subject: string | null;
  };
  enrollment?: {
    id: string;
    classLevel: string;
    academicYear: string;
  };
}

export interface CreateGradeDto {
  enrollmentId: string;
  subjectId?: string; // NEW: Preferred - links to Subject entity
  subject?: string; // Legacy: Auto-populated if subjectId provided
  gradeType: GradeType;
  assessmentName?: string;
  assessmentDate?: string;
  sequence?: number;
  score: number;
  maxScore: number;
  termId?: string;
  academicYear?: string;
  remarks?: string;
  isPublished?: boolean;
}

export interface UpdateGradeDto {
  score?: number;
  maxScore?: number;
  subject?: string;
  assessmentName?: string;
  assessmentDate?: string;
  sequence?: number;
  remarks?: string;
  isPublished?: boolean;
}

export interface StudentGradeEntryDto {
  enrollmentId: string;
  score: number;
  remarks?: string;
}

export interface BulkGradeEntryDto {
  classId: string;
  subjectId?: string; // NEW: Preferred - links to Subject entity
  subject?: string; // Legacy: Auto-populated if subjectId provided
  gradeType: GradeType;
  assessmentName: string;
  assessmentDate?: string;
  sequence?: number;
  maxScore: number;
  termId?: string;
  academicYear?: string;
  isPublished?: boolean;
  grades: StudentGradeEntryDto[];
}

export interface AddStudentDto {
  firstName: string;
  middleName?: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  email: string;
  phone?: string;
  address?: string;
  nationality: string;
  state: string;
  classLevel?: string; // Optional if classArmId is provided
  classArmId?: string; // Optional for PRIMARY/SECONDARY schools using ClassArms
  academicYear?: string;
  parentName: string;
  parentPhone: string;
  parentEmail?: string;
  parentRelationship: string;
  bloodGroup?: string;
  allergies?: string;
  medications?: string;
  emergencyContact?: string;
  emergencyContactPhone?: string;
  medicalNotes?: string;
  profileImage?: string;
}

export interface UpdateStudentDto {
  firstName?: string;
  middleName?: string;
  lastName?: string;
  phone?: string;
  nationality?: string;
  state?: string;
  bloodGroup?: string;
  allergies?: string;
  medications?: string;
  emergencyContact?: string;
  emergencyContactPhone?: string;
  medicalNotes?: string;
}

export interface Student {
  id: string;
  uid: string;
  publicId?: string | null;
  firstName: string;
  lastName: string;
  middleName: string | null;
  dateOfBirth: string;
  gender?: string | null;
  profileLocked: boolean;
  profileImage: string | null;
  nationality?: string | null;
  state?: string | null;
  createdAt: string;
  updatedAt: string;
  healthInfo?: {
    bloodGroup?: string;
    allergies?: string;
    medications?: string;
    emergencyContact?: string;
    emergencyContactPhone?: string;
    medicalNotes?: string;
  };
}

export interface StudentWithEnrollment extends Student {
  user?: {
    id: string;
    email: string | null;
    phone: string | null;
    accountStatus: 'SHADOW' | 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED';
  };
  email?: string | null;
  phone?: string | null;
  attendance?: number;
  averageScore?: number;
  classes?: Array<{
    id: string;
    subject?: string;
    code?: string;
    name?: string;
    score?: number;
  }>;
  enrollment?: {
    id: string;
    classLevel: string;
    academicYear: string;
    enrollmentDate: string;
    classArmId?: string | null;
    classArmName?: string | null;
    school: {
      id: string;
      name: string;
      
    };
  };
  currentActivity?: CurrentActivity | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  statusCounts?: AccountStatusCounts;
}

// Session types
export type SessionType = 'NEW_SESSION' | 'NEW_TERM';
export type SessionStatus = 'ACTIVE' | 'COMPLETED';
export type TermStatus = 'DRAFT' | 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
export type DayOfWeek = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';
export type PeriodType = 'LESSON' | 'BREAK' | 'ASSEMBLY' | 'LUNCH';

export interface Term {
  id: string;
  name: string;
  number: number;
  startDate: string;
  endDate: string;
  halfTermStart?: string;
  halfTermEnd?: string;
  midtermStart?: string;
  midtermEnd?: string;
  examStart?: string;
  examEnd?: string;
  status: TermStatus;
  academicSessionId: string;
  currentWeek?: number;
  totalWeeks?: number;
  currentTeachingWeek?: number;
  totalTeachingWeeks?: number;
  daysRemaining?: number;
  isPastEndDate?: boolean;
  isOperationallyActive?: boolean;
  examTimetablePublishedAt?: string;
  isInExamPeriod?: boolean;
  isLessonScheduleActive?: boolean;
  termPhase?: 'NOT_STARTED' | 'IN_SESSION' | 'EXAM_PERIOD' | 'OVERDUE' | 'ENDED';
  /** Set when the term has been asked to end: it locks at this time unless undone. */
  endingAt?: string | null;
  createdAt: string;
}

export interface AcademicSession {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: SessionStatus;
  schoolId: string;
  schoolType?: string; // PRIMARY, SECONDARY, TERTIARY
  terms: Term[];
  createdAt: string;
}

export interface ActiveSession {
  session?: AcademicSession;
  term?: Term;
}

export interface InitializeSessionDto {
  name: string;
  startDate: string;
  endDate: string;
  type: SessionType;
  schoolType?: string; // PRIMARY, SECONDARY, TERTIARY
}

export interface CreateTermDto {
  name: string;
  number: string;
  startDate: string;
  endDate: string;
  halfTermStart?: string;
  halfTermEnd?: string;
  midtermStart?: string;
  midtermEnd?: string;
  examStart?: string;
  examEnd?: string;
}

export interface TermDateInput {
  number: number;
  startDate: string;
  endDate: string;
}

export interface StartTermDto extends InitializeSessionDto {
  termId?: string;
  /** Students who repeat their class this year (new session, promotion only). */
  holdBack?: string[];
  startingTermNumber?: number;
  termDates?: TermDateInput[];
  carryOver?: boolean;
}

export interface YearSection {
  schoolType: 'PRIMARY' | 'SECONDARY' | 'TERTIARY';
  current: AcademicSession | null;
  previous: AcademicSession | null;
  usedNames: string[];
}

export interface PromotionGroup {
  key: string;
  fromLevel: string;
  fromArm: string | null;
  toLevel: string | null;
  toArm: string | null;
  graduating: boolean;
  students: { id: string; name: string }[];
}

export interface PromotionPreview {
  fromTerm: { id: string; name: string } | null;
  total: number;
  groups: PromotionGroup[];
}

export interface StartTermResponse {
  session: AcademicSession;
  term: Term;
  migratedCount: number;
}

export interface MigrateStudentsDto {
  termId: string;
  carryOver: boolean;
}

export interface UpdateTermDatesDto {
  startDate?: string;
  endDate?: string;
  halfTermStart?: string;
  halfTermEnd?: string;
  midtermStart?: string;
  midtermEnd?: string;
  examStart?: string;
  examEnd?: string;
}

export interface UpdateSessionDatesDto {
  startDate?: string;
  endDate?: string;
  recalibrateTerms?: 'none' | 'draft_only';
}

export interface TimetablePeriod {
  id: string;
  /** An option block lesson: each student goes to their own option */
  optionBlockId?: string;
  blockOptions?: { subjectId: string; subjectName: string; teacherId: string | null; teacherName: string | null }[];
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  type: PeriodType;
  subjectId?: string;
  subjectName?: string;
  courseId?: string;
  courseName?: string;
  teacherId?: string;
  teacherName?: string;
  // Full teacher details for secondary school class detail pages
  teacher?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    profileImage?: string | null;
  };
  roomId?: string;
  roomName?: string;
  classArmId?: string;
  classArmName?: string;
  classId?: string;
  className?: string;
  termId: string;
  createdAt: string;
  // Conflict detection fields (for TERTIARY merged timetables)
  hasConflict?: boolean;
  conflictMessage?: string;
  conflictingPeriodIds?: string[];
  // Course registration indicator (for TERTIARY carry-overs)
  isFromCourseRegistration?: boolean;
}

export interface ExamTimetableSlot {
  id: string;
  termId: string;
  examDate: string;
  startTime: string;
  endTime: string;
  subjectId: string;
  subjectName?: string;
  classId?: string;
  classArmId?: string;
  className?: string;
  classArmName?: string;
  teacherId?: string;
  teacherName?: string;
  roomId?: string;
  roomName?: string;
  notes?: string;
}

export interface CreateExamTimetableSlotDto {
  termId: string;
  examDate: string;
  startTime: string;
  endTime: string;
  subjectId: string;
  classId?: string;
  classArmId?: string;
  teacherId?: string;
  roomId?: string;
  notes?: string;
}

export interface UpdateExamTimetableSlotDto {
  examDate?: string;
  startTime?: string;
  endTime?: string;
  subjectId?: string;
  classId?: string;
  classArmId?: string;
  teacherId?: string;
  roomId?: string;
  notes?: string;
}

export interface CreateTimetablePeriodDto {
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  type?: PeriodType;
  subjectId?: string | null;
  courseId?: string | null;
  /** Place an option block here (clears the subject and teacher); null takes it out */
  optionBlockId?: string | null;
  teacherId?: string;
  roomId?: string;
  classId?: string;
  classArmId?: string;
  termId: string;
}

export interface CreateMasterScheduleDto {
  termId: string;
  periods: Array<{
    dayOfWeek: DayOfWeek;
    startTime: string;
    endTime: string;
    type?: PeriodType;
  }>;
}

export interface ClassLevel {
  id: string;
  name: string;
  code?: string;
  level: number;
  type: string;
  schoolId: string;
  isActive: boolean;
  nextLevelId?: string;
}

export interface ClassArm {
  id: string;
  name: string;
  capacity?: number;
  classLevelId: string;
  classLevelName: string;
  isActive: boolean;
  assignedTeacher?: { id: string; name: string } | null;
}

// Assessment Types
export type AssessmentType = 'QUIZ' | 'EXAM' | 'ASSIGNMENT';
export type AssessmentStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED';
export type QuestionType = 'MULTIPLE_CHOICE' | 'SHORT_ANSWER' | 'ESSAY';

export interface AssessmentQuestion {
  id: string;
  assessmentId: string;
  text: string;
  type: QuestionType;
  options?: string; // JSON string
  correctAnswer?: string;
  points: number;
  order: number;
}

export interface Assessment {
  id: string;
  schoolId: string;
  classId: string | null;
  classArmId: string | null;
  subjectId: string;
  teacherId: string;
  termId: string | null;
  title: string;
  description: string | null;
  type: AssessmentType;
  status: AssessmentStatus;
  dueDate: string | null;
  maxScore: number;
  
  // Timer & Integrity Settings
  isTimed: boolean;
  duration: number | null;
  hasIntegrity: boolean;
  autoSubmitOnTimeout: boolean;
  allowLateSubmissionAfterDue: boolean;
  allowLateSubmissionAfterTimer: boolean;
  lateDuePenaltyPoints: number;
  lateTimerPenaltyPoints: number;
  violationThreshold: number | null;
  pointsPerViolation: number | null;

  createdAt: string;
  updatedAt: string;
  questions?: AssessmentQuestion[];
  submissions?: AssessmentSubmission[];
  isSubmitted?: boolean;
  isPastDue?: boolean;
  isMissed?: boolean;
  submission?: AssessmentSubmission | null;
  subject?: Subject;
  class?: Class;
  _count?: {
    submissions: number;
  };
}

export interface AssessmentSubmission {
  id: string;
  assessmentId: string;
  studentId: string;
  status: 'STARTED' | 'SUBMITTED' | 'GRADED';
  totalScore: number | null;
  teacherFeedback: string | null;
  aiFeedback: string | null;
  
  // Timing & Integrity
  startedAt: string | null;
  submittedAt: string | null;
  gradedAt: string | null;
  examSessionToken: string | null;
  violationCount: number;
  isFlagged: boolean;
  pointDeductions: number;
  isAutoSubmitted: boolean;
  isLateDue: boolean;
  isLateTimer: boolean;
  lateDueDeduction: number;
  lateTimerDeduction: number;

  student?: Student;
  answers?: AssessmentAnswer[];
  violations?: AssessmentViolation[];
}

export interface AssessmentViolation {
  id: string;
  submissionId: string;
  type: 'TAB_SWITCH' | 'FULLSCREEN_EXIT' | 'CLIPBOARD_COPY' | 'CLIPBOARD_PASTE' | 'CLIPBOARD_CUT' | 'DEVTOOLS_OPEN' | 'WINDOW_BLUR';
  details?: string;
  timestamp: string;
}

export interface AssessmentAnswer {
  id: string;
  submissionId: string;
  questionId: string;
  text?: string;
  selectedOption?: string;
  score?: number;
  teacherFeedback?: string;
  question?: AssessmentQuestion;
}

export interface CreateAssessmentDto {
  title: string;
  description?: string;
  type: AssessmentType;
  classId?: string;
  classArmId?: string;
  subjectId: string;
  termId?: string;
  dueDate?: string;
  status?: AssessmentStatus;
  maxScore: number;

  // New Integrity & Timer Fields
  isTimed?: boolean;
  duration?: number;
  hasIntegrity?: boolean;
  autoSubmitOnTimeout?: boolean;
  allowLateSubmissionAfterDue?: boolean;
  allowLateSubmissionAfterTimer?: boolean;
  lateDuePenaltyPoints?: number;
  lateTimerPenaltyPoints?: number;
  violationThreshold?: number;
  pointsPerViolation?: number;

  schemeOfWorkId?: string;
  weekIds?: string[];
  stableKeys?: string[];
  questions: {
    text: string;
    type: QuestionType;
    options?: string[];
    correctAnswer?: string;
    points: number;
    order: number;
    stableKey?: string;
    source?: 'AI' | 'TEACHER';
    bloomLevel?: string;
  }[];
}

export interface SubmitAssessmentDto {
  examSessionToken: string;
  isAutoSubmit?: boolean;
  answers: {
    questionId: string;
    text?: string;
    selectedOption?: string;
  }[];
}

export interface StartAssessmentResponse {
  submissionId: string;
  examSessionToken: string;
  startedAt: string;
  duration?: number | null;
  expiresAt?: string | null;
  isPastDue?: boolean;
  allowLateSubmissionAfterDue?: boolean;
  allowLateSubmissionAfterTimer?: boolean;
}

export interface LogViolationDto {
  type: 'TAB_SWITCH' | 'FULLSCREEN_EXIT' | 'CLIPBOARD_COPY' | 'CLIPBOARD_PASTE' | 'CLIPBOARD_CUT' | 'DEVTOOLS_OPEN' | 'WINDOW_BLUR';
  details?: string;
}

export interface GradeSubmissionDto {
  totalScore?: number;
  teacherFeedback?: string;
  questionScores?: Record<string, number>;
  questionFeedback?: Record<string, string>;
  lateDueDeduction?: number;
  lateTimerDeduction?: number;
}


// Teacher with workload information
export interface TeacherWithWorkload {
  id: string;
  firstName: string;
  lastName: string;
  periodCount?: number;  // Periods assigned in current term
  classCount?: number;   // Unique classes teaching
}

export interface TeachingChange {
  classArmId: string;
  subjectId: string;
  teacherId: string | null;
  /** AUTO when the system proposed it (Suggest, Rebalance). */
  origin?: 'MANUAL' | 'AUTO';
}

export type LoadState = 'UNDER' | 'HEALTHY' | 'NEAR_FULL' | 'OVER' | 'OVER_APPROVED';

/** Advisory load analysis of the saved assignments (never blocks anything). */
export interface TeachingLoadAnalysis {
  policy: { max: number; min: number; nearFullPercent: number };
  teachers: {
    teacherId: string;
    planned: number;
    timetabled: number | null;
    min: number;
    max: number;
    state: LoadState;
    excess: number;
    room: number;
  }[];
  moves: {
    classArmId: string;
    className: string;
    subjectId: string;
    subjectName: string;
    periods: number;
    fromTeacherId: string;
    toTeacherId: string;
    overridesManual: boolean;
  }[];
  gaps: {
    subjectId: string;
    subjectName: string;
    shortfall: number;
    unstaffed: number;
    overloadedTeacherIds: string[];
    advice: 'HIRE' | 'PART_TIME' | 'CROSS_TRAIN';
    hires: number;
    crossTrainIds: string[];
  }[];
  summary: {
    over: number;
    overApproved: number;
    nearFull: number;
    under: number;
    healthy: number;
    unstaffedLessons: number;
    timetableDrift: number;
    /** Lessons a week only new staff can cover, and about how many full-time teachers that is. */
    uncoveredLessons: number;
    teachersNeeded: number;
  };
}

export interface TeacherLoadSettings {
  maxPeriodsPerWeek?: number | null;
  minPeriodsPerWeek?: number | null;
  loadNote?: string | null;
  overloadApprovedUpTo?: number | null;
  overloadReason?: string | null;
}

export interface TeachingBoard {
  session: { id: string; name: string } | null;
  defaultCap: number;
  loadPolicy: { max: number; min: number; nearFullPercent: number };
  analysis: TeachingLoadAnalysis;
  levels: { id: string; name: string; arms: { id: string; name: string }[] }[];
  /** Each arm's class teacher (primary: teaches every subject that has no specialist). */
  classTeachers: { classArmId: string; teacherId: string }[];
  plan: { classLevelId: string; subjectId: string; kind: string; periods: number }[];
  subjects: { id: string; name: string; code: string | null; field: string | null }[];
  teachers: {
    id: string;
    name: string;
    photo: string | null;
    /** Effective max and min (own, or the school's). */
    cap: number;
    min: number;
    ownMax: number | null;
    ownMin: number | null;
    loadNote: string | null;
    overloadApprovedUpTo: number | null;
    overloadReason: string | null;
    subjectIds: string[];
  }[];
  assignments: { classArmId: string; subjectId: string; teacherId: string; origin?: 'MANUAL' | 'AUTO' }[];
  blocks?: { id: string; name: string; classLevelId: string; periods: number; options: { subjectId: string; teacherId: string | null }[] }[];
}

export type SubjectPlanKind = 'COMPULSORY' | 'ELECTIVE' | 'TRADE' | 'FAITH' | 'LANGUAGE' | 'OPTIONAL';
export type SubjectPlanStream = 'PRIMARY' | 'JUNIOR' | 'SENIOR';

export interface SubjectPlanCell {
  classLevelId: string;
  subjectId: string;
  kind: SubjectPlanKind;
  periods: number;
  doubles: number;
}

export interface SubjectTrack {
  id: string;
  name: string;
  subjectIds: string[];
}

export interface SubjectTracksData {
  tracks: SubjectTrack[];
  electives: { id: string; name: string; field: string | null; levelIds: string[] }[];
  levels: { id: string; name: string; arms: { id: string; name: string; trackId: string | null; students: number }[]; blocks: OptionBlock[] }[];
}

export interface SubjectChoicesData {
  session: { id: string; name: string };
  level: { id: string; name: string };
  arms: { id: string; name: string; track: SubjectTrack | null }[];
  subjects: { id: string; name: string; kind: string; periods: number }[];
  /** choices null = following the arm's track */
  students: { id: string; name: string; gender: string | null; armId: string; choices: string[] | null }[];
  blocks: OptionBlock[];
  teachers: { id: string; name: string; subjectIds: string[] }[];
}

/** Electives that run at the same time in every arm of a level; each student goes to one option */
export interface OptionBlock {
  id: string;
  name: string;
  periods: number;
  options: { subjectId: string; subjectName: string; teacherId: string | null; teacherName: string | null }[];
}

export interface SubjectPlanChange {
  classLevelId: string;
  subjectId: string;
  kind?: SubjectPlanKind;
  periods?: number;
  doubles?: number;
  remove?: boolean;
}

export interface SubjectPlan {
  week: { days: number; lessonsPerDay: number; lessonSlots: number };
  levels: { id: string; name: string; code: string | null; level: number; stream: SubjectPlanStream | null }[];
  subjects: {
    id: string;
    name: string;
    code: string | null;
    levelStream: string | null;
    isLibrary: boolean;
    field: string | null;
    offerings: { stream: SubjectPlanStream; kind: SubjectPlanKind; periods: number }[] | null;
  }[];
  entries: SubjectPlanCell[];
}

export interface Subject {
  id: string;
  name: string;
  code?: string;
  schoolId: string;
  schoolType?: 'PRIMARY' | 'SECONDARY' | 'TERTIARY';
  classLevelId?: string;
  classLevelName?: string;
  classLevel?: {
    id: string;
    name: string;
  } | null;
  description?: string;
  agoraSubjectId?: string;
  agoraLevelStreams?: string[];
  /** Library field: CORE, SCIENCE, HUMANITIES, BUSINESS, ARTS, LANGUAGE, FAITH, TRADE */
  field?: string;
  levelStream?: 'JUNIOR' | 'SENIOR' | 'ALL';
  isAgoraStandard: boolean;
  category?: string;
  isActive: boolean;
  teachers?: TeacherWithWorkload[];
}

// ============================================
// TEACHER WORKLOAD TYPES
// ============================================

export type WorkloadStatus = 'LOW' | 'NORMAL' | 'HIGH' | 'OVERLOADED';

export interface TeacherWorkload {
  teacherId: string;
  firstName: string;
  lastName: string;
  totalPeriods: number;
  classCount: number;
  subjectCount: number;
  periodsBySubject: Record<string, { name: string; count: number }>;
  periodsByClass: Record<string, { name: string; count: number }>;
  status: WorkloadStatus;
}

export interface WorkloadWarning {
  teacherId: string;
  teacherName: string;
  periodCount: number;
  status: string;
  message: string;
}

export interface UnassignedSubjectWarning {
  subjectId: string;
  subjectName: string;
  message: string;
}

export interface TeacherWorkloadSummary {
  teachers: TeacherWorkload[];
  averagePeriods: number;
  warnings: WorkloadWarning[];
  unassignedSubjects: UnassignedSubjectWarning[];
}

// Teacher's class assignments from timetable (for SECONDARY schools)
export interface TeacherTimetableClassSubject {
  subjectId: string;
  subjectName: string;
  periodCount: number;
}

export interface TeacherTimetableClassAssignment {
  classId: string;
  className: string;
  classLevel: string;
  subjects: TeacherTimetableClassSubject[];
  totalPeriods: number;
}

export interface TeacherTimetableClasses {
  classes: TeacherTimetableClassAssignment[];
  totalPeriods: number;
  totalClasses: number;
  totalSubjects: number;
}

// ============================================
// TIMETABLE GENERATION TYPES
// ============================================

export interface GeneratedPeriodWithTeacher {
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  type: 'LESSON' | 'BREAK' | 'LUNCH' | 'ASSEMBLY';
  subjectId?: string;
  subjectName?: string;
  courseId?: string;
  courseName?: string;
  teacherId?: string;
  teacherName?: string;
  hasTeacherWarning?: boolean;
  warningMessage?: string;
}

export interface CurateTimetablePreview {
  classLabel: string;
  schoolType: 'PRIMARY' | 'SECONDARY' | 'TERTIARY';
  classId?: string;
  classArmId?: string;
  classLevelId?: string;
  termId: string;
  hasExistingTimetable: boolean;
  periodCount: number;
  primaryClassTeacher: { id: string; name: string } | null;
  subjects: Array<{ id: string; name: string; teacherCount: number }>;
  subjectsWithoutTeachers: Array<{ id: string; name: string }>;
  periods: GeneratedPeriodWithTeacher[];
  analysis: {
    totalPeriods: number;
    assignedWithTeacher: number;
    unassignedTeacher: number;
    freePeriods: number;
    subjectsUsed: number;
    teachersInvolved: number;
    teacherAssignments: Array<{
      teacherId: string;
      teacherName: string;
      subjectId: string;
      subjectName: string;
      periodCount: number;
      totalLoad: number;
      status: 'LOW' | 'NORMAL' | 'HIGH' | 'OVERLOADED';
    }>;
    subjectsWithoutTeachers: Array<{ id: string; name: string; periodCount: number }>;
    warnings: string[];
  };
}

export interface TimetableGenerationStats {
  totalPeriods: number;
  assignedPeriods: number;
  unassignedPeriods: number;
  subjectsUsed: number;
  teachersInvolved: number;
}

export interface SubjectWithoutTeacher {
  subjectId: string;
  subjectName: string;
  periodCount: number;
}

export interface TeacherAssignmentSummary {
  teacherId: string;
  teacherName: string;
  subjectId: string;
  subjectName: string;
  periodCount: number;
}

// Class-Subject-Teacher Assignment Types (for SECONDARY schools)
export interface SubjectClassAssignments {
  subjectId: string;
  subjectName: string;
  schoolType: string;
  classArms: Array<{
    id: string;
    name: string;
    classLevelId: string;
    classLevelName: string;
    fullName: string;
  }>;
  assignments: Record<string, {
    assignmentId: string;
    teacherId: string;
    teacherName: string;
  }>;
  competentTeachers: Array<{
    id: string;
    firstName: string;
    lastName: string;
  }>;
}

export interface ClassAssignmentEntry {
  classArmId: string;
  teacherId?: string | null;
}

export interface BulkClassSubjectAssignment {
  sessionId?: string;
  assignments: ClassAssignmentEntry[];
}

export interface CreateSubjectDto {
  name: string;
  code?: string;
  schoolType?: 'PRIMARY' | 'SECONDARY' | 'TERTIARY';
  classLevelId?: string | null;
  description?: string;
  agoraSubjectId?: string;
  levelStream?: 'JUNIOR' | 'SENIOR' | 'ALL';
  category?: string;
  isAgoraStandard?: boolean;
  assignments?: ClassAssignmentEntry[];
}

export interface UpdateSubjectDto {
  name?: string;
  code?: string;
  schoolType?: 'PRIMARY' | 'SECONDARY' | 'TERTIARY';
  classLevelId?: string | null;
  description?: string;
  agoraSubjectId?: string;
  levelStream?: 'JUNIOR' | 'SENIOR' | 'ALL';
  category?: string;
  isAgoraStandard?: boolean;
  isActive?: boolean;
  assignments?: ClassAssignmentEntry[];
}

export interface Room {
  id: string;
  name: string;
  code?: string;
  capacity?: number;
  roomType?: string;
  schoolId: string;
  isActive: boolean;
}

// Faculty & Department types (Tertiary)
export interface Faculty {
  id: string;
  name: string;
  code: string;
  description?: string;
  imageUrl?: string;
  schoolId: string;
  deanId?: string;
  deanName?: string;
  isActive: boolean;
  departmentsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFacultyDto {
  name: string;
  code: string;
  description?: string;
  imageUrl?: string;
  deanId?: string;
}

export interface UpdateFacultyDto {
  name?: string;
  code?: string;
  description?: string;
  imageUrl?: string;
  deanId?: string;
  isActive?: boolean;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description?: string;
  imageUrl?: string;
  schoolId: string;
  facultyId?: string;
  facultyName?: string;
  isActive: boolean;
  levelsCount: number;
  studentsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDepartmentDto {
  name: string;
  code: string;
  description?: string;
  imageUrl?: string;
  facultyId: string;
}

export interface UpdateDepartmentDto {
  name?: string;
  code?: string;
  description?: string;
  imageUrl?: string;
  facultyId?: string;
  isActive?: boolean;
}

export interface GenerateLevelsDto {
  levelCount?: number;
}

export interface DepartmentLevel {
  id: string;
  name: string;
  academicYear?: string;
  studentsCount: number;
  isActive: boolean;
  createdAt: string;
}

// Level Detail Types (Tertiary)
export interface LevelDetail {
  id: string;
  name: string;
  academicYear: string;
  isActive: boolean;
  departmentId: string;
  departmentName: string;
  departmentCode: string;
  facultyId?: string;
  facultyName?: string;
  studentsCount: number;
  coursesCount: number;
  createdAt: string;
}

export interface LevelStudent {
  id: string;
  uid: string;
  firstName: string;
  lastName: string;
  middleName?: string;
  profileImage?: string;
  enrollmentId: string;
  enrollmentDate: string;
  classLevel: string;
  academicYear: string;
  user?: {
    id: string;
    email?: string;
    phone?: string;
    accountStatus: string;
  };
}

export interface LevelCourse {
  id: string;
  name: string;
  code?: string;
  description?: string;
  creditUnits?: number;
  isCore?: boolean;
  teachers: Array<{ id: string; name: string }>;
}

export interface LevelCurriculum {
  id: string;
  subject?: string;
  academicYear: string;
  teacher?: string;
  teacherId?: string;
  itemsCount: number;
  items: any[];
  createdAt: string;
}

export interface LevelResource {
  id: string;
  name: string;
  fileName: string;
  filePath: string;
  fileSize: number;
  mimeType: string;
  fileType: string;
  description?: string;
  uploadedBy?: string;
  createdAt: string;
}

export interface CreateClassArmDto {
  name: string;
  capacity?: number;
  classLevelId: string;
}


export interface CreateRoomDto {
  name: string;
  code?: string;
  capacity?: number;
  roomType?: string;
}

export type CalendarEventType = 'ACADEMIC' | 'EVENT' | 'EXAM' | 'MEETING' | 'HOLIDAY';

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  startDate: string;
  endDate: string;
  type: CalendarEventType;
  location?: string;
  roomId?: string;
  roomName?: string;
  schoolId: string;
  createdBy?: string;
  isAllDay: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEventDto {
  title: string;
  description?: string;
  startDate: string;
  endDate: string;
  type: CalendarEventType;
  location?: string;
  roomId?: string;
  isAllDay?: boolean;
  schoolType?: 'PRIMARY' | 'SECONDARY' | 'TERTIARY';
}

// RTK Query endpoints for school admin
export interface ReassignStudentDto {
  targetClassLevel: string;
  academicYear: string;
  targetClassId?: string;
  targetClassArmId?: string;
  reason?: string;
}

export interface BackupStatus {
  isConnected: boolean;
  lastBackupAt: string | null;
  lastBackupStatus: 'SUCCESS' | 'FAILED' | null;
}

export interface OAuthUrlResponse {
  authUrl: string;
}

export const schoolAdminApi = apiSlice.injectEndpoints({
  overrideExisting: true,
  endpoints: (builder) => ({
    // Get my school (for school admin)
    getMySchool: builder.query<ResponseDto<School>, void>({
      // The shell blocks on this call. A hung socket has no deadline of its
      // own, so bound it and fail fast rather than spinning on every screen.
      query: () => ({ url: '/school-admin/school', timeout: 15000 }),
      extraOptions: { maxRetries: 1 },
      providesTags: ['School'],
    }),
    uploadSchoolLogo: builder.mutation<ResponseDto<School>, { file: File }>({
      queryFn: async ({ file }, _api, _extraOptions, baseQuery) => {
        const state = _api.getState() as { auth: { token?: string | null } };
        const token = state.auth.token;

        if (!token) {
          return { error: { status: 'CUSTOM_ERROR', error: 'Not authenticated' } };
        }

        const formData = new FormData();
        formData.append('logo', file);

        // Get base URL - use the same as apiSlice
        const envUrl = typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL;
        const baseUrl = envUrl || 'http://localhost:4000';

        try {
          const response = await fetch(`${baseUrl}/school-admin/school/logo`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              // Don't set Content-Type - let browser set it with boundary for FormData
            },
            body: formData,
          });

          if (!response.ok) {
            const error = await response.json().catch(() => ({ message: 'Upload failed' }));
            return { error: { status: response.status, data: error } };
          }

          const data = await response.json();
          return { data };
        } catch (error: any) {
          return { error: { status: 'FETCH_ERROR', error: error.message } };
        }
      },
      invalidatesTags: ['School'],
    }),
    // Update my school information (for school admins to update their own school)
    updateMySchool: builder.mutation<ResponseDto<School>, { data: Partial<School>; token?: string }>({
      query: ({ data, token }) => {
        const queryParams = new URLSearchParams();
        if (token) queryParams.append('token', token);
        const queryString = queryParams.toString();
        return {
          url: `/school-admin/school${queryString ? `?${queryString}` : ''}`,
          method: 'PATCH',
          body: data,
        };
      },
      invalidatesTags: ['School'],
    }),
    scheduleSchoolClose: builder.mutation<ResponseDto<School>, { reason: string }>({
      query: (body) => ({
        url: '/school-admin/school/close',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['School'],
    }),
    cancelSchoolClose: builder.mutation<ResponseDto<School>, void>({
      query: () => ({
        url: '/school-admin/school/close/cancel',
        method: 'POST',
      }),
      invalidatesTags: ['School'],
    }),
    reactivateMySchool: builder.mutation<ResponseDto<School>, void>({
      query: () => ({
        url: '/school-admin/school/reactivate',
        method: 'POST',
      }),
      invalidatesTags: ['School'],
    }),
    getClosureTac: builder.mutation<ResponseDto<{ tac: string; status: string; kind: string }>, void>({
      query: () => ({
        url: '/students/me/closure-tac',
        method: 'POST',
      }),
    }),
    switchStudentSchool: builder.mutation<ResponseDto<any>, { schoolId: string }>({
      query: (body) => ({
        url: '/auth/switch-school',
        method: 'POST',
        body,
      }),
    }),
    // Request edit token for sensitive changes
    requestEditToken: builder.mutation<ResponseDto<{ message: string }>, Partial<School>>({
      query: (changes) => ({
        url: '/school-admin/school/request-edit-token',
        method: 'POST',
        body: changes,
      }),
    }),
    // Verify edit token (POST to avoid token exposure in URL)
    verifyEditToken: builder.mutation<ResponseDto<{ changes: Partial<School>; school: School }>, string>({
      query: (token) => ({
        url: `/school-admin/school/verify-edit-token`,
        method: 'POST',
        body: { token },
      }),
    }),
    // Get school admin dashboard
    getSchoolAdminDashboard: builder.query<ResponseDto<SchoolDashboard>, string | undefined>({
      query: (schoolType) => {
        const queryParams = new URLSearchParams();
        if (schoolType) queryParams.append('schoolType', schoolType);
        const queryString = queryParams.toString();
        return `/school-admin/dashboard${queryString ? `?${queryString}` : ''}`;
      },
      serializeQueryArgs: ({ queryArgs, endpointName }) => `${endpointName}(${queryArgs || 'all'})`,
      keepUnusedDataFor: 120,
      providesTags: ['School'],
    }),
    getSchoolAdminDashboardCharts: builder.query<ResponseDto<SchoolDashboardCharts>, string | undefined>({
      query: (schoolType) => {
        const queryParams = new URLSearchParams();
        if (schoolType) queryParams.append('schoolType', schoolType);
        const queryString = queryParams.toString();
        return `/school-admin/dashboard/charts${queryString ? `?${queryString}` : ''}`;
      },
      serializeQueryArgs: ({ queryArgs, endpointName }) => `${endpointName}(${queryArgs || 'all'})`,
      keepUnusedDataFor: 120,
      providesTags: ['School'],
    }),
    getSetupProgress: builder.query<ResponseDto<SchoolSetupProgress>, string | undefined>({
      query: (schoolType) => {
        const queryParams = new URLSearchParams();
        if (schoolType) queryParams.append('schoolType', schoolType);
        const queryString = queryParams.toString();
        return `/school-admin/setup-progress${queryString ? `?${queryString}` : ''}`;
      },
      serializeQueryArgs: ({ queryArgs, endpointName }) => `${endpointName}(${queryArgs || 'all'})`,
      keepUnusedDataFor: 120,
      providesTags: ['School', 'Timetable', 'Subject', 'Class', 'Curriculum'],
    }),
    // Get staff list with pagination, search, and filtering
    getStaffList: builder.query<ResponseDto<StaffListResponse>, GetStaffListParams>({
      query: (params) => {
        const queryParams = new URLSearchParams();
        if (params.page) queryParams.append('page', params.page.toString());
        if (params.limit) queryParams.append('limit', params.limit.toString());
        if (params.search) queryParams.append('search', params.search);
        if (params.role) queryParams.append('role', params.role);
        if (params.schoolType) queryParams.append('schoolType', params.schoolType);
        if (params.status) queryParams.append('status', params.status);
        const queryString = queryParams.toString();
        return `/school-admin/staff${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: ['School'],
    }),
    // Get single staff member by ID
    getStaffMember: builder.query<ResponseDto<StaffListItem & { type: 'teacher' | 'admin' }>, { schoolId: string; staffId: string }>({
      query: ({ schoolId, staffId }) => `/schools/${schoolId}/staff/${staffId}`,
      providesTags: (result, error, { staffId }) => [{ type: 'School' as const, id: staffId }],
    }),

    // Delete an administrator
    deleteAdmin: builder.mutation<ResponseDto<void>, { schoolId: string; adminId: string }>({
      query: ({ schoolId, adminId }) => ({
        url: `/schools/${schoolId}/admins/${adminId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['School'],
    }),

    // Delete a teacher
    deleteTeacher: builder.mutation<ResponseDto<void>, { schoolId: string; teacherId: string }>({
      query: ({ schoolId, teacherId }) => ({
        url: `/schools/${schoolId}/teachers/${teacherId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['School'],
    }),

    // =====================
    // Teacher Subject Competencies
    // =====================

    // Get subjects a teacher is qualified to teach
    getTeacherSubjects: builder.query<ResponseDto<TeacherSubject[]>, { schoolId: string; teacherId: string }>({
      query: ({ schoolId, teacherId }) => `/schools/${schoolId}/teachers/${teacherId}/subjects`,
      providesTags: (result, error, { teacherId }) => [
        { type: 'TeacherSubject' as const, id: teacherId },
        'School',
      ],
    }),

    // Get teacher with all subjects and assignment totals
    getTeacherWithSubjects: builder.query<ResponseDto<TeacherWithSubjects>, { schoolId: string; teacherId: string }>({
      query: ({ schoolId, teacherId }) => `/schools/${schoolId}/teachers/${teacherId}/subjects/details`,
      providesTags: (result, error, { teacherId }) => [
        { type: 'TeacherSubject' as const, id: teacherId },
        'School',
      ],
    }),

    // Update all subjects a teacher can teach (replaces existing)
    updateTeacherSubjects: builder.mutation<ResponseDto<TeacherSubject[]>, { schoolId: string; teacherId: string; subjectIds: string[] }>({
      query: ({ schoolId, teacherId, subjectIds }) => ({
        url: `/schools/${schoolId}/teachers/${teacherId}/subjects`,
        method: 'PUT',
        body: { subjectIds },
      }),
      invalidatesTags: (result, error, { teacherId }) => [
        { type: 'TeacherSubject' as const, id: teacherId },
        { type: 'School' as const, id: teacherId },
        'School',
      ],
    }),

    // Add a single subject to teacher's competencies
    addTeacherSubject: builder.mutation<ResponseDto<TeacherSubject>, { schoolId: string; teacherId: string; subjectId: string }>({
      query: ({ schoolId, teacherId, subjectId }) => ({
        url: `/schools/${schoolId}/teachers/${teacherId}/subjects`,
        method: 'POST',
        body: { subjectId },
      }),
      invalidatesTags: (result, error, { teacherId }) => [
        { type: 'TeacherSubject' as const, id: teacherId },
        { type: 'School' as const, id: teacherId },
        'School',
      ],
    }),

    // Remove a subject from teacher's competencies
    removeTeacherSubject: builder.mutation<ResponseDto<void>, { schoolId: string; teacherId: string; subjectId: string }>({
      query: ({ schoolId, teacherId, subjectId }) => ({
        url: `/schools/${schoolId}/teachers/${teacherId}/subjects/${subjectId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (result, error, { teacherId }) => [
        { type: 'TeacherSubject' as const, id: teacherId },
        { type: 'School' as const, id: teacherId },
        'School',
      ],
    }),

    // Get subjects a teacher can be assigned to for a specific class
    getAssignableSubjects: builder.query<ResponseDto<AssignableSubject[]>, { schoolId: string; teacherId: string; classId: string }>({
      query: ({ schoolId, teacherId, classId }) =>
        `/schools/${schoolId}/teachers/${teacherId}/assignable-subjects?classId=${classId}`,
      providesTags: (result, error, { teacherId, classId }) => [
        { type: 'TeacherSubject' as const, id: teacherId },
        { type: 'Class' as const, id: classId },
      ],
    }),

    // Get all classes/courses for a school
    getClasses: builder.query<
      ResponseDto<Class[]>,
      { schoolId: string; academicYear?: string; type?: 'PRIMARY' | 'SECONDARY' | 'TERTIARY'; teacherId?: string }
    >({
      query: ({ schoolId, academicYear, type, teacherId }) => {
        const queryParams = new URLSearchParams();
        if (academicYear) queryParams.append('academicYear', academicYear);
        if (type) queryParams.append('type', type);
        if (teacherId) queryParams.append('teacherId', teacherId);
        const queryString = queryParams.toString();
        // The classes screen renders nothing until this lands, so give it a
        // deadline — the page has an error state, but no way out of a hang.
        return {
          url: `/schools/${schoolId}/classes${queryString ? `?${queryString}` : ''}`,
          timeout: 20000,
        };
      },
      providesTags: (result) =>
        result
          ? [
            ...result.data.map(({ id }) => ({ type: 'Class' as const, id })),
            { type: 'Class', id: 'LIST' },
            'School',
          ]
          : [{ type: 'Class', id: 'LIST' }, 'School'],
      keepUnusedDataFor: 300,
    }),
    // Get a single class by ID
    getClassById: builder.query<ResponseDto<Class>, { schoolId: string; classId: string }>({
      query: ({ schoolId, classId }) => `/schools/${schoolId}/classes/${classId}`,
      providesTags: (result, error, { schoolId, classId }) => [
        { type: 'Class', id: classId },
        { type: 'School', id: schoolId },
      ],
      keepUnusedDataFor: 300,
    }),

    // Scheme of Work endpoints
    getSchemeOfWorkForClass: builder.query<
      ResponseDto<SchemeOfWork | null>,
      { schoolId: string; classId: string; subjectId?: string; termId?: string }
    >({
      query: ({ schoolId, classId, subjectId, termId }) => {
        const params = new URLSearchParams();
        if (subjectId) params.append('subjectId', subjectId);
        if (termId) params.append('termId', termId);
        const qs = params.toString();
        return `/schools/${schoolId}/scheme-of-work/class/${classId}${qs ? `?${qs}` : ''}`;
      },
      providesTags: (result, error, { classId }) => [{ type: 'SchemeOfWork' as const, id: classId }],
    }),
    updateSchemeOfWorkWeek: builder.mutation<ResponseDto<SchemeOfWorkWeek>, { schoolId: string, weekId: string, data: UpdateSchemeOfWorkWeekDto }>({
      query: ({ schoolId, weekId, data }) => ({
        url: `/schools/${schoolId}/scheme-of-work/week/${weekId}`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: ['SchemeOfWork'],
    }),
    uploadSchemeOfWorkLessonNote: builder.mutation<
      ResponseDto<SchemeOfWorkWeek>,
      { schoolId: string; weekId: string; file: File }
    >({
      query: ({ schoolId, weekId, file }) => {
        const formData = new FormData();
        formData.append('file', file);
        return {
          url: `/schools/${schoolId}/scheme-of-work/week/${weekId}/lesson-note`,
          method: 'POST',
          body: formData,
        };
      },
      invalidatesTags: ['SchemeOfWork'],
    }),

    // Create a new class
    createClass: builder.mutation<ResponseDto<Class>, { schoolId: string; classData: CreateClassDto }>({
      query: ({ schoolId, classData }) => ({
        url: `/schools/${schoolId}/classes`,
        method: 'POST',
        body: classData,
      }),
      invalidatesTags: [{ type: 'Class', id: 'LIST' }, 'School'],
    }),
    // Update a class
    updateClass: builder.mutation<ResponseDto<Class>, { schoolId: string; classId: string; classData: Partial<CreateClassDto> }>({
      query: ({ schoolId, classId, classData }) => ({
        url: `/schools/${schoolId}/classes/${classId}`,
        method: 'PATCH',
        body: classData,
      }),
      invalidatesTags: (result, error, { classId }) => [
        { type: 'Class', id: classId },
        { type: 'Class', id: 'LIST' },
        'School',
      ],
    }),
    // Delete a class
    // What removing a class arm would affect, asked before the confirm dialog shows its choices.
    getClassRemovalCheck: builder.query<ResponseDto<ClassRemovalCheck>, { schoolId: string; classId: string }>({
      query: ({ schoolId, classId }) => `/schools/${schoolId}/classes/${classId}/removal-check`,
      keepUnusedDataFor: 0,
    }),
    deleteClass: builder.mutation<ResponseDto<void>, { schoolId: string; classId: string; forceDelete?: boolean; moveTo?: string }>({
      query: ({ schoolId, classId, forceDelete, moveTo }) => {
        const q = new URLSearchParams();
        if (forceDelete) q.set('force', 'true');
        if (moveTo) q.set('moveTo', moveTo);
        const qs = q.toString();
        return { url: `/schools/${schoolId}/classes/${classId}${qs ? `?${qs}` : ''}`, method: 'DELETE' };
      },
      invalidatesTags: [
        { type: 'Class', id: 'LIST' },
        'School',
        'Student', // Also invalidate students since their enrollment may have changed
      ],
    }),
    // Assign a teacher to a class
    assignTeacherToClass: builder.mutation<ResponseDto<Class>, { schoolId: string; classId: string; assignment: AssignTeacherToClassDto }>({
      query: ({ schoolId, classId, assignment }) => ({
        url: `/schools/${schoolId}/classes/${classId}/teachers`,
        method: 'POST',
        body: assignment,
      }),
      invalidatesTags: (result, error, { classId }) => [{ type: 'Class', id: classId }, 'School'],
    }),
    // Remove a teacher from a class
    removeTeacherFromClass: builder.mutation<ResponseDto<void>, { schoolId: string; classId: string; teacherId: string; subject?: string }>({
      query: ({ schoolId, classId, teacherId, subject }) => {
        const queryParams = new URLSearchParams();
        if (subject) queryParams.append('subject', subject);
        const queryString = queryParams.toString();
        return {
          url: `/schools/${schoolId}/classes/${classId}/teachers/${teacherId}${queryString ? `?${queryString}` : ''}`,
          method: 'DELETE',
        };
      },
      invalidatesTags: (result, error, { classId }) => [{ type: 'Class', id: classId }, 'School'],
    }),
    // Session Management
    getTerms: builder.query<ResponseDto<{ items: Term[] }>, { schoolId: string }>({
      query: ({ schoolId }) => `/schools/${schoolId}/sessions`,
      transformResponse: (response: ResponseDto<AcademicSession[]>) => {
        const allTerms = response.data?.flatMap(session => session.terms) || [];
        return {
          ...response,
          data: {
            items: allTerms
          }
        } as ResponseDto<{ items: Term[] }>;
      },
      providesTags: ['Session'],
    }),
    getSessions: builder.query<ResponseDto<AcademicSession[]>, { schoolId: string; schoolType?: string }>({
      query: ({ schoolId, schoolType }) => {
        const queryParams = new URLSearchParams();
        if (schoolType) queryParams.append('schoolType', schoolType);
        const queryString = queryParams.toString();
        return `/schools/${schoolId}/sessions${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: ['Session'],
    }),
    // School year page: every section's latest session and terms in one request
    getYearOverview: builder.query<ResponseDto<{ sections: YearSection[] }>, { schoolId: string }>({
      query: ({ schoolId }) => `/schools/${schoolId}/sessions/overview`,
      providesTags: ['Session'],
    }),
    getPromotionPreview: builder.query<ResponseDto<PromotionPreview>, { schoolId: string; schoolType: string; name: string }>({
      query: ({ schoolId, schoolType, name }) =>
        `/schools/${schoolId}/sessions/promotion-preview?schoolType=${encodeURIComponent(schoolType)}&name=${encodeURIComponent(name)}`,
      providesTags: ['Session'],
      keepUnusedDataFor: 30,
    }),
    getActiveSession: builder.query<ResponseDto<ActiveSession>, { schoolId: string; schoolType?: string }>({
      query: ({ schoolId, schoolType }) => {
        const queryParams = new URLSearchParams();
        if (schoolType) queryParams.append('schoolType', schoolType);
        const queryString = queryParams.toString();
        return `/schools/${schoolId}/sessions/active${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: ['Session'],
    }),
    updateSessionDates: builder.mutation<
      ResponseDto<AcademicSession>,
      { schoolId: string; sessionId: string; data: UpdateSessionDatesDto }
    >({
      query: ({ schoolId, sessionId, data }) => ({
        url: `/schools/${schoolId}/sessions/${sessionId}/dates`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: ['Session', 'School'],
    }),
    createTerm: builder.mutation<ResponseDto<Term>, { schoolId: string; sessionId: string; data: CreateTermDto }>({
      query: ({ schoolId, sessionId, data }) => ({
        url: `/schools/${schoolId}/sessions/${sessionId}/terms`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Session'],
    }),
    startNewTerm: builder.mutation<ResponseDto<StartTermResponse>, { schoolId: string; data: StartTermDto }>({
      query: ({ schoolId, data }) => ({
        url: `/schools/${schoolId}/sessions/start-term`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Session', 'School'],
    }),
    migrateStudents: builder.mutation<ResponseDto<{ migratedCount: number }>, { schoolId: string; data: MigrateStudentsDto }>({
      query: ({ schoolId, data }) => ({
        url: `/schools/${schoolId}/sessions/migrate-students`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Session', 'School'],
    }),
    endTerm: builder.mutation<ResponseDto<{ term: Term }>, { schoolId: string; schoolType?: string; undoHours?: number }>({
      query: ({ schoolId, schoolType, undoHours }) => {
        const queryParams = new URLSearchParams();
        if (schoolType) queryParams.append('schoolType', schoolType);
        if (undoHours) queryParams.append('undoHours', String(undoHours));
        const queryString = queryParams.toString();
        return {
          url: `/schools/${schoolId}/sessions/end-term${queryString ? `?${queryString}` : ''}`,
          method: 'POST',
        };
      },
      invalidatesTags: ['Session', 'School'],
    }),
    cancelTermEnding: builder.mutation<ResponseDto<{ term: Term }>, { schoolId: string; termId: string }>({
      query: ({ schoolId, termId }) => ({
        url: `/schools/${schoolId}/sessions/cancel-term-ending`,
        method: 'POST',
        body: { termId },
      }),
      invalidatesTags: ['Session', 'School'],
    }),
    reactivateTerm: builder.mutation<ResponseDto<{ term: Term }>, { schoolId: string; termId: string; schoolType?: string }>({
      query: ({ schoolId, termId, schoolType }) => ({
        url: `/schools/${schoolId}/sessions/reactivate-term`,
        method: 'POST',
        body: { termId, schoolType },
      }),
      invalidatesTags: ['Session', 'School'],
    }),
    endSession: builder.mutation<ResponseDto<{ session: AcademicSession }>, { schoolId: string; schoolType?: string }>({
      query: ({ schoolId, schoolType }) => {
        const queryParams = new URLSearchParams();
        if (schoolType) queryParams.append('schoolType', schoolType);
        const queryString = queryParams.toString();
        return {
          url: `/schools/${schoolId}/sessions/end-session${queryString ? `?${queryString}` : ''}`,
          method: 'POST',
        };
      },
      invalidatesTags: ['Session', 'School'],
    }),
    updateTermDates: builder.mutation<
      ResponseDto<Term>,
      { schoolId: string; sessionId: string; termId: string; data: UpdateTermDatesDto }
    >({
      query: ({ schoolId, sessionId, termId, data }) => ({
        url: `/schools/${schoolId}/sessions/${sessionId}/terms/${termId}`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: ['Session', 'School'],
    }),
    // Timetable Management
    getTimetableForClassArm: builder.query<ResponseDto<TimetablePeriod[]>, { schoolId: string; classArmId: string; termId: string }>({
      query: ({ schoolId, classArmId, termId }) => {
        const queryParams = new URLSearchParams();
        queryParams.append('termId', termId);
        return `/schools/${schoolId}/timetable/class-arm/${classArmId}?${queryParams.toString()}`;
      },
      providesTags: (result, error, { classArmId }) => [{ type: 'Timetable', id: classArmId }],
    }),
    getTimetableForTeacher: builder.query<
      ResponseDto<TimetablePeriod[]>,
      { schoolId: string; teacherId: string; termId: string }
    >({
      query: ({ schoolId, teacherId, termId }) => {
        const queryParams = new URLSearchParams();
        queryParams.append('termId', termId);
        return `/schools/${schoolId}/timetable/teacher/${teacherId}?${queryParams.toString()}`;
      },
      providesTags: (result, error, { teacherId, termId }) => [
        { type: 'Timetable' as const, id: `teacher-${teacherId}` },
        { type: 'Timetable' as const, id: `teacher-${teacherId}-${termId}` },
      ],
    }),
    getPublishedExamTimetable: builder.query<
      ResponseDto<ExamTimetableSlot[]>,
      { schoolId: string; termId: string }
    >({
      query: ({ schoolId, termId }) =>
        `/schools/${schoolId}/exam-timetable/published?termId=${termId}`,
      providesTags: (result, error, { termId }) => [{ type: 'Timetable', id: `exam-${termId}` }],
    }),
    getExamTimetable: builder.query<
      ResponseDto<ExamTimetableSlot[]>,
      { schoolId: string; termId: string }
    >({
      query: ({ schoolId, termId }) =>
        `/schools/${schoolId}/exam-timetable?termId=${termId}`,
      providesTags: (result, error, { termId }) => [
        { type: 'Timetable', id: `exam-admin-${termId}` },
      ],
    }),
    createExamTimetableSlot: builder.mutation<
      ResponseDto<ExamTimetableSlot>,
      { schoolId: string } & CreateExamTimetableSlotDto
    >({
      query: ({ schoolId, ...body }) => ({
        url: `/schools/${schoolId}/exam-timetable/slots`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (result, error, { termId }) => [
        { type: 'Timetable', id: `exam-admin-${termId}` },
        { type: 'Timetable', id: `exam-${termId}` },
      ],
    }),
    updateExamTimetableSlot: builder.mutation<
      ResponseDto<ExamTimetableSlot>,
      { schoolId: string; slotId: string; termId: string; data: UpdateExamTimetableSlotDto }
    >({
      query: ({ schoolId, slotId, data }) => ({
        url: `/schools/${schoolId}/exam-timetable/slots/${slotId}`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { termId }) => [
        { type: 'Timetable', id: `exam-admin-${termId}` },
        { type: 'Timetable', id: `exam-${termId}` },
      ],
    }),
    deleteExamTimetableSlot: builder.mutation<
      ResponseDto<null>,
      { schoolId: string; slotId: string; termId: string }
    >({
      query: ({ schoolId, slotId }) => ({
        url: `/schools/${schoolId}/exam-timetable/slots/${slotId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (result, error, { termId }) => [
        { type: 'Timetable', id: `exam-admin-${termId}` },
        { type: 'Timetable', id: `exam-${termId}` },
      ],
    }),
    publishExamTimetable: builder.mutation<
      ResponseDto<{ termId: string; examTimetablePublishedAt: string; slotCount: number }>,
      { schoolId: string; termId: string }
    >({
      query: ({ schoolId, termId }) => ({
        url: `/schools/${schoolId}/exam-timetable/publish`,
        method: 'POST',
        body: { termId },
      }),
      invalidatesTags: (result, error, { termId }) => [
        { type: 'Timetable', id: `exam-admin-${termId}` },
        { type: 'Timetable', id: `exam-${termId}` },
        'Session',
      ],
    }),
    unpublishExamTimetable: builder.mutation<
      ResponseDto<{ termId: string; examTimetablePublishedAt: string | null }>,
      { schoolId: string; termId: string }
    >({
      query: ({ schoolId, termId }) => ({
        url: `/schools/${schoolId}/exam-timetable/unpublish`,
        method: 'POST',
        body: { termId },
      }),
      invalidatesTags: (result, error, { termId }) => [
        { type: 'Timetable', id: `exam-admin-${termId}` },
        { type: 'Timetable', id: `exam-${termId}` },
        'Session',
      ],
    }),
    getMyStudentExamTimetable: builder.query<
      ResponseDto<ExamTimetableSlot[]>,
      { termId?: string }
    >({
      query: ({ termId }) => {
        const queryParams = new URLSearchParams();
        if (termId) queryParams.append('termId', termId);
        const qs = queryParams.toString();
        return `/students/me/exam-timetable${qs ? `?${qs}` : ''}`;
      },
      providesTags: ['Student', 'Timetable'],
    }),
    getTimetableForClass: builder.query<ResponseDto<TimetablePeriod[]>, { schoolId: string; classId: string; termId: string }>({
      query: ({ schoolId, classId, termId }) => {
        const queryParams = new URLSearchParams();
        queryParams.append('termId', termId);
        return `/schools/${schoolId}/timetable/class/${classId}?${queryParams.toString()}`;
      },
      providesTags: (result, error, { classId, termId }) => [
        { type: 'Timetable', id: classId },
        { type: 'Timetable', id: `${classId}-${termId}` },
      ],
      keepUnusedDataFor: 300,
    }),
    getTimetableForStudent: builder.query<ResponseDto<TimetablePeriod[]>, { schoolId: string; studentId: string; termId: string }>({
      query: ({ schoolId, studentId, termId }) => {
        const queryParams = new URLSearchParams();
        queryParams.append('termId', termId);
        return `/schools/${schoolId}/timetable/student/${studentId}?${queryParams.toString()}`;
      },
      providesTags: (result, error, { studentId, termId }) => [
        { type: 'Timetable', id: `student-${studentId}` },
        { type: 'Timetable', id: `student-${studentId}-${termId}` },
      ],
    }),
    getTimetablesForSchoolType: builder.query<ResponseDto<Record<string, TimetablePeriod[]>>, { schoolId: string; schoolType?: 'PRIMARY' | 'SECONDARY' | 'TERTIARY'; termId?: string }>({
      query: ({ schoolId, schoolType, termId }) => {
        const queryParams = new URLSearchParams();
        if (schoolType) queryParams.append('schoolType', schoolType);
        if (termId) queryParams.append('termId', termId);
        const queryString = queryParams.toString();
        return `/schools/${schoolId}/timetable/timetables${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: ['Timetable'],
    }),
    createTimetablePeriod: builder.mutation<ResponseDto<TimetablePeriod>, { schoolId: string; data: CreateTimetablePeriodDto }>({
      query: ({ schoolId, data }) => ({
        url: `/schools/${schoolId}/timetable/periods`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { data }) => [
        'Timetable', // Invalidate all timetable queries
        // Invalidate specific class timetable if classId is provided
        ...(data.classId ? [{ type: 'Timetable' as const, id: data.classId }, { type: 'Timetable' as const, id: `${data.classId}-${data.termId}` }] : []),
        // Invalidate teacher timetables (will be handled by general 'Timetable' tag)
      ],
    }),
    updateTimetablePeriod: builder.mutation<ResponseDto<TimetablePeriod>, { schoolId: string; periodId: string; data: Partial<CreateTimetablePeriodDto> }>({
      query: ({ schoolId, periodId, data }) => ({
        url: `/schools/${schoolId}/timetable/periods/${periodId}`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { data }) => [
        'Timetable', // Invalidate all timetable queries (including teacher timetables)
        { type: 'Timetable', id: 'LIST' },
        // Invalidate specific class timetable if classId is in the update
        ...(data.classId ? [{ type: 'Timetable' as const, id: data.classId }, { type: 'Timetable' as const, id: `${data.classId}-${data.termId}` }] : []),
        // If teacherId is updated, we should invalidate that teacher's timetable
        // But since we're invalidating 'Timetable' globally, all teacher queries will refetch
      ],
    }),
    deleteTimetablePeriod: builder.mutation<ResponseDto<void>, { schoolId: string; periodId: string }>({
      query: ({ schoolId, periodId }) => ({
        url: `/schools/${schoolId}/timetable/periods/${periodId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Timetable'], // Invalidate all timetable queries
    }),
    deleteTimetableForClass: builder.mutation<ResponseDto<void>, { schoolId: string; classId: string; termId: string }>({
      query: ({ schoolId, classId, termId }) => {
        const queryParams = new URLSearchParams();
        queryParams.append('termId', termId);
        return {
          url: `/schools/${schoolId}/timetable/class/${classId}?${queryParams.toString()}`,
          method: 'DELETE',
        };
      },
      invalidatesTags: ['Timetable', 'Class'],
    }),
    createMasterSchedule: builder.mutation<ResponseDto<{ created: number; skipped: number }>, { schoolId: string; data: CreateMasterScheduleDto }>({
      query: ({ schoolId, data }) => ({
        url: `/schools/${schoolId}/timetable/master-schedule`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { data }) => [
        'Timetable',
        'ClassArm',
        // Invalidate all timetable queries for the term
        { type: 'Timetable', id: 'LIST' },
      ],
    }),
    replaceTimetable: builder.mutation<
      ResponseDto<{ replaced: number }>,
      {
        schoolId: string;
        classId: string;
        data: {
          termId: string;
          classId?: string;
          classArmId?: string;
          notify?: boolean;
          periods: Array<{
            dayOfWeek: DayOfWeek;
            startTime: string;
            endTime: string;
            type?: PeriodType;
            subjectId?: string;
            optionBlockId?: string;
            courseId?: string;
            teacherId?: string;
            roomId?: string;
            classId?: string;
            classArmId?: string;
          }>;
        };
      }
    >({
      query: ({ schoolId, classId, data }) => ({
        url: `/schools/${schoolId}/timetable/class/${classId}/replace`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: ['Timetable'],
    }),
    previewCurateTimetable: builder.mutation<
      ResponseDto<CurateTimetablePreview>,
      {
        schoolId: string;
        data: {
          termId: string;
          classId?: string;
          classArmId?: string;
          mode?: 'FILL_EMPTY' | 'REPLACE';
        };
      }
    >({
      query: ({ schoolId, data }) => ({
        url: `/schools/${schoolId}/timetable/curate/preview`,
        method: 'POST',
        body: data,
      }),
    }),
    applyCurateTimetable: builder.mutation<
      ResponseDto<{ replaced: number; preview: CurateTimetablePreview }>,
      {
        schoolId: string;
        data: {
          termId: string;
          classId?: string;
          classArmId?: string;
          mode?: 'FILL_EMPTY' | 'REPLACE';
          periods?: Array<{
            dayOfWeek: DayOfWeek;
            startTime: string;
            endTime: string;
            type?: PeriodType;
            subjectId?: string;
            courseId?: string;
            teacherId?: string;
          }>;
        };
      }
    >({
      query: ({ schoolId, data }) => ({
        url: `/schools/${schoolId}/timetable/curate/apply`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Timetable'],
    }),
    /** Lois fills many classes at once; nobody ends up in two classes. */
    applyCurateAll: builder.mutation<
      ResponseDto<{
        filled: Array<{ label: string; lessons: number; withoutTeacher: number }>;
        skipped: Array<{ label: string; reason: string }>;
      }>,
      {
        schoolId: string;
        termId: string;
        mode?: 'FILL_EMPTY' | 'REPLACE';
        targets: Array<{ classId?: string; classArmId?: string }>;
      }
    >({
      query: ({ schoolId, ...body }) => ({ url: `/schools/${schoolId}/timetable/curate/apply-all`, method: 'POST', body }),
      invalidatesTags: ['Timetable', 'TeacherWorkload', 'TeachingBoard'],
    }),
    /** Copy one term's timetables into another (classes that already have one are kept). */
    copyTermTimetables: builder.mutation<
      ResponseDto<{ classesCopied: number; classesSkipped: number; lessons: number; teachersCleared: number }>,
      { schoolId: string; fromTermId: string; toTermId: string; schoolType?: string; overwrite?: boolean }
    >({
      query: ({ schoolId, ...body }) => ({ url: `/schools/${schoolId}/timetable/copy-term`, method: 'POST', body }),
      invalidatesTags: ['Timetable', 'TeacherWorkload', 'TeachingBoard'],
    }),
    /** Move a term's timetables onto new school-day times, keeping each lesson's place. */
    retimeTermTimetables: builder.mutation<
      ResponseDto<{ moved: number; skipped: string[] }>,
      {
        schoolId: string;
        termId: string;
        schoolType: string;
        periods: Array<{ startTime: string; endTime: string; type: string; label?: string }>;
      }
    >({
      query: ({ schoolId, ...body }) => ({ url: `/schools/${schoolId}/timetable/retime`, method: 'POST', body }),
      invalidatesTags: ['Timetable'],
    }),
    // Resource endpoints
    getClassLevels: builder.query<ResponseDto<ClassLevel[]>, { schoolId: string }>({
      query: ({ schoolId }) => `/schools/${schoolId}/timetable/class-levels`,
      providesTags: ['Timetable'],
    }),
    getClassArms: builder.query<ResponseDto<ClassArm[]>, { schoolId: string; classLevelId?: string; schoolType?: 'PRIMARY' | 'SECONDARY' | 'TERTIARY' }>({
      query: ({ schoolId, classLevelId, schoolType }) => {
        const queryParams = new URLSearchParams();
        if (classLevelId) queryParams.append('classLevelId', classLevelId);
        if (schoolType) queryParams.append('schoolType', schoolType);
        const queryString = queryParams.toString();
        return `/schools/${schoolId}/timetable/class-arms${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: ['Timetable'],
    }),
    createClassArm: builder.mutation<ResponseDto<ClassArm>, { schoolId: string; data: CreateClassArmDto }>({
      query: ({ schoolId, data }) => ({
        url: `/schools/${schoolId}/timetable/class-arms`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: [
        { type: 'Class', id: 'LIST' },
        'Timetable',
        'School',
      ],
    }),
    // Generate default classes for a school type (Primary 1-6, JSS1-SS3, Year 1-4)
    generateDefaultClasses: builder.mutation<
      ResponseDto<{ created: number; message: string }>,
      { schoolId: string; schoolType: 'PRIMARY' | 'SECONDARY' | 'TERTIARY'; armNames?: string[] }
    >({
      query: ({ schoolId, schoolType, armNames }) => ({
        url: `/schools/${schoolId}/timetable/generate-default-classes`,
        method: 'POST',
        body: { schoolType, ...(armNames?.length ? { armNames } : {}) },
      }),
      invalidatesTags: [
        { type: 'Class', id: 'LIST' },
        'Timetable',
        'School',
      ],
    }),

    // ============ FACULTY ENDPOINTS (Tertiary) ============
    getFaculties: builder.query<ResponseDto<Faculty[]>, { schoolId: string }>({
      query: ({ schoolId }) => `/schools/${schoolId}/faculties`,
      providesTags: ['Faculty'],
    }),
    getFaculty: builder.query<ResponseDto<Faculty>, { schoolId: string; facultyId: string }>({
      query: ({ schoolId, facultyId }) => `/schools/${schoolId}/faculties/${facultyId}`,
      providesTags: (result, error, { facultyId }) => [{ type: 'Faculty', id: facultyId }],
    }),
    createFaculty: builder.mutation<ResponseDto<Faculty>, { schoolId: string; data: CreateFacultyDto }>({
      query: ({ schoolId, data }) => ({
        url: `/schools/${schoolId}/faculties`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Faculty'],
    }),
    updateFaculty: builder.mutation<ResponseDto<Faculty>, { schoolId: string; facultyId: string; data: UpdateFacultyDto }>({
      query: ({ schoolId, facultyId, data }) => ({
        url: `/schools/${schoolId}/faculties/${facultyId}`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { facultyId }) => ['Faculty', { type: 'Faculty', id: facultyId }],
    }),
    deleteFaculty: builder.mutation<ResponseDto<void>, { schoolId: string; facultyId: string; force?: boolean }>({
      query: ({ schoolId, facultyId, force }) => ({
        url: `/schools/${schoolId}/faculties/${facultyId}${force ? '?force=true' : ''}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Faculty', 'Department'],
    }),
    generateDefaultFaculties: builder.mutation<
      ResponseDto<{ created: number; skipped: number; message: string }>,
      { schoolId: string }
    >({
      query: ({ schoolId }) => ({
        url: `/schools/${schoolId}/faculties/generate-defaults`,
        method: 'POST',
      }),
      invalidatesTags: ['Faculty'],
    }),
    generateDepartmentsForFaculty: builder.mutation<
      ResponseDto<{ created: number; skipped: number; message: string }>,
      { schoolId: string; facultyId: string }
    >({
      query: ({ schoolId, facultyId }) => ({
        url: `/schools/${schoolId}/faculties/${facultyId}/generate-departments`,
        method: 'POST',
      }),
      invalidatesTags: ['Faculty', 'Department'],
    }),

    // ============ DEPARTMENT ENDPOINTS (Tertiary) ============
    getDepartments: builder.query<ResponseDto<Department[]>, { schoolId: string; facultyId?: string }>({
      query: ({ schoolId, facultyId }) => {
        const url = `/schools/${schoolId}/departments`;
        return facultyId ? `${url}?facultyId=${facultyId}` : url;
      },
      providesTags: ['Department'],
    }),
    getDepartment: builder.query<ResponseDto<Department>, { schoolId: string; departmentId: string }>({
      query: ({ schoolId, departmentId }) => `/schools/${schoolId}/departments/${departmentId}`,
      providesTags: (result, error, { departmentId }) => [{ type: 'Department', id: departmentId }],
    }),
    createDepartment: builder.mutation<ResponseDto<Department>, { schoolId: string; data: CreateDepartmentDto }>({
      query: ({ schoolId, data }) => ({
        url: `/schools/${schoolId}/departments`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Department', 'Faculty'],
    }),
    updateDepartment: builder.mutation<ResponseDto<Department>, { schoolId: string; departmentId: string; data: UpdateDepartmentDto }>({
      query: ({ schoolId, departmentId, data }) => ({
        url: `/schools/${schoolId}/departments/${departmentId}`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { departmentId }) => ['Department', 'Faculty', { type: 'Department', id: departmentId }],
    }),
    deleteDepartment: builder.mutation<ResponseDto<void>, { schoolId: string; departmentId: string; force?: boolean }>({
      query: ({ schoolId, departmentId, force }) => ({
        url: `/schools/${schoolId}/departments/${departmentId}${force ? '?force=true' : ''}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Department', 'Faculty'],
    }),
    getDepartmentLevels: builder.query<ResponseDto<DepartmentLevel[]>, { schoolId: string; departmentId: string }>({
      query: ({ schoolId, departmentId }) => `/schools/${schoolId}/departments/${departmentId}/levels`,
      providesTags: (result, error, { departmentId }) => [
        { type: 'Department', id: departmentId },
        { type: 'Class', id: 'LIST' },
      ],
    }),
    generateDepartmentLevels: builder.mutation<ResponseDto<{ created: number; message: string }>, { schoolId: string; departmentId: string; data?: GenerateLevelsDto }>({
      query: ({ schoolId, departmentId, data }) => ({
        url: `/schools/${schoolId}/departments/${departmentId}/generate-levels`,
        method: 'POST',
        body: data || {},
      }),
      invalidatesTags: (result, error, { departmentId }) => ['Department', { type: 'Department', id: departmentId }, { type: 'Class', id: 'LIST' }],
    }),

    // ============ LEVEL ENDPOINTS (Tertiary) ============
    getLevel: builder.query<ResponseDto<LevelDetail>, { schoolId: string; levelId: string }>({
      query: ({ schoolId, levelId }) => `/schools/${schoolId}/levels/${levelId}`,
      providesTags: (result, error, { levelId }) => [{ type: 'Class', id: levelId }],
    }),
    getLevelStudents: builder.query<ResponseDto<LevelStudent[]>, { schoolId: string; levelId: string }>({
      query: ({ schoolId, levelId }) => `/schools/${schoolId}/levels/${levelId}/students`,
      providesTags: (result, error, { levelId }) => [{ type: 'Class', id: levelId }, 'Student'],
    }),
    getLevelCourses: builder.query<ResponseDto<LevelCourse[]>, { schoolId: string; levelId: string }>({
      query: ({ schoolId, levelId }) => `/schools/${schoolId}/levels/${levelId}/courses`,
      providesTags: (result, error, { levelId }) => [{ type: 'Class', id: levelId }, 'Subject'],
    }),
    getLevelTimetable: builder.query<ResponseDto<TimetablePeriod[]>, { schoolId: string; levelId: string; termId: string }>({
      query: ({ schoolId, levelId, termId }) => `/schools/${schoolId}/levels/${levelId}/timetable?termId=${termId}`,
      providesTags: (result, error, { levelId }) => [{ type: 'Timetable', id: levelId }],
    }),
    getLevelCurriculum: builder.query<ResponseDto<LevelCurriculum[]>, { schoolId: string; levelId: string }>({
      query: ({ schoolId, levelId }) => `/schools/${schoolId}/levels/${levelId}/curriculum`,
      providesTags: (result, error, { levelId }) => [{ type: 'Class', id: levelId }, 'Curriculum'],
    }),
    getLevelResources: builder.query<ResponseDto<LevelResource[]>, { schoolId: string; levelId: string }>({
      query: ({ schoolId, levelId }) => `/schools/${schoolId}/levels/${levelId}/resources`,
      providesTags: (result, error, { levelId }) => [{ type: 'Class', id: levelId }, 'ClassResource'],
    }),

    getSubjects: builder.query<ResponseDto<Subject[]>, {
      schoolId: string;
      schoolType?: 'PRIMARY' | 'SECONDARY' | 'TERTIARY';
      classLevelId?: string;
      termId?: string;  // Include teacher workload data for SECONDARY
    }>({
      query: ({ schoolId, schoolType, classLevelId, termId }) => {
        const queryParams = new URLSearchParams();
        if (schoolType) queryParams.append('schoolType', schoolType);
        if (classLevelId) queryParams.append('classLevelId', classLevelId);
        if (termId) queryParams.append('termId', termId);
        const queryString = queryParams.toString();
        return `/schools/${schoolId}/timetable/subjects${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: ['Timetable', 'Subject'],
    }),

    // ============================================
    // TEACHER WORKLOAD ENDPOINTS
    // ============================================

    getTeacherWorkloads: builder.query<ResponseDto<TeacherWorkloadSummary>, {
      schoolId: string;
      termId: string;
      schoolType?: 'PRIMARY' | 'SECONDARY' | 'TERTIARY';
    }>({
      query: ({ schoolId, termId, schoolType }) => {
        const queryParams = new URLSearchParams();
        queryParams.append('termId', termId);
        if (schoolType) queryParams.append('schoolType', schoolType);
        return `/schools/${schoolId}/timetable/teacher-workloads?${queryParams.toString()}`;
      },
      providesTags: ['Timetable', 'TeacherWorkload'],
    }),

    getLeastLoadedTeacher: builder.query<ResponseDto<TeacherWithWorkload | null>, {
      schoolId: string;
      subjectId: string;
      termId: string;
      excludeTeacherIds?: string[];
    }>({
      query: ({ schoolId, subjectId, termId, excludeTeacherIds }) => {
        const queryParams = new URLSearchParams();
        queryParams.append('termId', termId);
        if (excludeTeacherIds?.length) {
          queryParams.append('excludeTeacherIds', excludeTeacherIds.join(','));
        }
        return `/schools/${schoolId}/timetable/subjects/${subjectId}/least-loaded-teacher?${queryParams.toString()}`;
      },
    }),

    // Get teacher's class assignments from timetable (for SECONDARY schools)
    getTeacherTimetableClasses: builder.query<ResponseDto<TeacherTimetableClasses>, {
      schoolId: string;
      teacherId: string;
      termId?: string;
    }>({
      query: ({ schoolId, teacherId, termId }) => {
        const queryParams = new URLSearchParams();
        if (termId) queryParams.append('termId', termId);
        const qs = queryParams.toString();
        return `/schools/${schoolId}/timetable/teachers/${teacherId}/classes${qs ? `?${qs}` : ''}`;
      },
      providesTags: (result, error, { teacherId }) => [
        { type: 'Timetable' as const, id: teacherId },
        'TeacherWorkload',
      ],
    }),

    createSubject: builder.mutation<ResponseDto<Subject>, { schoolId: string; data: CreateSubjectDto }>({
      query: ({ schoolId, data }) => ({
        url: `/schools/${schoolId}/timetable/subjects`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Timetable', 'Subject'],
    }),
    updateSubject: builder.mutation<ResponseDto<Subject>, { schoolId: string; subjectId: string; data: UpdateSubjectDto }>({
      query: ({ schoolId, subjectId, data }) => ({
        url: `/schools/${schoolId}/timetable/subjects/${subjectId}`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: ['Timetable', 'Subject'],
    }),
    deleteSubject: builder.mutation<ResponseDto<void>, { schoolId: string; subjectId: string }>({
      query: ({ schoolId, subjectId }) => ({
        url: `/schools/${schoolId}/timetable/subjects/${subjectId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Timetable', 'Subject'],
    }),
    bulkDeleteSubjects: builder.mutation<ResponseDto<{ deleted: number; message: string }>, { schoolId: string; subjectIds: string[] }>({
      query: ({ schoolId, subjectIds }) => ({
        url: `/schools/${schoolId}/timetable/subjects`,
        method: 'DELETE',
        body: { subjectIds },
      }),
      invalidatesTags: ['Timetable', 'Subject'],
    }),
    assignTeacherToSubject: builder.mutation<ResponseDto<Subject>, { schoolId: string; subjectId: string; teacherId: string }>({
      query: ({ schoolId, subjectId, teacherId }) => ({
        url: `/schools/${schoolId}/timetable/subjects/${subjectId}/teachers`,
        method: 'POST',
        body: { teacherId },
      }),
      invalidatesTags: ['Timetable', 'Subject'],
    }),
    removeTeacherFromSubject: builder.mutation<ResponseDto<Subject>, { schoolId: string; subjectId: string; teacherId: string }>({
      query: ({ schoolId, subjectId, teacherId }) => ({
        url: `/schools/${schoolId}/timetable/subjects/${subjectId}/teachers/${teacherId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Timetable', 'Subject'],
    }),
    autoGenerateSubjects: builder.mutation<
      ResponseDto<{ created: number; skipped: number; subjects: Subject[] }>,
      { schoolId: string; schoolType: 'PRIMARY' | 'SECONDARY'; agoraSubjectIds?: string[] }
    >({
      query: ({ schoolId, schoolType, agoraSubjectIds }) => ({
        url: `/schools/${schoolId}/timetable/subjects/auto-generate`,
        method: 'POST',
        body: { schoolType, ...(agoraSubjectIds ? { agoraSubjectIds } : {}) },
      }),
      invalidatesTags: ['Timetable', 'Subject'],
    }),
    getTeachingBoard: builder.query<ResponseDto<TeachingBoard>, { schoolId: string; schoolType: 'PRIMARY' | 'SECONDARY' }>({
      query: ({ schoolId, schoolType }) => `/schools/${schoolId}/timetable/teaching-board?schoolType=${schoolType}`,
      providesTags: ['TeachingBoard'],
    }),
    saveTeachingChanges: builder.mutation<
      ResponseDto<{ saved: number; removed: number; newSubjectsForTeachers: number; classTeachers: number; skipped: number; lessonsMoved?: number; clashes?: number }>,
      {
        schoolId: string;
        schoolType: 'PRIMARY' | 'SECONDARY';
        changes: TeachingChange[];
        classTeachers?: { classArmId: string; teacherId: string | null }[];
      }
    >({
      query: ({ schoolId, ...body }) => ({ url: `/schools/${schoolId}/timetable/teaching-board/changes`, method: 'POST', body }),
      // Teacher lists and subject cards show who teaches what.
      invalidatesTags: ['TeachingBoard', 'Subject', 'TeacherSubject', 'TeacherWorkload', 'Class', 'School', 'Timetable'],
    }),
    updateTeacherLoad: builder.mutation<
      ResponseDto<{ updated: boolean }>,
      { schoolId: string; teacherId: string } & TeacherLoadSettings
    >({
      query: ({ schoolId, teacherId, ...body }) => ({
        url: `/schools/${schoolId}/timetable/teaching-board/teachers/${teacherId}/load`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['TeachingBoard', 'TeacherWorkload'],
    }),
    getSubjectPlan: builder.query<ResponseDto<SubjectPlan>, { schoolId: string; schoolType: 'PRIMARY' | 'SECONDARY' }>({
      query: ({ schoolId, schoolType }) => `/schools/${schoolId}/timetable/subject-plan?schoolType=${schoolType}`,
      providesTags: ['SubjectPlan'],
    }),
    saveSubjectPlanChanges: builder.mutation<ResponseDto<{ saved: number; removed: number }>, { schoolId: string; changes: SubjectPlanChange[] }>({
      query: ({ schoolId, changes }) => ({ url: `/schools/${schoolId}/timetable/subject-plan/changes`, method: 'POST', body: { changes } }),
      invalidatesTags: ['SubjectPlan', 'TeachingBoard'],
    }),
    getSubjectTracks: builder.query<ResponseDto<SubjectTracksData>, { schoolId: string }>({
      query: ({ schoolId }) => `/schools/${schoolId}/timetable/subject-tracks`,
      providesTags: ['SubjectTracks'],
    }),
    setUpSubjectTracks: builder.mutation<ResponseDto<{ created: number; armsGuessed: number }>, { schoolId: string }>({
      query: ({ schoolId }) => ({ url: `/schools/${schoolId}/timetable/subject-tracks/set-up`, method: 'POST' }),
      invalidatesTags: ['SubjectTracks', 'SubjectChoices', 'TeachingBoard'],
    }),
    saveSubjectTracks: builder.mutation<
      ResponseDto<{ saved: number; removed: number }>,
      { schoolId: string; tracks: SubjectTrack[]; removeIds?: string[]; arms?: { armId: string; trackId: string | null }[] }
    >({
      query: ({ schoolId, ...body }) => ({ url: `/schools/${schoolId}/timetable/subject-tracks`, method: 'POST', body }),
      invalidatesTags: ['SubjectTracks', 'SubjectChoices', 'TeachingBoard'],
    }),
    getSubjectChoices: builder.query<ResponseDto<SubjectChoicesData>, { schoolId: string; classLevelId: string }>({
      query: ({ schoolId, classLevelId }) => `/schools/${schoolId}/timetable/subject-choices?classLevelId=${classLevelId}`,
      providesTags: ['SubjectChoices'],
    }),
    saveSubjectChoices: builder.mutation<
      ResponseDto<{ saved: number }>,
      { schoolId: string; items: { studentId: string; subjectIds: string[] | null }[] }
    >({
      query: ({ schoolId, items }) => ({ url: `/schools/${schoolId}/timetable/subject-choices`, method: 'POST', body: { items } }),
      invalidatesTags: ['SubjectChoices'],
    }),
    saveOptionBlocks: builder.mutation<
      ResponseDto<{ saved: number; removed: number }>,
      {
        schoolId: string;
        classLevelId: string;
        blocks: { id: string; name: string; periods: number; options: { subjectId: string; teacherId: string | null }[] }[];
      }
    >({
      query: ({ schoolId, ...body }) => ({ url: `/schools/${schoolId}/timetable/option-blocks`, method: 'POST', body }),
      invalidatesTags: ['SubjectChoices', 'SubjectTracks', 'Timetable', 'TeachingBoard'],
    }),
    startSubjectPlanFromTemplate: builder.mutation<
      ResponseDto<{ saved: number; removed: number; levels: number }>,
      { schoolId: string; schoolType: 'PRIMARY' | 'SECONDARY'; classLevelIds?: string[] }
    >({
      query: ({ schoolId, ...body }) => ({ url: `/schools/${schoolId}/timetable/subject-plan/start-from-template`, method: 'POST', body }),
      invalidatesTags: ['SubjectPlan'],
    }),
    previewAutoGenerateSubjects: builder.query<
      ResponseDto<{
        subjects: {
          id: string;
          name: string;
          code?: string;
          category?: string;
          field?: string;
          offerings?: { stream: 'PRIMARY' | 'JUNIOR' | 'SENIOR'; kind: 'COMPULSORY' | 'ELECTIVE' | 'TRADE' | 'FAITH' | 'LANGUAGE' | 'OPTIONAL'; periods: number }[];
        }[];
      }>,
      { schoolId: string; schoolType: 'PRIMARY' | 'SECONDARY' }
    >({
      query: ({ schoolId, schoolType }) => ({
        url: `/schools/${schoolId}/timetable/subjects/auto-generate/preview`,
        params: { schoolType },
      }),
    }),

    // Class-Subject-Teacher Assignment endpoints (for SECONDARY schools)
    getSubjectClassAssignments: builder.query<
      ResponseDto<SubjectClassAssignments>,
      { schoolId: string; subjectId: string; sessionId?: string }
    >({
      query: ({ schoolId, subjectId, sessionId }) => {
        let url = `/schools/${schoolId}/timetable/subjects/${subjectId}/class-assignments`;
        if (sessionId) url += `?sessionId=${sessionId}`;
        return url;
      },
      providesTags: ['Subject', 'Timetable'],
    }),
    bulkAssignTeachersToClasses: builder.mutation<
      ResponseDto<{ updated: number; removed: number }>,
      { schoolId: string; subjectId: string; data: BulkClassSubjectAssignment }
    >({
      query: ({ schoolId, subjectId, data }) => ({
        url: `/schools/${schoolId}/timetable/subjects/${subjectId}/class-assignments`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Subject', 'Timetable'],
    }),
    removeClassSubjectAssignment: builder.mutation<
      ResponseDto<void>,
      { schoolId: string; subjectId: string; classArmId: string; sessionId?: string }
    >({
      query: ({ schoolId, subjectId, classArmId, sessionId }) => ({
        url: `/schools/${schoolId}/timetable/subjects/${subjectId}/class-assignments/${classArmId}${sessionId ? `?sessionId=${sessionId}` : ''}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Subject', 'Timetable'],
    }),

    getRooms: builder.query<ResponseDto<Room[]>, { schoolId: string }>({
      query: ({ schoolId }) => `/schools/${schoolId}/timetable/rooms`,
      providesTags: ['Timetable'],
    }),
    createRoom: builder.mutation<ResponseDto<Room>, { schoolId: string; data: CreateRoomDto }>({
      query: ({ schoolId, data }) => ({
        url: `/schools/${schoolId}/timetable/rooms`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Timetable'],
    }),
    getCourses: builder.query<ResponseDto<Array<{ id: string; name: string; code?: string; creditHours?: number; type: string; isActive: boolean }>>, { schoolId: string; schoolType?: 'PRIMARY' | 'SECONDARY' | 'TERTIARY' }>({
      query: ({ schoolId, schoolType }) => {
        const queryParams = new URLSearchParams();
        if (schoolType) queryParams.append('schoolType', schoolType);
        const queryString = queryParams.toString();
        return `/schools/${schoolId}/timetable/courses${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: ['Timetable'],
    }),
    // Event Management
    getEvents: builder.query<ResponseDto<CalendarEvent[]>, { schoolId: string; startDate: string; endDate: string; schoolType?: 'PRIMARY' | 'SECONDARY' | 'TERTIARY' }>({
      query: ({ schoolId, startDate, endDate, schoolType }) => {
        const queryParams = new URLSearchParams();
        queryParams.append('startDate', startDate);
        queryParams.append('endDate', endDate);
        if (schoolType) queryParams.append('schoolType', schoolType);
        return `/schools/${schoolId}/events?${queryParams.toString()}`;
      },
      providesTags: ['Event'],
    }),
    getUpcomingEvents: builder.query<ResponseDto<CalendarEvent[]>, { schoolId: string; days?: number; schoolType?: 'PRIMARY' | 'SECONDARY' | 'TERTIARY' }>({
      query: ({ schoolId, days, schoolType }) => {
        const queryParams = new URLSearchParams();
        if (days) queryParams.append('days', days.toString());
        if (schoolType) queryParams.append('schoolType', schoolType);
        return `/schools/${schoolId}/events/upcoming?${queryParams.toString()}`;
      },
      providesTags: ['Event'],
    }),
    createEvent: builder.mutation<ResponseDto<CalendarEvent>, { schoolId: string; data: CreateEventDto }>({
      query: ({ schoolId, data }) => ({
        url: `/schools/${schoolId}/events`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Event', 'School'],
    }),
    importNigerianHolidays: builder.mutation<
      ResponseDto<{ created: number; skipped: number; events: CalendarEvent[] }>,
      { schoolId: string; startDate?: string; endDate?: string; schoolType?: string }
    >({
      query: ({ schoolId, ...body }) => ({
        url: `/schools/${schoolId}/events/import-nigerian-holidays`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Event', 'School'],
    }),
    updateEvent: builder.mutation<ResponseDto<CalendarEvent>, { schoolId: string; eventId: string; data: Partial<CreateEventDto> }>({
      query: ({ schoolId, eventId, data }) => ({
        url: `/schools/${schoolId}/events/${eventId}`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: ['Event'],
    }),
    deleteEvent: builder.mutation<ResponseDto<void>, { schoolId: string; eventId: string }>({
      query: ({ schoolId, eventId }) => ({
        url: `/schools/${schoolId}/events/${eventId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Event'],
    }),
    // Google Calendar hooks
    getGoogleCalendarStatus: builder.query<ResponseDto<{ syncEnabled: boolean; lastSyncAt: string | null; syncDirection: string } | null>, { schoolId: string }>({
      query: ({ schoolId }) => `/schools/${schoolId}/integrations/google-calendar/status`,
      providesTags: ['Event'],
    }),
    connectGoogleCalendar: builder.mutation<ResponseDto<{ authUrl: string }>, { schoolId: string }>({
      query: ({ schoolId }) => ({
        url: `/schools/${schoolId}/integrations/google-calendar/auth`,
        method: 'GET',
      }),
      invalidatesTags: ['Event'],
    }),
    disconnectGoogleCalendar: builder.mutation<ResponseDto<void>, { schoolId: string }>({
      query: ({ schoolId }) => ({
        url: `/schools/${schoolId}/integrations/google-calendar/disconnect`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Event'],
    }),
    // Teacher Profile (for teachers)
    getMyTeacherProfile: builder.query<ResponseDto<any>, void>({
      query: () => '/teachers/me',
      providesTags: ['User'],
    }),
    getMyTeacherSchool: builder.query<ResponseDto<any>, void>({
      query: () => '/teachers/me/school',
      providesTags: ['School'],
    }),
    // Get subjects teacher can grade for a specific class
    getTeacherSubjectsForClass: builder.query<ResponseDto<TeacherSubjectsResponse>, { classId: string }>({
      query: ({ classId }) => `/teachers/me/subjects?classId=${classId}`,
      providesTags: ['TeacherSubject'],
    }),
    // Student "me" endpoints
    getMyStudentProfile: builder.query<ResponseDto<any>, void>({
      query: () => '/students/me',
      providesTags: ['Student'],
    }),
    getMyStudentEnrollments: builder.query<ResponseDto<any[]>, void>({
      query: () => '/students/me/enrollments',
      providesTags: ['Student'],
    }),
    getMyStudentClasses: builder.query<ResponseDto<any[]>, void>({
      query: () => '/students/me/classes',
      providesTags: ['Student', 'Class'],
    }),
    getMyClassmates: builder.query<ResponseDto<any[]>, { classId?: string }>({
      query: (params) => {
        const queryParams = new URLSearchParams();
        if (params.classId) queryParams.append('classId', params.classId);
        const queryString = queryParams.toString();
        return `/students/me/classmates${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: ['Student'],
    }),
    getMyStudentTimetable: builder.query<
      ResponseDto<TimetablePeriod[]>,
      { termId?: string }
    >({
      query: (params) => {
        const queryParams = new URLSearchParams();
        if (params.termId) queryParams.append('termId', params.termId);
        const queryString = queryParams.toString();
        return `/students/me/timetable${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: ['Student', 'Timetable'],
    }),
    getMyStudentGrades: builder.query<
      ResponseDto<any[]>,
      { classId?: string; termId?: string; subject?: string }
    >({
      query: (params) => {
        const queryParams = new URLSearchParams();
        if (params.classId) queryParams.append('classId', params.classId);
        if (params.termId) queryParams.append('termId', params.termId);
        if (params.subject) queryParams.append('subject', params.subject);
        const queryString = queryParams.toString();
        return `/students/me/grades${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: ['Student', 'Grade'],
    }),
    getMyStudentAttendance: builder.query<
      ResponseDto<any[]>,
      { classId?: string; termId?: string; startDate?: string; endDate?: string }
    >({
      query: (params) => {
        const queryParams = new URLSearchParams();
        if (params.classId) queryParams.append('classId', params.classId);
        if (params.termId) queryParams.append('termId', params.termId);
        if (params.startDate) queryParams.append('startDate', params.startDate);
        if (params.endDate) queryParams.append('endDate', params.endDate);
        const queryString = queryParams.toString();
        return `/students/me/attendance${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: ['Student'],
    }),
    getMyStudentResources: builder.query<
      ResponseDto<any[]>,
      { classId?: string; resourceType?: string }
    >({
      query: (params) => {
        const queryParams = new URLSearchParams();
        if (params.classId) queryParams.append('classId', params.classId);
        if (params.resourceType) queryParams.append('resourceType', params.resourceType);
        const queryString = queryParams.toString();
        return `/students/me/resources${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: ['Student', 'ClassResource'],
    }),
    getMyStudentPersonalResources: builder.query<ResponseDto<any[]>, void>({
      query: () => '/students/me/personal-resources',
      providesTags: ['Student', 'StudentResource'],
    }),
    uploadPersonalResource: builder.mutation<
      ResponseDto<any>,
      { file: File; description?: string }
    >({
      query: ({ file, description }) => {
        const formData = new FormData();
        formData.append('file', file);
        if (description) {
          formData.append('description', description);
        }
        return {
          url: '/students/me/personal-resources/upload',
          method: 'POST',
          body: formData,
        };
      },
      invalidatesTags: ['Student', 'StudentResource'],
    }),
    deletePersonalResource: builder.mutation<
      ResponseDto<void>,
      { resourceId: string }
    >({
      query: ({ resourceId }) => ({
        url: `/students/me/personal-resources/${resourceId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Student', 'StudentResource'],
    }),
    getMyStudentCalendar: builder.query<
      ResponseDto<{ events: any[]; timetable: any[] }>,
      { startDate?: string; endDate?: string }
    >({
      query: (params) => {
        const queryParams = new URLSearchParams();
        if (params.startDate) queryParams.append('startDate', params.startDate);
        if (params.endDate) queryParams.append('endDate', params.endDate);
        const queryString = queryParams.toString();
        return `/students/me/calendar${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: ['Student', 'Event', 'Timetable'],
    }),
    getMyStudentTranscript: builder.query<
      ResponseDto<any>,
      { startDate?: string; endDate?: string; schoolId?: string }
    >({
      query: (params) => {
        const queryParams = new URLSearchParams();
        if (params.startDate) queryParams.append('startDate', params.startDate);
        if (params.endDate) queryParams.append('endDate', params.endDate);
        if (params.schoolId) queryParams.append('schoolId', params.schoolId);
        const queryString = queryParams.toString();
        return `/students/me/transcript${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: ['Student'],
    }),
    getMyStudentTransfers: builder.query<
      ResponseDto<any[]>,
      { status?: string }
    >({
      query: (params) => {
        const queryParams = new URLSearchParams();
        if (params.status) queryParams.append('status', params.status);
        const queryString = queryParams.toString();
        return `/students/me/transfers${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: ['Student'],
    }),

    getMyStudentSchool: builder.query<ResponseDto<any>, void>({
      query: () => '/students/me/school',
      providesTags: ['Student', 'School'],
    }),
    getMyStudentDashboardStats: builder.query<ResponseDto<any>, void>({
      query: () => '/students/me/dashboard/stats',
      providesTags: ['Student', 'Grade'],
    }),
    // Teacher Classes (wrapper for teacher's classes)
    getMyClasses: builder.query<
      ResponseDto<Class[]>,
      { schoolId: string; teacherId: string; academicYear?: string; type?: 'PRIMARY' | 'SECONDARY' | 'TERTIARY' }
    >({
      query: ({ schoolId, teacherId, academicYear, type }) => {
        const queryParams = new URLSearchParams();
        queryParams.append('teacherId', teacherId);
        if (academicYear) queryParams.append('academicYear', academicYear);
        if (type) queryParams.append('type', type);
        const queryString = queryParams.toString();
        return `/schools/${schoolId}/classes?${queryString}`;
      },
      providesTags: ['School', 'Class'],
    }),
    // Get students in a class
    getClassStudents: builder.query<ResponseDto<StudentWithEnrollment[]>, { schoolId: string; classId: string }>({
      query: ({ schoolId, classId }) => `/schools/${schoolId}/classes/${classId}/students`,
      providesTags: (result, error, { classId }) => [{ type: 'Class', id: classId }, 'Student'],
      keepUnusedDataFor: 300,
    }),
    // Class Resources
    getClassResources: builder.query<ResponseDto<ClassResource[]>, { schoolId: string; classId: string }>({
      query: ({ schoolId, classId }) => `/schools/${schoolId}/classes/${classId}/resources`,
      providesTags: (result, error, { classId }) => [{ type: 'Class', id: classId }, 'ClassResource'],
      keepUnusedDataFor: 300,
    }),
    uploadClassResource: builder.mutation<ResponseDto<ClassResource>, { schoolId: string; classId: string; file: File; description?: string }>({
      queryFn: async ({ schoolId, classId, file, description }, _api, _extraOptions, baseQuery) => {
        const formData = new FormData();
        formData.append('file', file);
        if (description) {
          formData.append('description', description);
        }

        // Get token from state
        const state = _api.getState() as { auth: { token?: string | null } };
        const token = state?.auth?.token;

        const envUrl = typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL;
        const baseUrl = envUrl || 'http://localhost:4000';
        const url = `${baseUrl}/schools/${schoolId}/classes/${classId}/resources/upload`;

        const headers: HeadersInit = {};
        if (token) {
          headers['authorization'] = `Bearer ${token}`;
        }
        // Don't set Content-Type - browser will set it with boundary

        const response = await fetch(url, {
          method: 'POST',
          headers,
          body: formData,
        });

        if (!response.ok) {
          const error = await response.json().catch(() => ({ message: 'Upload failed' }));
          return { error: { status: response.status, data: error } };
        }

        const data = await response.json();
        return { data };
      },
      invalidatesTags: (result, error, { classId }) => [{ type: 'Class', id: classId }, 'ClassResource'],
    }),
    deleteClassResource: builder.mutation<ResponseDto<void>, { schoolId: string; classId: string; resourceId: string }>({
      query: ({ schoolId, classId, resourceId }) => ({
        url: `/schools/${schoolId}/classes/${classId}/resources/${resourceId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (result, error, { classId }) => [{ type: 'Class', id: classId }, 'ClassResource'],
    }),
    // Student Admission
    admitStudent: builder.mutation<ResponseDto<{ id: string; uid: string; publicId: string; firstName: string; lastName: string; email: string | null; message: string }>, { schoolId: string; student: AddStudentDto }>({
      query: ({ schoolId, student }) => ({
        url: `/schools/${schoolId}/students/admit`,
        method: 'POST',
        body: student,
      }),
      // Only what a new student changes: student lists and class counts. Dashboards refetch
      // when opened; the bare 'School' tag used to reload ~8 unrelated screens at once.
      invalidatesTags: (result, error, { student }) => [
        'Student',
        { type: 'Student', id: `class-${student.classLevel}` },
        { type: 'Class', id: 'LIST' },
      ],
    }),
    // Get admission applications
    getAdmissionApplications: builder.query<ResponseDto<any[]>, { schoolId: string; status?: string }>({
      query: ({ schoolId, status }) => `/schools/${schoolId}/students/admissions/applications${status ? `?status=${status}` : ''}`,
      providesTags: (result, error, { schoolId }) => [{ type: 'School', id: schoolId }, 'Student'],
    }),
    /** What a new student in this arm would be billed this term (published fee plans) */
    getAdmissionFeePreview: builder.query<
      ResponseDto<{
        term: string | null;
        required: number;
        optional: number;
        plans: Array<{ id: string; name: string; required: number; optional: number; dueDate: string | null; items: Array<{ name: string; amount: number; optional: boolean }> }>;
      }>,
      { schoolId: string; classArmId: string }
    >({
      query: ({ schoolId, classArmId }) => `/schools/${schoolId}/students/admissions/fee-preview?classArmId=${encodeURIComponent(classArmId)}`,
    }),
    // Approve admission application
    approveAdmissionApplication: builder.mutation<ResponseDto<any>, { schoolId: string; applicationId: string; classLevel?: string; classArmId?: string; academicYear?: string }>({
      query: ({ schoolId, applicationId, ...body }) => ({
        url: `/schools/${schoolId}/students/admissions/applications/${applicationId}/approve`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (result, error, { schoolId }) => [{ type: 'School', id: schoolId }, 'Student', 'Class'],
    }),
    // Reject admission application
    rejectAdmissionApplication: builder.mutation<ResponseDto<any>, { schoolId: string; applicationId: string; reason: string }>({
      query: ({ schoolId, applicationId, reason }) => ({
        url: `/schools/${schoolId}/students/admissions/applications/${applicationId}/reject`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: (result, error, { schoolId }) => [{ type: 'School', id: schoolId }, 'Student'],
    }),
    // Get students list
    getStudents: builder.query<ResponseDto<PaginatedResponse<StudentWithEnrollment>>, { schoolId: string; page?: number; limit?: number; schoolType?: string; search?: string; status?: 'active' | 'pending' | 'suspended' }>({
      query: ({ schoolId, ...params }) => {
        const queryParams = new URLSearchParams();
        if (params.page) queryParams.append('page', params.page.toString());
        if (params.limit) queryParams.append('limit', params.limit.toString());
        if (params.schoolType) queryParams.append('schoolType', params.schoolType);
        if (params.search) queryParams.append('search', params.search);
        if (params.status) queryParams.append('status', params.status);
        const queryString = queryParams.toString();
        return `/schools/${schoolId}/students${queryString ? `?${queryString}` : ''}`;
      },
      transformResponse: (
        response: ResponseDto<{
          data?: StudentWithEnrollment[];
          items?: StudentWithEnrollment[];
          total: number;
          page: number;
          limit: number;
          totalPages: number;
          hasNext?: boolean;
          hasPrev?: boolean;
          statusCounts?: AccountStatusCounts;
        }>
      ): ResponseDto<PaginatedResponse<StudentWithEnrollment>> => ({
        ...response,
        data: {
          items: response.data?.data ?? response.data?.items ?? [],
          total: response.data?.total ?? 0,
          page: response.data?.page ?? 1,
          limit: response.data?.limit ?? 10,
          totalPages: response.data?.totalPages ?? 0,
          statusCounts: response.data?.statusCounts,
        },
      }),
      providesTags: ['Student'],
    }),
    // ============================================
    // Agora Curriculum Endpoints
    // ============================================


    getAgoraTemplate: builder.query<
      ResponseDto<AgoraCurriculumTemplate | null>,
      { schoolId: string; subjectCode: string; classLevel: string; schoolType: string; term: number }
    >({
      query: ({ schoolId, subjectCode, classLevel, schoolType, term }) => {
        const queryParams = new URLSearchParams();
        queryParams.append('subjectCode', subjectCode);
        queryParams.append('classLevel', classLevel);
        queryParams.append('schoolType', schoolType);
        queryParams.append('term', term.toString());
        return `/schools/${schoolId}/curriculum/agora/template?${queryParams.toString()}`;
      },
    }),

    // ============================================
    // Timetable-Driven Curriculum Endpoints
    // ============================================

    getSubjectsFromTimetable: builder.query<
      ResponseDto<TimetableSubject[]>,
      { schoolId: string; classLevelId: string; termId: string }
    >({
      query: ({ schoolId, classLevelId, termId }) =>
        `/schools/${schoolId}/curriculum/class-level/${classLevelId}/subjects?termId=${termId}`,
      providesTags: (result, error, { classLevelId }) => [
        { type: 'Curriculum' as const, id: `subjects-${classLevelId}` },
        'Timetable',
      ],
    }),

    getCurriculaSummary: builder.query<
      ResponseDto<CurriculumSummary[]>,
      { schoolId: string; classLevelId: string; termId: string }
    >({
      query: ({ schoolId, classLevelId, termId }) =>
        `/schools/${schoolId}/curriculum/class-level/${classLevelId}/summary?termId=${termId}`,
      providesTags: (result, error, { classLevelId }) => [
        { type: 'Curriculum' as const, id: `summary-${classLevelId}` },
        'Curriculum',
      ],
    }),

    // ============================================
    // Curriculum CRUD Endpoints
    // ============================================

    getCurriculumForClass: builder.query<
      ResponseDto<Curriculum | null>,
      { schoolId: string; classId: string; subject?: string; academicYear?: string; termId?: string }
    >({
      query: ({ schoolId, classId, subject, academicYear, termId }) => {
        const queryParams = new URLSearchParams();
        if (subject) queryParams.append('subject', subject);
        if (academicYear) queryParams.append('academicYear', academicYear);
        if (termId) queryParams.append('termId', termId);
        const queryString = queryParams.toString();
        return `/schools/${schoolId}/curriculum/classes/${classId}${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: (result, error, { classId }) => [{ type: 'Curriculum' as const, id: classId }],
    }),

    getCurriculumById: builder.query<
      ResponseDto<Curriculum>,
      { schoolId: string; curriculumId: string }
    >({
      query: ({ schoolId, curriculumId }) => `/schools/${schoolId}/curriculum/${curriculumId}`,
      providesTags: (result, error, { curriculumId }) => [{ type: 'Curriculum' as const, id: curriculumId }],
    }),

    createCurriculum: builder.mutation<ResponseDto<Curriculum>, { schoolId: string; curriculumData: CreateCurriculumDto }>({
      query: ({ schoolId, curriculumData }) => ({
        url: `/schools/${schoolId}/curriculum`,
        method: 'POST',
        body: curriculumData,
      }),
      invalidatesTags: (result, error, { curriculumData }) => [
        { type: 'Curriculum' as const, id: curriculumData.classId },
        'Curriculum',
        'Class',
      ],
    }),

    generateCurriculum: builder.mutation<
      ResponseDto<Curriculum>,
      { schoolId: string; data: GenerateCurriculumDto }
    >({
      query: ({ schoolId, data }) => ({
        url: `/schools/${schoolId}/curriculum/generate`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { data }) => [
        { type: 'Curriculum' as const, id: `summary-${data.classLevelId}` },
        'Curriculum',
      ],
    }),

    bulkGenerateCurriculum: builder.mutation<
      ResponseDto<{ created: string[]; failed: { subjectId: string; error: string }[] }>,
      { schoolId: string; data: BulkGenerateCurriculumDto }
    >({
      query: ({ schoolId, data }) => ({
        url: `/schools/${schoolId}/curriculum/generate-bulk`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { data }) => [
        { type: 'Curriculum' as const, id: `summary-${data.classLevelId}` },
        'Curriculum',
      ],
    }),

    updateCurriculum: builder.mutation<
      ResponseDto<Curriculum>,
      { schoolId: string; curriculumId: string; data: UpdateCurriculumDto }
    >({
      query: ({ schoolId, curriculumId, data }) => ({
        url: `/schools/${schoolId}/curriculum/${curriculumId}`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { curriculumId }) => [
        { type: 'Curriculum' as const, id: curriculumId },
        'Curriculum',
      ],
    }),

    deleteCurriculum: builder.mutation<ResponseDto<void>, { schoolId: string; curriculumId: string }>({
      query: ({ schoolId, curriculumId }) => ({
        url: `/schools/${schoolId}/curriculum/${curriculumId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (result, error, { curriculumId }) => [
        { type: 'Curriculum' as const, id: curriculumId },
        'Curriculum',
      ],
    }),

    // ============================================
    // Curriculum Status Endpoints
    // ============================================

    submitCurriculumForApproval: builder.mutation<
      ResponseDto<Curriculum>,
      { schoolId: string; curriculumId: string }
    >({
      query: ({ schoolId, curriculumId }) => ({
        url: `/schools/${schoolId}/curriculum/${curriculumId}/submit`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, { curriculumId }) => [
        { type: 'Curriculum' as const, id: curriculumId },
        'Curriculum',
      ],
    }),

    approveCurriculum: builder.mutation<
      ResponseDto<Curriculum>,
      { schoolId: string; curriculumId: string }
    >({
      query: ({ schoolId, curriculumId }) => ({
        url: `/schools/${schoolId}/curriculum/${curriculumId}/approve`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, { curriculumId }) => [
        { type: 'Curriculum' as const, id: curriculumId },
        'Curriculum',
      ],
    }),

    rejectCurriculum: builder.mutation<
      ResponseDto<Curriculum>,
      { schoolId: string; curriculumId: string; reason: string }
    >({
      query: ({ schoolId, curriculumId, reason }) => ({
        url: `/schools/${schoolId}/curriculum/${curriculumId}/reject`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: (result, error, { curriculumId }) => [
        { type: 'Curriculum' as const, id: curriculumId },
        'Curriculum',
      ],
    }),

    activateCurriculum: builder.mutation<
      ResponseDto<Curriculum>,
      { schoolId: string; curriculumId: string }
    >({
      query: ({ schoolId, curriculumId }) => ({
        url: `/schools/${schoolId}/curriculum/${curriculumId}/activate`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, { curriculumId }) => [
        { type: 'Curriculum' as const, id: curriculumId },
        'Curriculum',
      ],
    }),

    // ============================================
    // Curriculum Progress Endpoints
    // ============================================

    markWeekComplete: builder.mutation<
      ResponseDto<CurriculumItem>,
      { schoolId: string; curriculumId: string; weekNumber: number; notes?: string; classId?: string }
    >({
      query: ({ schoolId, curriculumId, weekNumber, notes, classId }) => ({
        url: `/schools/${schoolId}/curriculum/${curriculumId}/weeks/${weekNumber}/complete`,
        method: 'POST',
        body: { notes, classId },
      }),
      invalidatesTags: (result, error, { curriculumId }) => [
        { type: 'Curriculum' as const, id: curriculumId },
        'Curriculum',
      ],
    }),

    markWeekInProgress: builder.mutation<
      ResponseDto<CurriculumItem>,
      { schoolId: string; curriculumId: string; weekNumber: number; classId?: string }
    >({
      query: ({ schoolId, curriculumId, weekNumber, classId }) => ({
        url: `/schools/${schoolId}/curriculum/${curriculumId}/weeks/${weekNumber}/in-progress`,
        method: 'POST',
        body: { classId },
      }),
      invalidatesTags: (result, error, { curriculumId }) => [
        { type: 'Curriculum' as const, id: curriculumId },
        'Curriculum',
      ],
    }),

    skipWeek: builder.mutation<
      ResponseDto<CurriculumItem>,
      { schoolId: string; curriculumId: string; weekNumber: number; reason: string; classId?: string }
    >({
      query: ({ schoolId, curriculumId, weekNumber, reason, classId }) => ({
        url: `/schools/${schoolId}/curriculum/${curriculumId}/weeks/${weekNumber}/skip`,
        method: 'POST',
        body: { reason, classId },
      }),
      invalidatesTags: (result, error, { curriculumId }) => [
        { type: 'Curriculum' as const, id: curriculumId },
        'Curriculum',
      ],
    }),
    // Grades
    createGrade: builder.mutation<ResponseDto<Grade>, { schoolId: string; gradeData: CreateGradeDto }>({
      query: ({ schoolId, gradeData }) => ({
        url: `/schools/${schoolId}/grades`,
        method: 'POST',
        body: gradeData,
      }),
      invalidatesTags: (result, error, { gradeData }) => [
        { type: 'Grade' as const, id: gradeData.enrollmentId },
        'Class',
      ],
    }),
    bulkCreateGrades: builder.mutation<ResponseDto<Grade[]>, { schoolId: string; classId: string; gradeData: BulkGradeEntryDto }>({
      query: ({ schoolId, classId, gradeData }) => ({
        url: `/schools/${schoolId}/grades/classes/${classId}/bulk`,
        method: 'POST',
        body: gradeData,
      }),
      invalidatesTags: (result, error, { classId }) => [
        { type: 'Grade' as const, id: classId },
        { type: 'Class' as const, id: classId },
      ],
    }),
    getClassGrades: builder.query<
      ResponseDto<Grade[]>,
      { schoolId: string; classId: string; subject?: string; termId?: string; gradeType?: 'CA' | 'ASSIGNMENT' | 'EXAM' }
    >({
      query: ({ schoolId, classId, subject, termId, gradeType }) => {
        const queryParams = new URLSearchParams();
        if (subject) queryParams.append('subject', subject);
        if (termId) queryParams.append('termId', termId);
        if (gradeType) queryParams.append('gradeType', gradeType);
        const queryString = queryParams.toString();
        return `/schools/${schoolId}/grades/classes/${classId}${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: (result, error, { classId }) => [{ type: 'Grade' as const, id: classId }],
    }),
    getClassGradesGroupedByStudents: builder.query<
      ResponseDto<any[]>,
      { schoolId: string; classId: string; subject?: string; termId?: string; gradeType?: 'CA' | 'ASSIGNMENT' | 'EXAM'; report?: boolean }
    >({
      query: ({ schoolId, classId, subject, termId, gradeType, report }) => {
        const queryParams = new URLSearchParams();
        if (subject) queryParams.append('subject', subject);
        if (termId) queryParams.append('termId', termId);
        if (gradeType) queryParams.append('gradeType', gradeType);
        if (report) queryParams.append('report', '1');
        const queryString = queryParams.toString();
        return `/schools/${schoolId}/grades/classes/${classId}/students${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: (result, error, { classId }) => [{ type: 'Grade' as const, id: `${classId}-students` }],
    }),
    getStudentGrades: builder.query<
      ResponseDto<Grade[]>,
      { schoolId: string; studentId: string; subject?: string; gradeType?: 'CA' | 'ASSIGNMENT' | 'EXAM' }
    >({
      query: ({ schoolId, studentId, subject, gradeType }) => {
        const queryParams = new URLSearchParams();
        if (subject) queryParams.append('subject', subject);
        if (gradeType) queryParams.append('gradeType', gradeType);
        const queryString = queryParams.toString();
        return `/schools/${schoolId}/grades/students/${studentId}${queryString ? `?${queryString}` : ''}`;
      },
      providesTags: (result, error, { studentId }) => [{ type: 'Grade' as const, id: studentId }],
    }),
    updateGrade: builder.mutation<ResponseDto<Grade>, { schoolId: string; gradeId: string; gradeData: UpdateGradeDto }>({
      query: ({ schoolId, gradeId, gradeData }) => ({
        url: `/schools/${schoolId}/grades/${gradeId}`,
        method: 'PATCH',
        body: gradeData,
      }),
      invalidatesTags: (result, error, { gradeId }) => [{ type: 'Grade' as const, id: gradeId }],
    }),
    deleteGrade: builder.mutation<ResponseDto<void>, { schoolId: string; gradeId: string }>({
      query: ({ schoolId, gradeId }) => ({
        url: `/schools/${schoolId}/grades/${gradeId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (result, error, { gradeId }) => [{ type: 'Grade' as const, id: gradeId }],
    }),
    // Get student by ID
    getStudentById: builder.query<ResponseDto<StudentWithEnrollment>, { schoolId: string; id: string }>({
      query: ({ schoolId, id }) => `/schools/${schoolId}/students/${id}`,
      providesTags: (result, error, { id }) => [{ type: 'Student', id }],
    }),
    updateStudent: builder.mutation<ResponseDto<StudentWithEnrollment>, { schoolId: string; id: string; data: Partial<UpdateStudentDto> }>({
      query: ({ schoolId, id, data }) => ({
        url: `/schools/${schoolId}/students/${id}`,
        method: 'PATCH',
        body: data,
      }),
      async onQueryStarted({ schoolId, id }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          const updated = data?.data;
          if (updated && typeof updated === 'object') {
            dispatch(
              schoolAdminApi.util.updateQueryData('getStudentById', { schoolId, id }, (draft) => {
                if (draft?.data) {
                  Object.assign(draft.data, updated);
                }
              })
            );
          }
        } catch {
          // Invalidation will refetch on error
        }
      },
      invalidatesTags: (result, error, { id }) => [
        { type: 'Student' as const, id },
        { type: 'Student' as const, id: 'LIST' },
        'Student',
      ],
    }),
    // Get students by class
    getStudentsByClass: builder.query<ResponseDto<StudentWithEnrollment[]>, { schoolId: string; classLevel: string }>({
      query: ({ schoolId, classLevel }) => `/schools/${schoolId}/students/by-class/${encodeURIComponent(classLevel)}`,
      providesTags: (result, error, { classLevel }) => [{ type: 'Student', id: `class-${classLevel}` }],
    }),
    // Permissions
    getAllPermissions: builder.query<ResponseDto<Permission[]>, { schoolId: string }>({
      query: ({ schoolId }) => `/schools/${schoolId}/permissions`,
      providesTags: (result) => (result ? [{ type: 'Permission' as const }] : []),
    }),
    /**
     * Get the current admin's own permissions
     * This endpoint does NOT require STAFF:READ permission (avoids circular dependency)
     */
    getMyPermissions: builder.query<ResponseDto<StaffPermissions>, { schoolId: string }>({
      // Same reason as getMySchool: this decides every screen, so a stalled
      // request is worse than a quick failure the shell can report.
      query: ({ schoolId }) => ({ url: `/schools/${schoolId}/permissions/me`, timeout: 15000 }),
      extraOptions: { maxRetries: 1 },
      providesTags: (result) => [{ type: 'Permission' as const, id: 'me' }],
    }),
    getAdminPermissions: builder.query<ResponseDto<StaffPermissions>, { schoolId: string; adminId: string }>({
      query: ({ schoolId, adminId }) => `/schools/${schoolId}/admins/${adminId}/permissions`,
      providesTags: (result, error, { adminId }) => [{ type: 'Permission' as const, id: adminId }],
    }),
    assignPermissions: builder.mutation<ResponseDto<StaffPermissions>, { schoolId: string; adminId: string; permissionIds: string[] }>({
      query: ({ schoolId, adminId, permissionIds }) => ({
        url: `/schools/${schoolId}/admins/${adminId}/permissions`,
        method: 'POST',
        body: { permissionIds },
      }),
      invalidatesTags: (result, error, { adminId }) => [{ type: 'Permission' as const, id: adminId }, { type: 'Permission' as const }],
    }),
    // Resend password reset email for staff
    resendPasswordResetForStaff: builder.mutation<ResponseDto<void>, { schoolId: string; staffId: string }>({
      query: ({ schoolId, staffId }) => ({
        url: `/schools/${schoolId}/staff/${staffId}/resend-password-reset`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, { staffId }) => [{ type: 'School' as const, id: staffId }],
    }),
    // Resend password reset email for student
    resendPasswordResetForStudent: builder.mutation<ResponseDto<void>, { schoolId: string; studentId: string }>({
      query: ({ schoolId, studentId }) => ({
        url: `/schools/${schoolId}/students/${studentId}/resend-password-reset`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, { studentId }) => [
        { type: 'Student' as const, id: studentId },
        { type: 'Student' as const, id: 'LIST' },
        'Student',
      ],
    }),
    // Upload student profile image
    uploadStudentImage: builder.mutation<ResponseDto<any>, { schoolId: string; studentId: string; file: File }>({
      queryFn: async ({ schoolId, studentId, file }, _api, _extraOptions, baseQuery) => {
        const formData = new FormData();
        formData.append('image', file);

        const state = _api.getState() as { auth: { token?: string | null } };
        const token = state?.auth?.token;

        const envUrl = typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL;
        const baseUrl = envUrl || 'http://localhost:4000';
        const url = `${baseUrl}/schools/${schoolId}/students/${studentId}/image`;

        const headers: HeadersInit = {};
        if (token) {
          headers['authorization'] = `Bearer ${token}`;
        }

        try {
          const response = await fetch(url, {
            method: 'POST',
            headers,
            body: formData,
          });

          if (!response.ok) {
            const error = await response.json().catch(() => ({ message: 'Upload failed' }));
            return { error: { status: response.status, data: error } };
          }

          const data = await response.json();
          return { data };
        } catch (error: any) {
          return { error: { status: 'FETCH_ERROR', error: error.message } };
        }
      },
      async onQueryStarted({ schoolId, studentId }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          const updatedStudent = data?.data;
          if (updatedStudent && typeof updatedStudent === 'object') {
            dispatch(
              schoolAdminApi.util.updateQueryData('getStudentById', { schoolId, id: studentId }, (draft) => {
                if (draft?.data) {
                  Object.assign(draft.data, updatedStudent);
                }
              })
            );
          }
        } catch {
          // Invalidation will still trigger refetch on error
        }
      },
      invalidatesTags: (result, error, { studentId }) => [
        { type: 'Student' as const, id: studentId },
        { type: 'Student' as const, id: 'LIST' },
        'Student',
      ],
    }),
    // Bulk import staff
    bulkImportStaff: builder.mutation<ResponseDto<{ totalRows: number; successCount: number; errorCount: number; generatedPublicIds: string[]; errors: Array<{ row: number; error: string }> }>, { schoolId: string; file: File; schoolType?: string }>({
      queryFn: async ({ schoolId, file, schoolType }, _api, _extraOptions, baseQuery) => {
        const formData = new FormData();
        formData.append('file', file);

        const state = _api.getState() as { auth: { token?: string | null } };
        const token = state?.auth?.token;

        const envUrl = typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL;
        const baseUrl = envUrl || 'http://localhost:4000';
        const url = `${baseUrl}/schools/${schoolId}/staff/bulk-import${schoolType ? `?schoolType=${schoolType}` : ''}`;

        const headers: HeadersInit = {};
        if (token) {
          headers['authorization'] = `Bearer ${token}`;
        }

        const response = await fetch(url, {
          method: 'POST',
          headers,
          body: formData,
        });

        if (!response.ok) {
          const error = await response.json().catch(() => ({ message: 'Import failed' }));
          return { error: { status: response.status, data: error } };
        }

        const data = await response.json();
        return { data };
      },
      invalidatesTags: ['School'],
    }),
    // Bulk import students
    bulkImportStudents: builder.mutation<ResponseDto<{ totalRows: number; successCount: number; errorCount: number; generatedUids: string[]; errors: Array<{ row: number; error: string }> }>, { schoolId: string; file: File }>({
      queryFn: async ({ schoolId, file }, _api, _extraOptions, baseQuery) => {
        const formData = new FormData();
        formData.append('file', file);

        const state = _api.getState() as { auth: { token?: string | null } };
        const token = state?.auth?.token;

        const envUrl = typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL;
        const baseUrl = envUrl || 'http://localhost:4000';
        const url = `${baseUrl}/schools/${schoolId}/students/bulk-import`;

        const headers: HeadersInit = {};
        if (token) {
          headers['authorization'] = `Bearer ${token}`;
        }

        const response = await fetch(url, {
          method: 'POST',
          headers,
          body: formData,
        });

        if (!response.ok) {
          const error = await response.json().catch(() => ({ message: 'Import failed' }));
          return { error: { status: response.status, data: error } };
        }

        const data = await response.json();
        return { data };
      },
      invalidatesTags: ['Student', 'School'],
    }),

    // Transfer hooks
    generateTac: builder.mutation<
      ResponseDto<{
        transferId: string;
        tac: string;
        studentId: string;
        studentName: string;
        expiresAt: string | null;
        message: string;
        /** Parents on file: the code was emailed to them; phones feed the WhatsApp button */
        guardians?: Array<{ name: string; relationship: string | null; phone: string | null; email: string | null }>;
      }>,
      { schoolId: string; studentId: string; reason?: string; financeOverrideReason?: string }
    >({
      query: ({ schoolId, studentId, reason, financeOverrideReason }) => ({
        url: `/schools/${schoolId}/transfers/outgoing/generate`,
        method: 'POST',
        body: { studentId, reason, financeOverrideReason },
      }),
      invalidatesTags: ['Transfer'],
    }),

    getOutgoingTransfers: builder.query<
      ResponseDto<{
        transfers: any[];
        meta: {
          total: number;
          page: number;
          limit: number;
          totalPages: number;
          hasNextPage: boolean;
          hasPrevPage: boolean;
        };
      }>,
      { schoolId: string; status?: string; page?: number; limit?: number; schoolType?: string }
    >({
      query: ({ schoolId, status, page = 1, limit = 20, schoolType }) => {
        const queryParams = new URLSearchParams();
        if (status) queryParams.append('status', status);
        if (page) queryParams.append('page', page.toString());
        if (limit) queryParams.append('limit', limit.toString());
        if (schoolType) queryParams.append('schoolType', schoolType);
        const queryString = queryParams.toString();
        return {
          url: `/schools/${schoolId}/transfers/outgoing${queryString ? `?${queryString}` : ''}`,
          method: 'GET',
        };
      },
      providesTags: ['Transfer'],
    }),

    revokeTac: builder.mutation<
      ResponseDto<{ message: string }>,
      { schoolId: string; transferId: string }
    >({
      query: ({ schoolId, transferId }) => ({
        url: `/schools/${schoolId}/transfers/outgoing/${transferId}/revoke`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Transfer'],
    }),

    getTransferHistoricalGrades: builder.query<
      ResponseDto<{
        student: any;
        enrollments: any[];
        fromSchool: any;
        transfer: any;
      }>,
      { schoolId: string; transferId: string }
    >({
      query: ({ schoolId, transferId }) => ({
        url: `/schools/${schoolId}/transfers/outgoing/${transferId}/historical-grades`,
        method: 'GET',
      }),
      providesTags: (result, error, { transferId }) => [
        { type: 'Transfer', id: transferId },
        { type: 'Transfer', id: `${transferId}-grades` },
      ],
    }),

    initiateTransfer: builder.mutation<
      ResponseDto<{
        transferId: string;
        studentData: {
          student: any;
          enrollment: any;
          grades: any[];
          fromSchool: { id: string; name: string };
        };
        message: string;
      }>,
      { schoolId: string; tac: string; studentId: string }
    >({
      query: ({ schoolId, tac, studentId }) => ({
        url: `/schools/${schoolId}/transfers/incoming/initiate`,
        method: 'POST',
        body: { tac, studentId },
      }),
      invalidatesTags: ['Transfer', 'Student'],
    }),

    getIncomingTransfers: builder.query<
      ResponseDto<{
        transfers: any[];
        meta: {
          total: number;
          page: number;
          limit: number;
          totalPages: number;
          hasNextPage: boolean;
          hasPrevPage: boolean;
        };
      }>,
      { schoolId: string; status?: string; page?: number; limit?: number; schoolType?: string }
    >({
      query: ({ schoolId, status, page = 1, limit = 20, schoolType }) => {
        const queryParams = new URLSearchParams();
        if (status) queryParams.append('status', status);
        if (page) queryParams.append('page', page.toString());
        if (limit) queryParams.append('limit', limit.toString());
        if (schoolType) queryParams.append('schoolType', schoolType);
        const queryString = queryParams.toString();
        return {
          url: `/schools/${schoolId}/transfers/incoming${queryString ? `?${queryString}` : ''}`,
          method: 'GET',
        };
      },
      providesTags: ['Transfer'],
    }),

    /** A transfer this school started but hasn't finished: the same preview as when the code was entered */
    getIncomingTransfer: builder.query<ResponseDto<{ transferId: string; studentData: any; message: string }>, { schoolId: string; transferId: string }>({
      query: ({ schoolId, transferId }) => `/schools/${schoolId}/transfers/incoming/${transferId}`,
      providesTags: ['Transfer'],
    }),

    getRecentlyAcceptedTransfers: builder.query<
      ResponseDto<{
        items: Array<{
          id: string;
          completedAt: string | null;
          student: {
            id: string;
            uid: string;
            firstName: string;
            middleName?: string | null;
            lastName: string;
            dateOfBirth: string;
            profileImage?: string | null;
            email?: string | null;
            phone?: string | null;
          };
          fromSchool: { id: string; name: string };
          targetEnrollment: {
            id: string;
            classLevel: string;
            academicYear: string;
            classArmName: string | null;
          } | null;
          sourceEnrollment: {
            classLevel: string;
            academicYear: string;
          } | null;
          performanceSummary: { gradeCount: number; averagePercentage: number | null };
        }>;
        meta: {
          total: number;
          page: number;
          limit: number;
          totalPages: number;
          hasNextPage: boolean;
          hasPrevPage: boolean;
        };
      }>,
      { schoolId: string; page?: number; limit?: number }
    >({
      query: ({ schoolId, page = 1, limit = 20 }) => {
        const queryParams = new URLSearchParams();
        queryParams.append('page', page.toString());
        queryParams.append('limit', limit.toString());
        return {
          url: `/schools/${schoolId}/transfers/recently-accepted?${queryParams.toString()}`,
          method: 'GET',
        };
      },
      providesTags: ['Transfer'],
    }),

    completeTransfer: builder.mutation<
      ResponseDto<{
        transferId: string;
        newEnrollmentId: string;
        message: string;
      }>,
      {
        schoolId: string;
        transferId: string;
        targetClassLevel: string;
        academicYear?: string;
        classId?: string;
        classArmId?: string;
      }
    >({
      query: ({ schoolId, transferId, targetClassLevel, academicYear, classId, classArmId }) => ({
        url: `/schools/${schoolId}/transfers/incoming/${transferId}/complete`,
        method: 'POST',
        body: { targetClassLevel, academicYear: academicYear || undefined, classId: classId || undefined, classArmId: classArmId || undefined },
      }),
      invalidatesTags: ['Transfer', 'Student'],
    }),

    rejectTransfer: builder.mutation<
      ResponseDto<{ message: string }>,
      { schoolId: string; transferId: string; reason: string }
    >({
      query: ({ schoolId, transferId, reason }) => ({
        url: `/schools/${schoolId}/transfers/incoming/${transferId}/reject`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: ['Transfer'],
    }),

    // Assessment Endpoints
    createAssessment: builder.mutation<ResponseDto<Assessment>, { schoolId: string; classId: string; dto: CreateAssessmentDto }>({
      query: ({ schoolId, classId, dto }) => ({
        url: `/schools/${schoolId}/classes/${classId}/assessments`,
        method: 'POST',
        body: dto,
      }),
      invalidatesTags: ['Assessments'],
    }),
    getClassAssessments: builder.query<ResponseDto<Assessment[]>, { schoolId: string; classId: string; termId?: string; studentId?: string }>({
      query: ({ schoolId, classId, termId, studentId }) => {
        const params = new URLSearchParams();
        if (termId) params.append('termId', termId);
        if (studentId) params.append('studentId', studentId);
        const queryString = params.toString();
        return {
          url: `/schools/${schoolId}/classes/${classId}/assessments${queryString ? `?${queryString}` : ''}`,
        };
      },
      providesTags: ['Assessments'],
    }),
    getAssessmentById: builder.query<ResponseDto<Assessment>, { schoolId: string; assessmentId: string }>({
      query: ({ schoolId, assessmentId }) => `/schools/${schoolId}/assessments/${assessmentId}`,
      providesTags: (_result, _error, { assessmentId }) => [{ type: 'Assessments', id: assessmentId }],
    }),
    submitAssessment: builder.mutation<ResponseDto<AssessmentSubmission>, { schoolId: string; assessmentId: string; dto: SubmitAssessmentDto }>({
      query: ({ schoolId, assessmentId, dto }) => ({
        url: `/schools/${schoolId}/assessments/${assessmentId}/submit`,
        method: 'POST',
        body: dto,
      }),
      invalidatesTags: ['Assessments'],
    }),
    getAssessmentSubmission: builder.query<ResponseDto<AssessmentSubmission>, { schoolId: string; submissionId: string }>({
      query: ({ schoolId, submissionId }) => `/schools/${schoolId}/assessments/submissions/${submissionId}`,
      providesTags: (_result, _error, { submissionId }) => [{ type: 'Submissions', id: submissionId }],
    }),
    gradeAssessmentSubmission: builder.mutation<ResponseDto<AssessmentSubmission>, { schoolId: string; submissionId: string; dto: GradeSubmissionDto }>({
      query: ({ schoolId, submissionId, dto }) => ({
        url: `/schools/${schoolId}/assessments/submissions/${submissionId}/grade`,
        method: 'POST',
        body: dto,
      }),
      invalidatesTags: ['Submissions', 'Assessments', 'Grades'],
    }),
    deleteAssessment: builder.mutation<ResponseDto<void>, { schoolId: string; assessmentId: string }>({
      query: ({ schoolId, assessmentId }) => ({
        url: `/schools/${schoolId}/assessments/${assessmentId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Assessments'],
    }),
    startAssessment: builder.mutation<ResponseDto<StartAssessmentResponse>, { schoolId: string; assessmentId: string }>({
      query: ({ schoolId, assessmentId }) => ({
        url: `/schools/${schoolId}/assessments/${assessmentId}/start`,
        method: 'POST',
      }),
      invalidatesTags: ['Assessments'],
    }),
    logAssessmentViolation: builder.mutation<ResponseDto<void>, { schoolId: string; assessmentId: string; dto: LogViolationDto }>({
      query: ({ schoolId, assessmentId, dto }) => ({
        url: `/schools/${schoolId}/assessments/${assessmentId}/violation`,
        method: 'POST',
        body: dto,
      }),
    }),
    // Attendance Endpoints
    markAttendance: builder.mutation<ResponseDto<any>, { schoolId: string; attendanceData: any }>({
      query: ({ schoolId, attendanceData }) => ({
        url: `/schools/${schoolId}/attendance`,
        method: 'POST',
        body: attendanceData,
      }),
      invalidatesTags: ['Attendance'],
    }),
    markBulkAttendance: builder.mutation<ResponseDto<any[]>, { schoolId: string; attendanceData: any }>({
      query: ({ schoolId, attendanceData }) => ({
        url: `/schools/${schoolId}/attendance/bulk`,
        method: 'POST',
        body: attendanceData,
      }),
      invalidatesTags: ['Attendance'],
    }),
    getClassAttendance: builder.query<ResponseDto<any[]>, { schoolId: string; classId: string; classType: 'CLASS' | 'CLASS_ARM'; date: string }>({
      query: ({ schoolId, classId, classType, date }) => ({
        url: `/schools/${schoolId}/attendance/classes/${classId}`,
        params: { classType, date },
      }),
      providesTags: ['Attendance'],
    }),
    getClassAttendanceSummary: builder.query<ResponseDto<any[]>, { schoolId: string; classId: string; classType: 'CLASS' | 'CLASS_ARM'; startDate: string; endDate: string }>({
      query: ({ schoolId, classId, classType, startDate, endDate }) => ({
        url: `/schools/${schoolId}/attendance/classes/${classId}/summary`,
        params: { classType, startDate, endDate },
      }),
      providesTags: ['Attendance'],
    }),

    getSchemesSummary: builder.query<any[], { schoolId: string; classLevelId: string; termId: string }>({
      query: ({ schoolId, classLevelId, termId }) => ({
        url: `schools/${schoolId}/curriculum/class-level/${classLevelId}/schemes-summary`,
        params: { termId },
      }),
      providesTags: (result, error, { classLevelId }) => [{ type: 'Curriculum', id: `SCHEME_SUMMARY_${classLevelId}` }],
      transformResponse: (response: ResponseDto<any[]>) => response.data,
      keepUnusedDataFor: 300,
    }),

    setupSchemeOfWork: builder.mutation<any, { schoolId: string; body: any }>({
      query: ({ schoolId, body }) => ({
        url: `schools/${schoolId}/curriculum/schemes/setup`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (result, error, { body }) => [
        { type: 'Curriculum', id: `SCHEME_SUMMARY_${body.classLevelId}` },
        'Curriculum',
      ],
    }),

    setupSchemesBulk: builder.mutation<
      { added: number; replaced: number; failed: { subjectId: string; error: string }[] },
      {
        schoolId: string;
        body: {
          classLevelId: string;
          termId: string;
          classId?: string;
          forceOverwrite?: boolean;
          items: { subjectId: string; agoraCurriculumId: string }[];
        };
      }
    >({
      query: ({ schoolId, body }) => ({
        url: `schools/${schoolId}/curriculum/schemes/setup-bulk`,
        method: 'POST',
        body,
      }),
      transformResponse: (
        response: ResponseDto<{ added: number; replaced: number; failed: { subjectId: string; error: string }[] }>,
      ) => response.data,
      invalidatesTags: (result, error, { body }) => [
        { type: 'Curriculum', id: `SCHEME_SUMMARY_${body.classLevelId}` },
        'Curriculum',
      ],
    }),

    cancelSchemeOfWork: builder.mutation<any, { schoolId: string; schemeId: string; classLevelId: string }>({
      query: ({ schoolId, schemeId }) => ({
        url: `schools/${schoolId}/curriculum/schemes/${schemeId}/cancel`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, { classLevelId }) => [
        { type: 'Curriculum', id: `SCHEME_SUMMARY_${classLevelId}` },
        'Curriculum',
      ],
    }),

    deleteSchemeOfWork: builder.mutation<void, { schoolId: string; schemeId: string; classLevelId: string }>({
      query: ({ schoolId, schemeId }) => ({
        url: `schools/${schoolId}/curriculum/schemes/${schemeId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (result, error, { classLevelId }) => [
        { type: 'Curriculum', id: `SCHEME_SUMMARY_${classLevelId}` },
        'Curriculum',
      ],
    }),

    getSchemeOfWorkById: builder.query<Curriculum, { schoolId: string; schemeId: string }>({
      query: ({ schoolId, schemeId }) => ({
        url: `schools/${schoolId}/curriculum/schemes/${schemeId}`,
      }),
      transformResponse: (response: ResponseDto<Curriculum>) => response.data,
      providesTags: (result, error, { schemeId }) => [{ type: 'Curriculum', id: schemeId }],
    }),

    replaceSchemeWeeks: builder.mutation<
      Curriculum,
      {
        schoolId: string;
        schemeId: string;
        weeks: Array<{
          id?: string;
          topic: string;
          subTopics?: string[];
          objectives?: string[];
          activities?: string[];
          resources?: string[];
          assessment?: string | null;
        }>;
      }
    >({
      query: ({ schoolId, schemeId, weeks }) => ({
        url: `schools/${schoolId}/curriculum/schemes/${schemeId}/weeks`,
        method: 'PUT',
        body: { weeks },
      }),
      transformResponse: (response: ResponseDto<Curriculum>) => response.data,
      invalidatesTags: (result, error, { schemeId }) => [
        { type: 'Curriculum', id: schemeId },
        'Curriculum',
        'SchemeOfWork',
      ],
    }),

    getAgoraLibrary: builder.query<any[], { schoolId: string; subjectId: string; gradeLevel: string }>({
      query: ({ schoolId, subjectId, gradeLevel }) => ({
        url: `schools/${schoolId}/curriculum/agora-library`,
        params: { subjectId, gradeLevel },
      }),
      transformResponse: (response: ResponseDto<any[]>) => response.data,
    }),

    getAgoraCatalog: builder.query<
      {
        instructionalWeeks: number;
        gradeLevel: string;
        termNumber: number;
        subjects: any[];
        templates: any[];
      },
      { schoolId: string; classLevelId: string; termId: string }
    >({
      query: ({ schoolId, classLevelId, termId }) => ({
        url: `schools/${schoolId}/curriculum/agora-catalog`,
        params: { classLevelId, termId },
      }),
      transformResponse: (
        response: ResponseDto<{
          instructionalWeeks: number;
          gradeLevel: string;
          termNumber: number;
          subjects: any[];
          templates: any[];
        }>,
      ) => response.data,
      providesTags: (result, error, { classLevelId }) => [
        { type: 'Curriculum', id: `SCHEME_SUMMARY_${classLevelId}` },
      ],
      keepUnusedDataFor: 300,
    }),

    getAgoraCurriculumPreview: builder.query<any, { schoolId: string; curriculumId: string }>({
      query: ({ schoolId, curriculumId }) => ({
        url: `schools/${schoolId}/curriculum/agora/${curriculumId}/preview`,
      }),
      transformResponse: (response: ResponseDto<any>) => response.data,
      providesTags: (result, error, { curriculumId }) => [{ type: 'Curriculum', id: `PREVIEW_${curriculumId}` }],
    }),
    // Bud library (subject bank)
    getAgoraSubjects: builder.query<ResponseDto<AgoraSubject[]>, { schoolId: string; schoolType?: string; category?: string }>({
      query: ({ schoolId, schoolType, category }) => ({
        url: `/schools/${schoolId}/curriculum/agora/subjects`,
        params: { schoolType, category },
      }),
      providesTags: ['Curriculum'],
    }),
    // ============================================
    // School Private Source Library
    // ============================================
    getSchoolCurriculumDocs: builder.query<ResponseDto<SchoolCurriculumDoc[]>, { schoolId: string; subjectId?: string }>({
      query: ({ schoolId, subjectId }) => ({
        url: `/schools/${schoolId}/curriculum/documents`,
        params: { subjectId },
      }),
      providesTags: (result) => 
        result 
          ? [...(result.data || []).map(({ id }) => ({ type: 'Curriculum' as const, id })), 'Curriculum']
          : ['Curriculum'],
    }),

    uploadSchoolCurriculumDoc: builder.mutation<ResponseDto<SchoolCurriculumDoc>, { schoolId: string; subjectId: string; gradeLevel: string; termNumber?: number; file: File }>({
      queryFn: async ({ schoolId, subjectId, gradeLevel, termNumber, file }, _api, _extraOptions, baseQuery) => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('subjectId', subjectId);
        formData.append('gradeLevel', gradeLevel);
        formData.append('sourceType', 'FILE_UPLOAD');
        if (termNumber) formData.append('termNumber', termNumber.toString());

        const state = _api.getState() as { auth: { token?: string | null } };
        const token = state?.auth?.token;

        const envUrl = typeof process !== 'undefined' && (process.env.NEXT_PUBLIC_API_URL || (process as any).env.NEXT_PUBLIC_API_URL);
        const baseUrl = envUrl || 'http://localhost:4000';
        const url = `${baseUrl}/schools/${schoolId}/curriculum/documents/upload`;

        const headers: HeadersInit = {};
        if (token) {
          headers['authorization'] = `Bearer ${token}`;
        }

        try {
          const response = await fetch(url, {
            method: 'POST',
            headers,
            body: formData,
          });

          if (!response.ok) {
            const error = await response.json().catch(() => ({ message: 'Upload failed' }));
            return { error: { status: response.status, data: error } };
          }

          const data = await response.json();
          return { data };
        } catch (error: any) {
          return { error: { status: 'FETCH_ERROR', error: error.message } };
        }
      },
      invalidatesTags: ['Curriculum'],
    }),

    deleteSchoolCurriculumDoc: builder.mutation<void, { schoolId: string; docId: string }>({
      query: ({ schoolId, docId }) => ({
        url: `/schools/${schoolId}/curriculum/documents/${docId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Curriculum'],
    }),
    reassignStudent: builder.mutation<ResponseDto<any>, { schoolId: string; studentId: string; reassign: ReassignStudentDto }>({
      query: ({ schoolId, studentId, reassign }) => ({
        url: `/schools/${schoolId}/students/${studentId}/reassign`,
        method: 'POST',
        body: reassign,
      }),
      invalidatesTags: (result, error, { studentId }) => [
        { type: 'Student', id: 'LIST' },
        { type: 'Student', id: studentId },
        { type: 'Class', id: 'LIST' },
      ],
    }),

    // ── School CSV Export ─────────────────────────────────────────────────────
    exportRoster: builder.query<string, { schoolId: string; academicYear: string }>({
      query: ({ schoolId, academicYear }) => ({
        url: `/schools/${schoolId}/export/roster?academicYear=${encodeURIComponent(academicYear)}`,
        responseHandler: toObjectUrl,
        cache: 'no-cache',
      }),
      keepUnusedDataFor: 0,
    }),

    exportAttendanceCsv: builder.query<string, { schoolId: string; classId: string; classType?: string; termId: string }>({
      query: ({ schoolId, classId, classType = 'CLASS_ARM', termId }) => ({
        url: `/schools/${schoolId}/export/attendance?classId=${classId}&classType=${classType}&termId=${termId}`,
        responseHandler: toObjectUrl,
        cache: 'no-cache',
      }),
      keepUnusedDataFor: 0,
    }),

    exportGradesCsv: builder.query<string, { schoolId: string; classId: string; termId: string }>({
      query: ({ schoolId, classId, termId }) => ({
        url: `/schools/${schoolId}/export/grades?classId=${classId}&termId=${termId}`,
        responseHandler: toObjectUrl,
        cache: 'no-cache',
      }),
      keepUnusedDataFor: 0,
    }),

    exportFeesCsv: builder.query<string, { schoolId: string; termId: string }>({
      query: ({ schoolId, termId }) => ({
        url: `/schools/${schoolId}/export/fees?termId=${termId}`,
        responseHandler: toObjectUrl,
        cache: 'no-cache',
      }),
      keepUnusedDataFor: 0,
    }),

    // ── Student PDF Export ────────────────────────────────────────────────────
    exportReportCard: builder.query<string, { termId: string }>({
      query: ({ termId }) => ({
        url: `/students/me/export/report-card?termId=${termId}`,
        responseHandler: toObjectUrl,
        cache: 'no-cache',
      }),
      keepUnusedDataFor: 0,
    }),

    exportAttendancePdf: builder.query<string, { termId: string }>({
      query: ({ termId }) => ({
        url: `/students/me/export/attendance?termId=${termId}`,
        responseHandler: toObjectUrl,
        cache: 'no-cache',
      }),
      keepUnusedDataFor: 0,
    }),

    exportTranscriptPdf: builder.query<string, void>({
      query: () => ({
        url: '/students/me/export/transcript',
        responseHandler: toObjectUrl,
        cache: 'no-cache',
      }),
      keepUnusedDataFor: 0,
    }),

    // ── Cloud Backup ──────────────────────────────────────────────────────────
    getBackupStatus: builder.query<BackupStatus, { schoolId: string; provider: string }>({
      query: ({ schoolId, provider }) =>
        `/schools/${schoolId}/export/backup/${provider.toLowerCase().replace(/_/g, '-')}/status`,
      providesTags: (_result, _err, { provider }) => [{ type: 'BackupStatus' as const, id: provider }],
    }),

    getBackupAuthUrl: builder.query<OAuthUrlResponse, { schoolId: string; provider: 'google-drive' | 'dropbox' }>({
      query: ({ schoolId, provider }) => `/schools/${schoolId}/export/backup/${provider}/auth`,
    }),

    disconnectBackup: builder.mutation<void, { schoolId: string; provider: string }>({
      query: ({ schoolId, provider }) => ({
        url: `/schools/${schoolId}/export/backup/${provider.toLowerCase().replace(/_/g, '-')}/disconnect`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _err, { provider }) => [{ type: 'BackupStatus' as const, id: provider }],
    }),

    connectMegaBackup: builder.mutation<void, { schoolId: string; email: string; password: string }>({
      query: ({ schoolId, email, password }) => ({
        url: `/schools/${schoolId}/export/backup/mega/connect`,
        method: 'POST',
        body: { email, password },
      }),
      invalidatesTags: [{ type: 'BackupStatus' as const, id: 'MEGA' }],
    }),

    triggerBackup: builder.mutation<void, { schoolId: string; provider: string }>({
      query: ({ schoolId, provider }) => ({
        url: `/schools/${schoolId}/export/backup/${provider.toLowerCase().replace(/_/g, '-')}/backup-now`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _err, { provider }) => [{ type: 'BackupStatus' as const, id: provider }],
    }),
  }),
});

export const {
  useGetMySchoolQuery,
  useScheduleSchoolCloseMutation,
  useCancelSchoolCloseMutation,
  useReactivateMySchoolMutation,
  useGetClosureTacMutation,
  useSwitchStudentSchoolMutation,
  useUploadSchoolLogoMutation,
  useUpdateMySchoolMutation,
  useRequestEditTokenMutation,
  useVerifyEditTokenMutation,
  useGetSchoolAdminDashboardQuery,
  useGetSchoolAdminDashboardChartsQuery,
  useGetSetupProgressQuery,
  useGetStaffListQuery,
  useGetStaffMemberQuery,
  useDeleteAdminMutation,
  useDeleteTeacherMutation,
  // Teacher Subject hooks
  useGetTeacherSubjectsQuery,
  useGetTeacherWithSubjectsQuery,
  useUpdateTeacherSubjectsMutation,
  useAddTeacherSubjectMutation,
  useRemoveTeacherSubjectMutation,
  useGetAssignableSubjectsQuery,
  useGetClassesQuery,
  useGetClassByIdQuery,
  useCreateClassMutation,
  useUpdateClassMutation,
  useDeleteClassMutation,
  useGetClassRemovalCheckQuery,
  useAssignTeacherToClassMutation,
  useRemoveTeacherFromClassMutation,
  // Session hooks
  useGetTermsQuery,
  useGetSessionsQuery,
  useGetActiveSessionQuery,
  useGetYearOverviewQuery,
  useGetPromotionPreviewQuery,
  useCreateTermMutation,
  useStartNewTermMutation,
  useMigrateStudentsMutation,
  useEndTermMutation,
  useReactivateTermMutation,
  useCancelTermEndingMutation,
  useEndSessionMutation,
  useUpdateSessionDatesMutation,
  useUpdateTermDatesMutation,
  // Timetable hooks
  useGetTimetableForClassArmQuery,
  useGetTimetableForTeacherQuery,
  useGetPublishedExamTimetableQuery,
  useGetExamTimetableQuery,
  useCreateExamTimetableSlotMutation,
  useUpdateExamTimetableSlotMutation,
  useDeleteExamTimetableSlotMutation,
  usePublishExamTimetableMutation,
  useUnpublishExamTimetableMutation,
  useGetTimetableForClassQuery,
  useGetTimetablesForSchoolTypeQuery,
  useCreateTimetablePeriodMutation,
  useUpdateTimetablePeriodMutation,
  useDeleteTimetablePeriodMutation,
  useDeleteTimetableForClassMutation,
  useCreateMasterScheduleMutation,
  useReplaceTimetableMutation,
  usePreviewCurateTimetableMutation,
  useApplyCurateTimetableMutation,
  useApplyCurateAllMutation,
  useCopyTermTimetablesMutation,
  useRetimeTermTimetablesMutation,
  // Resource hooks
  useGetClassLevelsQuery,
  useGetClassArmsQuery,
  useCreateClassArmMutation,
  useGenerateDefaultClassesMutation,
  // Faculty endpoints
  useGetFacultiesQuery,
  useGetFacultyQuery,
  useCreateFacultyMutation,
  useUpdateFacultyMutation,
  useDeleteFacultyMutation,
  useGenerateDefaultFacultiesMutation,
  useGenerateDepartmentsForFacultyMutation,
  // Department endpoints
  useGetDepartmentsQuery,
  useGetDepartmentQuery,
  useCreateDepartmentMutation,
  useUpdateDepartmentMutation,
  useDeleteDepartmentMutation,
  useGetDepartmentLevelsQuery,
  useGenerateDepartmentLevelsMutation,
  // Level endpoints (Tertiary)
  useGetLevelQuery,
  useGetLevelStudentsQuery,
  useGetLevelCoursesQuery,
  useGetLevelTimetableQuery,
  useGetLevelCurriculumQuery,
  useGetLevelResourcesQuery,
  // Subject endpoints
  useGetSubjectsQuery,
  useGetSubjectPlanQuery,
  useGetSubjectTracksQuery,
  useSetUpSubjectTracksMutation,
  useSaveSubjectTracksMutation,
  useGetSubjectChoicesQuery,
  useSaveSubjectChoicesMutation,
  useSaveOptionBlocksMutation,
  useGetTeachingBoardQuery,
  useSaveTeachingChangesMutation,
  useUpdateTeacherLoadMutation,
  useSaveSubjectPlanChangesMutation,
  useStartSubjectPlanFromTemplateMutation,
  useCreateSubjectMutation,
  useUpdateSubjectMutation,
  useDeleteSubjectMutation,
  useBulkDeleteSubjectsMutation,
  useAssignTeacherToSubjectMutation,
  useRemoveTeacherFromSubjectMutation,
  useAutoGenerateSubjectsMutation,
  usePreviewAutoGenerateSubjectsQuery,
  useGetSubjectClassAssignmentsQuery,
  useBulkAssignTeachersToClassesMutation,
  useRemoveClassSubjectAssignmentMutation,
  // Teacher workload endpoints
  useGetTeacherWorkloadsQuery,
  useGetLeastLoadedTeacherQuery,
  useGetTeacherTimetableClassesQuery,
  useGetRoomsQuery,
  useCreateRoomMutation,
  useGetCoursesQuery,
  // Event hooks
  useGetEventsQuery,
  useGetUpcomingEventsQuery,
  useCreateEventMutation,
  useImportNigerianHolidaysMutation,
  useUpdateEventMutation,
  useDeleteEventMutation,
  useGetGoogleCalendarStatusQuery,
  useConnectGoogleCalendarMutation,
  useDisconnectGoogleCalendarMutation,
  // Class Resource hooks
  useGetClassResourcesQuery,
  useUploadClassResourceMutation,
  useDeleteClassResourceMutation,
  // Agora Curriculum hooks
  useGetAgoraTemplateQuery,
  // Timetable-Driven Curriculum hooks
  useGetSubjectsFromTimetableQuery,
  useGetCurriculaSummaryQuery,
  // Curriculum CRUD hooks
  useGetCurriculumForClassQuery,
  useGetCurriculumByIdQuery,
  useCreateCurriculumMutation,
  useGenerateCurriculumMutation,
  useBulkGenerateCurriculumMutation,
  useUpdateCurriculumMutation,
  useDeleteCurriculumMutation,
  // Curriculum Status hooks
  useSubmitCurriculumForApprovalMutation,
  useApproveCurriculumMutation,
  useRejectCurriculumMutation,
  useActivateCurriculumMutation,
  // Curriculum Progress hooks
  useMarkWeekCompleteMutation,
  useMarkWeekInProgressMutation,
  useSkipWeekMutation,
  // Grade hooks
  useCreateGradeMutation,
  useBulkCreateGradesMutation,
  useGetClassGradesQuery,
  useGetClassGradesGroupedByStudentsQuery,
  useGetStudentGradesQuery,
  useUpdateGradeMutation,
  useDeleteGradeMutation,
  // Teacher hooks
  useGetMyTeacherProfileQuery,
  useGetMyTeacherSchoolQuery,
  useGetTeacherSubjectsForClassQuery,
  useGetMyClassesQuery,
  useGetClassStudentsQuery,
  // Student hooks
  useGetMyStudentProfileQuery,
  useGetMyStudentEnrollmentsQuery,
  useGetMyStudentClassesQuery,
  useGetMyClassmatesQuery,
  useGetMyStudentTimetableQuery,
  useGetMyStudentExamTimetableQuery,
  useGetMyStudentGradesQuery,
  useGetMyStudentAttendanceQuery,
  useGetMyStudentResourcesQuery,
  useGetMyStudentPersonalResourcesQuery,
  useUploadPersonalResourceMutation,
  useDeletePersonalResourceMutation,
  useGetMyStudentCalendarQuery,
  useGetMyStudentTranscriptQuery,
  useGetMyStudentTransfersQuery,
  useGetMyStudentSchoolQuery,
  useGetMyStudentDashboardStatsQuery,
  // Student Admission hooks
  useAdmitStudentMutation,
  useGetAdmissionApplicationsQuery,
  useApproveAdmissionApplicationMutation,
  useRejectAdmissionApplicationMutation,
  // Student hooks
  useGetStudentsQuery,
  useGetStudentByIdQuery,
  useGetStudentsByClassQuery,
  // Permission hooks
  useGetAllPermissionsQuery,
  useGetMyPermissionsQuery,
  useGetAdminPermissionsQuery,
  useAssignPermissionsMutation,
  // Password reset hooks
  useResendPasswordResetForStaffMutation,
  useResendPasswordResetForStudentMutation,
  useUploadStudentImageMutation,
  useUpdateStudentMutation,
  // Bulk import hooks
  useBulkImportStaffMutation,
  useBulkImportStudentsMutation,
  // Transfer hooks
  useGenerateTacMutation,
  useGetOutgoingTransfersQuery,
  useGetTransferHistoricalGradesQuery,
  useRevokeTacMutation,
  useInitiateTransferMutation,
  useGetIncomingTransfersQuery,
  useGetRecentlyAcceptedTransfersQuery,
  useGetIncomingTransferQuery,
  useGetAdmissionFeePreviewQuery,
  useLazyGetIncomingTransferQuery,
  useCompleteTransferMutation,
  useRejectTransferMutation,
  // Assessment hooks
  useCreateAssessmentMutation,
  useGetClassAssessmentsQuery,
  useGetAssessmentByIdQuery,
  useSubmitAssessmentMutation,
  useGetAssessmentSubmissionQuery,
  useGradeAssessmentSubmissionMutation,
  useDeleteAssessmentMutation,
  useStartAssessmentMutation,
  useLogAssessmentViolationMutation,
  // Attendance hooks
  useMarkBulkAttendanceMutation,
  useMarkAttendanceMutation,
  useGetClassAttendanceQuery,
  useGetClassAttendanceSummaryQuery,
  // Scheme of Work hooks
  useGetSchemeOfWorkForClassQuery,
  useUpdateSchemeOfWorkWeekMutation,
  useUploadSchemeOfWorkLessonNoteMutation,
  useGetSchemesSummaryQuery,
  useSetupSchemeOfWorkMutation,
  useSetupSchemesBulkMutation,
  useCancelSchemeOfWorkMutation,
  useGetSchemeOfWorkByIdQuery,
  useReplaceSchemeWeeksMutation,
  useDeleteSchemeOfWorkMutation,
  useGetAgoraLibraryQuery,
  useGetAgoraCatalogQuery,
  useGetAgoraCurriculumPreviewQuery,
  // School document library
  useGetSchoolCurriculumDocsQuery,
  useUploadSchoolCurriculumDocMutation,
  useDeleteSchoolCurriculumDocMutation,
  useGetAgoraSubjectsQuery,
  useReassignStudentMutation,
  // Export hooks
  useLazyExportRosterQuery,
  useLazyExportAttendanceCsvQuery,
  useLazyExportGradesCsvQuery,
  useLazyExportFeesCsvQuery,
  useLazyExportReportCardQuery,
  useLazyExportAttendancePdfQuery,
  useLazyExportTranscriptPdfQuery,
  // Backup hooks
  useGetBackupStatusQuery,
  useLazyGetBackupAuthUrlQuery,
  useDisconnectBackupMutation,
  useConnectMegaBackupMutation,
  useTriggerBackupMutation,
} = schoolAdminApi;

