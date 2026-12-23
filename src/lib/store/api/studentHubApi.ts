import { apiSlice } from './apiSlice';

interface R<T> {
  success: boolean;
  data: T;
  message?: string;
}

export type LeavingReason = 'LEFT' | 'TRANSFERRED_OUT' | 'GRADUATED' | 'EXPELLED' | 'DECEASED' | 'OTHER';

/** A student's profile at this school (GET /students/:id/hub) */
export interface StudentHub {
  status: 'ENROLLED' | 'LEFT' | 'INACTIVE';
  current: {
    enrollmentId: string;
    classArmId: string | null;
    className: string;
    section: string | null;
    academicYear: string;
    formTeacher: { id: string; name: string } | null;
  };
  leaving: { endedAt: string; reason: LeavingReason | null; note: string | null; by: string | null; undoUntil: string | null } | null;
  attendance: {
    term: { id: string; name: string; startDate: string };
    marked: number;
    present: number;
    absent: number;
    percent: number | null;
    recent: Array<{ date: string; status: string; remarks: string | null }>;
  } | null;
  reportCards: Array<{
    termId: string;
    termName: string;
    session: string | null;
    classArmId: string;
    average: number | null;
    position: number | null;
    classSize: number | null;
    attendance: { present: number; marked: number } | null;
  }>;
  fees: { billed: number; paid: number; owing: number; invoices: number } | null;
  history: Array<{ enrollmentId: string; academicYear: string; className: string; active: boolean; since: string; endedAt: string | null; endReason: LeavingReason | null }>;
  transfers: Array<{ id: string; direction: 'IN' | 'OUT'; otherSchool: string | null; status: string; createdAt: string; completedAt: string | null }>;
  removable: { canDelete: boolean; blockers: string[] };
}

export const studentHubApi = apiSlice.injectEndpoints({
  endpoints: (b) => ({
    getStudentHub: b.query<R<StudentHub>, { schoolId: string; studentId: string }>({
      query: ({ schoolId, studentId }) => `/schools/${schoolId}/students/${studentId}/hub`,
      providesTags: (_r, _e, a) => [{ type: 'Student', id: a.studentId }, 'Attendance', 'Results'],
    }),
    withdrawStudent: b.mutation<R<{ withdrawn: number; undoDays: number }>, { schoolId: string; studentId: string; reason: LeavingReason; date: string; note?: string }>({
      query: ({ schoolId, studentId, ...body }) => ({ url: `/schools/${schoolId}/students/${studentId}/withdraw`, method: 'POST', body }),
      invalidatesTags: ['Student', 'Class', 'Attendance'],
    }),
    undoWithdrawStudent: b.mutation<R<{ restored: boolean }>, { schoolId: string; studentId: string }>({
      query: ({ schoolId, studentId }) => ({ url: `/schools/${schoolId}/students/${studentId}/undo-withdraw`, method: 'POST' }),
      invalidatesTags: ['Student', 'Class', 'Attendance'],
    }),
    deleteStudent: b.mutation<R<{ deleted: boolean }>, { schoolId: string; studentId: string }>({
      query: ({ schoolId, studentId }) => ({ url: `/schools/${schoolId}/students/${studentId}`, method: 'DELETE' }),
      invalidatesTags: ['Student', 'Class'],
    }),
  }),
});

export const { useGetStudentHubQuery, useWithdrawStudentMutation, useUndoWithdrawStudentMutation, useDeleteStudentMutation } = studentHubApi;

/** A teacher's term at a glance (GET /staff/:id/teaching-hub) */
export interface TeacherHub {
  terms: Array<{ id: string; name: string; section: string; startDate: string; endDate: string }>;
  timetable: {
    lessonsPerWeek: number;
    days: Array<{ day: string; lessons: Array<{ start: string; end: string; subject: string; className: string; armId: string | null }> }>;
  };
  classes: Array<{
    armId: string;
    className: string;
    section: string;
    termId: string;
    subjectId: string;
    subject: string;
    lessonsPerWeek: number;
    sheet: { status: 'OPEN' | 'SUBMITTED' | 'RETURNED'; submittedAt: string | null; returnReason: string | null } | null;
    scheme: { weeks: number; delivered: number; expected: number } | null;
  }>;
  formClasses: Array<{
    armId: string;
    className: string;
    section: string;
    termRunning: boolean;
    schoolDay: boolean;
    todayTaken: boolean;
    registersTaken: number;
    schoolDaysSoFar: number;
    inSchoolPercent: number | null;
  }>;
}

export const teacherHubApi = apiSlice.injectEndpoints({
  endpoints: (b) => ({
    getTeacherHub: b.query<R<TeacherHub>, { schoolId: string; teacherId: string }>({
      query: ({ schoolId, teacherId }) => `/schools/${schoolId}/staff/${teacherId}/teaching-hub`,
      providesTags: ['Attendance', 'Results', 'Timetable'],
    }),
  }),
});

export const { useGetTeacherHubQuery } = teacherHubApi;

/** What an import file would do, row by row (nothing is written) */
export interface ImportPreview {
  totalRows: number;
  ready: number;
  withProblems: number;
  room: number | null;
  rows: Array<{ row: number; name: string; className: string | null; email: string | null; ok: boolean; problems: string[]; notes: string[] }>;
}

export const importPreviewApi = apiSlice.injectEndpoints({
  endpoints: (b) => ({
    previewStudentImport: b.mutation<R<ImportPreview>, { schoolId: string; file: File }>({
      query: ({ schoolId, file }) => {
        const body = new FormData();
        body.append('file', file);
        return { url: `/schools/${schoolId}/students/bulk-import/preview`, method: 'POST', body };
      },
    }),
  }),
});

export const { usePreviewStudentImportMutation } = importPreviewApi;

/** What a staff import file would do, row by row (nothing is written) */
export interface StaffImportPreview {
  totalRows: number;
  ready: number;
  withProblems: number;
  rows: Array<{ row: number; name: string; type: 'teacher' | 'admin' | null; email: string | null; summary: string | null; ok: boolean; problems: string[]; notes: string[] }>;
}

export const staffImportPreviewApi = apiSlice.injectEndpoints({
  endpoints: (b) => ({
    previewStaffImport: b.mutation<R<StaffImportPreview>, { schoolId: string; file: File; schoolType?: string }>({
      query: ({ schoolId, file, schoolType }) => {
        const body = new FormData();
        body.append('file', file);
        return { url: `/schools/${schoolId}/staff/bulk-import/preview`, method: 'POST', body, params: schoolType ? { schoolType } : undefined };
      },
    }),
  }),
});

export const { usePreviewStaffImportMutation } = staffImportPreviewApi;
