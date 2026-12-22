import { apiSlice } from './apiSlice';

interface R<T> {
  success: boolean;
  data: T;
  message?: string;
}

export type RegisterStudent = {
  enrollmentId: string;
  studentId: string;
  name: string;
  photo: string | null;
  status: string | null;
  remarks: string | null;
  /** Absences in a row before this day */
  absentBefore: number;
};

export type Register = {
  date: string;
  today: string;
  arm: { id: string; name: string; section: string };
  term: { id: string; name: string } | null;
  schoolDay: boolean;
  reason: string | null;
  taken: boolean;
  complete: boolean;
  markedAt: string | null;
  markedBy: string | null;
  canEdit: boolean;
  cannotEditReason: string | null;
  editableUntil: string | null;
  statuses: string[];
  counts: { present: number; absent: number; late: number; other: number };
  students: RegisterStudent[];
};

export type AttendanceClass = {
  classArmId: string;
  name: string;
  formTeacher: string | null;
  students: number;
  taken: boolean;
  marked: number;
  present: number;
  absent: number;
  late: number;
  other: number;
};

export type AttendanceStudentFlag = { studentId: string; name: string; className: string };

export type AttendanceDay = {
  date: string;
  today: string;
  section: string;
  schoolDay: boolean;
  reason: string | null;
  term: { id: string; name: string } | null;
  minPercent: number;
  totals: { classes: number; taken: number; students: number; present: number; absent: number; late: number; other: number };
  classes: AttendanceClass[];
  absentRuns: Array<AttendanceStudentFlag & { days: number }>;
  belowMinimum: Array<AttendanceStudentFlag & { present: number; marked: number; percent: number }>;
};

export const attendanceApi = apiSlice.injectEndpoints({
  endpoints: (b) => ({
    getRegister: b.query<R<Register>, { schoolId: string; classArmId: string; date?: string }>({
      query: ({ schoolId, classArmId, date }) => ({ url: `/schools/${schoolId}/attendance/register`, params: { classArmId, ...(date ? { date } : {}) } }),
      providesTags: (_r, _e, a) => [{ type: 'Attendance', id: `${a.classArmId}:${a.date ?? 'today'}` }, 'Attendance'],
    }),
    saveRegister: b.mutation<
      R<Register>,
      { schoolId: string; classArmId: string; date: string; entries: Array<{ enrollmentId: string; status: string; remarks?: string | null }> }
    >({
      query: ({ schoolId, ...body }) => ({ url: `/schools/${schoolId}/attendance/register`, method: 'PUT', body }),
      invalidatesTags: ['Attendance'],
    }),
    getAttendanceDay: b.query<R<AttendanceDay>, { schoolId: string; schoolType: string; date?: string }>({
      query: ({ schoolId, schoolType, date }) => ({ url: `/schools/${schoolId}/attendance/day`, params: { schoolType, ...(date ? { date } : {}) } }),
      providesTags: ['Attendance'],
    }),
  }),
});

export const { useGetRegisterQuery, useSaveRegisterMutation, useGetAttendanceDayQuery } = attendanceApi;
