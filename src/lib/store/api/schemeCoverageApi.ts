import { apiSlice } from './apiSlice';

export type WeekRef = { weekNumber: number; topic: string };

export interface CoverageRow {
  armId: string;
  className: string;
  levelId: string;
  subjectId: string;
  subject: string;
  teacher: { id: string; name: string } | null;
  lessonsPerWeek: number;
  scheme: { id: string | null; state: 'PUBLISHED' | 'PREPARING' | 'NONE' };
  progress: {
    weeks: number;
    due: number;
    done: number;
    behind: number;
    firstMissing: WeekRef | null;
    now: (WeekRef & { catchUp: boolean; done: boolean }) | null;
  } | null;
}

export interface SchemeCoverage {
  term: { id: string; name: string; session: string; section: string | null; startDate: string; endDate: string; status: string; ended: boolean; weekOfTerm: number } | null;
  today: string;
  rows: CoverageRow[];
  summary: { classSubjects: number; noScheme: number; preparing: number; onTrack: number; behind: number; farBehind: number; weeksDue: number; weeksDone: number };
}

export const schemeCoverageApi = apiSlice.injectEndpoints({
  endpoints: (b) => ({
    getSchemeCoverage: b.query<{ data: SchemeCoverage }, { schoolId: string; schoolType?: string; termId?: string }>({
      query: ({ schoolId, schoolType, termId }) => ({ url: `/schools/${schoolId}/scheme-coverage`, params: { schoolType, termId } }),
      providesTags: ['SchemeOfWork'],
    }),
    setSchemeStatus: b.mutation<unknown, { schoolId: string; schemeId: string; status: 'APPROVED' | 'PUBLISHED' }>({
      query: ({ schoolId, schemeId, status }) => ({ url: `/schools/${schoolId}/scheme-of-work/${schemeId}/status`, method: 'PATCH', body: { status } }),
      invalidatesTags: (r, e, { schemeId }) => [{ type: 'Curriculum', id: schemeId }, 'Curriculum', 'SchemeOfWork'],
    }),
  }),
});

export const { useGetSchemeCoverageQuery, useSetSchemeStatusMutation } = schemeCoverageApi;
