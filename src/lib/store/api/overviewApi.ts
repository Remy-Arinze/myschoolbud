import { apiSlice } from './apiSlice';

interface R<T> {
  success: boolean;
  data: T;
  message?: string;
}

export type TodoArea = 'teaching' | 'results' | 'timetable' | 'scheme' | 'bursary' | 'admissions' | 'calendar' | 'billing' | 'attendance';

export interface TodoItem {
  key: string;
  area: TodoArea;
  tone: 'urgent' | 'normal' | 'info';
  title: string;
  detail?: string;
  href: string;
  section?: 'PRIMARY' | 'SECONDARY';
}

export interface OverviewInsights {
  section: 'PRIMARY' | 'SECONDARY';
  term: { name: string; session: string } | null;
  students: {
    total: number;
    female: number;
    male: number;
    newThisTerm: number;
    byTerm: { label: string; students: number; current: boolean }[];
    classes: { name: string; students: number; female: number; male: number }[];
  } | null;
  /** Missing when the admin can't see results; null when nothing is released yet */
  academics?: {
    term: string;
    classesReleased: number;
    students: number;
    average: number;
    passRate: number;
    passMark: number;
    subjects: { name: string; average: number; takers: number }[];
    classes: { name: string; average: number; students: number }[];
  } | null;
  staffing: {
    teachers: number;
    studentsPerTeacher: number | null;
    classTeachers: { covered: number; total: number };
    plan: { covered: number; total: number } | null;
    busiest: { name: string; periods: number; subjects: number }[];
  } | null;
  fees: { term: string; billed: number; collected: number; outstanding: number; rate: number; studentsOwing: number } | null;
}

export const overviewApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getOverviewTodo: builder.query<R<{ items: TodoItem[] }>, { schoolId: string }>({
      query: ({ schoolId }) => `/schools/${schoolId}/overview/todo`,
      // Work done elsewhere (results, teachers, billing, fees) changes the list
      providesTags: ['Results', 'TeachingBoard', 'Subscription', 'Timetable', 'SchemeOfWork'],
    }),
    getOverviewInsights: builder.query<R<OverviewInsights>, { schoolId: string; section?: 'PRIMARY' | 'SECONDARY' }>({
      query: ({ schoolId, section }) => `/schools/${schoolId}/overview/insights${section ? `?section=${section}` : ''}`,
      providesTags: ['Results', 'TeachingBoard', 'Student', 'Timetable'],
    }),
  }),
});

export const { useGetOverviewTodoQuery, useGetOverviewInsightsQuery } = overviewApi;
