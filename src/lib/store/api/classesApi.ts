import { apiSlice } from './apiSlice';

interface R<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface TeacherBrief {
  id: string;
  name: string;
  photo: string | null;
}

export interface ClassSubjectRow {
  subjectId: string;
  name: string;
  kind: string;
  periods: number;
  scheduled: number;
  teacher: TeacherBrief | null;
  viaClassTeacher: boolean;
  block: string | null;
}

export interface ClassTeaching {
  classArmId: string;
  className: string;
  section: 'PRIMARY' | 'SECONDARY';
  session: { id: string; name: string } | null;
  formTeacher: TeacherBrief | null;
  subjects: ClassSubjectRow[];
}

type Flag = { studentId: string; name: string; className: string };

/** How one class is doing this term (GET /classes/:id/hub) */
export interface ClassHub {
  arm: { id: string; name: string; levelId: string; section: string; academicYear: string; formTeacher: { id: string; name: string } | null };
  term: { id: string; name: string; startDate: string } | null;
  students: { total: number; boys: number; girls: number };
  attendance: {
    term: { id: string; name: string } | null;
    today: string;
    schoolDay: boolean;
    minPercent: number;
    registersTaken?: number;
    schoolDaysSoFar?: number;
    inSchoolPercent?: number | null;
    todayTaken?: boolean;
    todayAbsent?: number;
    absentRuns?: Array<Flag & { days: number }>;
    belowMinimum?: Array<Flag & { present: number; marked: number; percent: number }>;
  } | null;
  results: { status: 'OPEN' | 'CHECKED' | 'RELEASED'; releasedAt: string | null; submitted: number; returned: number; started: number } | null;
  lastReleased: { termId: string; termName: string; average: number | null; students: number } | null;
  timetable: { lessonsPerWeek: number; subjects: number; withoutTeacher: number } | null;
  fees: { billed: number; paid: number; owing: number; studentsOwing: number; invoices: number } | null;
}

export const classesApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    /** Who teaches what in a class arm this session: the same record as the who-teaches board */
    getClassTeaching: builder.query<R<ClassTeaching>, { schoolId: string; classId: string }>({
      query: ({ schoolId, classId }) => `/schools/${schoolId}/classes/${classId}/teaching`,
      providesTags: (_r, _e, { classId }) => ['TeachingBoard', { type: 'Class', id: classId }],
    }),
    getClassHub: builder.query<R<ClassHub>, { schoolId: string; classId: string }>({
      query: ({ schoolId, classId }) => `/schools/${schoolId}/classes/${classId}/hub`,
      providesTags: (_r, _e, { classId }) => ['Attendance', 'Results', 'Timetable', { type: 'Class', id: classId }],
    }),
  }),
});

export const { useGetClassTeachingQuery, useGetClassHubQuery } = classesApi;
