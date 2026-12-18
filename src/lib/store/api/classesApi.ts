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

export const classesApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    /** Who teaches what in a class arm this session: the same record as the who-teaches board */
    getClassTeaching: builder.query<R<ClassTeaching>, { schoolId: string; classId: string }>({
      query: ({ schoolId, classId }) => `/schools/${schoolId}/classes/${classId}/teaching`,
      providesTags: (_r, _e, { classId }) => ['TeachingBoard', { type: 'Class', id: classId }],
    }),
  }),
});

export const { useGetClassTeachingQuery } = classesApi;
