import { apiSlice } from './apiSlice';
import { toObjectUrl } from '@/lib/download';

export { saveFile } from '@/lib/download';

interface R<T> {
  success: boolean;
  data: T;
  message?: string;
}

export type SheetStatus = 'OPEN' | 'SUBMITTED' | 'RETURNED';
export type ClassStatus = 'OPEN' | 'CHECKED' | 'RELEASED';
/** ADMIN: an admin signs off. FORM_TEACHER: the form teacher releases their own class. */
export type ResultsReleaser = 'ADMIN' | 'FORM_TEACHER';

export interface ResultColumn {
  key: string;
  name: string;
  weight: number;
  gradeType: 'CA' | 'ASSIGNMENT' | 'EXAM';
}

export interface SheetCell {
  value: number | null;
  absent: boolean;
  source: 'assessment' | 'manual' | null;
  assessments: (string | null)[];
  awaitingReview: string[];
  manualScore: number | null;
}

export interface SheetRow {
  enrollmentId: string;
  studentId: string;
  name: string;
  publicId: string | null;
  cells: Record<string, SheetCell>;
  total: number | null;
  grade: string | null;
  remark: string | null;
  position: number | null;
  complete: boolean;
}

export interface SubjectStats {
  subjectId: string;
  average: number | null;
  highest: number | null;
  lowest: number | null;
  students: number;
}

export interface ScoreSheet {
  subject: { id: string; name: string };
  arm: { id: string; name: string };
  term: { id: string; name: string };
  status: SheetStatus;
  returnReason: string | null;
  columns: ResultColumn[];
  fallbackColumns: boolean;
  canEdit: boolean;
  lockedReason: string | null;
  rows: SheetRow[];
  awaitingReview: number;
  unplacedAssessments: { id: string; title: string; subjectId: string; type: string; maxScore: number }[];
  unmatched: { assessmentName: string | null; score: number; maxScore: number }[];
  stats: SubjectStats | null;
}

export interface ClassView {
  term: { id: string; name: string; session: string };
  arm: { id: string; name: string };
  status: ClassStatus;
  releasedAt: string | null;
  /** Released, but held for the term's release date */
  scheduled: boolean;
  /** The term's release date, if one is set */
  releaseAt: string | null;
  releaseBy: ResultsReleaser;
  reopenReason: string | null;
  showPositions: boolean;
  lockedReason: string | null;
  can: { comment: boolean; principalComment: boolean; check: boolean; release: boolean; reopen: boolean; returnSheet: boolean };
  subjects: {
    id: string;
    name: string;
    teachers: string[];
    status: SheetStatus;
    returnReason: string | null;
    stats: SubjectStats | null;
    incomplete: number;
  }[];
  students: {
    enrollmentId: string;
    studentId: string;
    name: string;
    publicId: string | null;
    average: number | null;
    position: number | null;
    subjects: { subjectId: string; total: number | null; grade: string | null; complete: boolean; position: number | null }[];
    attendance: { present: number; marked: number };
    formTeacherComment: string | null;
    principalComment: string | null;
    suggestedPrincipalComment: string | null;
  }[];
  classSize: number;
}

export interface ResultsOverviewArm {
  armId: string;
  name: string;
  formTeacher: string | null;
  students: number;
  subjects: number;
  sheetsSubmitted: number;
  sheetsReturned: number;
  comments: number;
  status: ClassStatus;
  releasedAt: string | null;
  scheduled: boolean;
}

export interface MyResultClass {
  armId: string;
  name: string;
  isFormClass: boolean;
  released: boolean;
  students: number;
  subjects: { id: string; name: string; status: SheetStatus | 'RELEASED'; returnReason: string | null; students: number; entered: number }[];
}

export type CellItem = { enrollmentId: string; columnKey: string; score: number | null; absent?: boolean };

/** One change a paste or an uploaded file would make, shown to the teacher before saving. */
export interface ImportChange {
  enrollmentId: string;
  name: string;
  columnKey: string;
  column: string;
  before: string;
  after: string;
  score: number | null;
  absent: boolean;
}

export interface ImportPreview {
  changes: ImportChange[];
  problems: { line: number; message: string }[];
  studentsInFile: number;
  studentsNotInFile: number;
}

export interface ReleasedReport {
  termId: string;
  releasedAt: string;
  report: any;
}

type ArmArgs = { schoolId: string; termId: string; armId: string };
type SheetArgs = ArmArgs & { subjectId: string };
const base = ({ schoolId, termId }: { schoolId: string; termId: string }) => `/schools/${schoolId}/results/terms/${termId}`;

/**
 * Show a class action's result on the class page as soon as the server confirms it. The tag
 * refetch that follows fills in the rest, but on a slow link it can take a few seconds.
 */
function patchClassOnSuccess<A extends ArmArgs, Res>(edit: (draft: ClassView, res: Res, args: A) => void) {
  return async (args: A, { dispatch, queryFulfilled }: { dispatch: (action: unknown) => unknown; queryFulfilled: Promise<{ data: Res }> }) => {
    try {
      const { data } = await queryFulfilled;
      const key = { schoolId: args.schoolId, termId: args.termId, armId: args.armId };
      dispatch(
        resultsApi.util.updateQueryData('getClassResults', key, (draft) => {
          if (draft.data) edit(draft.data, data, args);
        }),
      );
    } catch {
      // The page shows the error from the mutation itself
    }
  };
}

export const resultsApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getResultsOverview: builder.query<R<{ arms: ResultsOverviewArm[]; releaseAt: string | null; releaseBy: ResultsReleaser | 'MIXED' }>, { schoolId: string; termId: string }>({
      query: (a) => base(a),
      providesTags: ['Results'],
    }),
    getMyResultClasses: builder.query<R<{ arms: MyResultClass[] }>, { schoolId: string; termId: string }>({
      query: (a) => `${base(a)}/mine`,
      providesTags: ['Results'],
    }),
    getClassResults: builder.query<R<ClassView>, ArmArgs>({
      query: (a) => `${base(a)}/arms/${a.armId}`,
      providesTags: ['Results'],
    }),
    getScoreSheet: builder.query<R<ScoreSheet>, SheetArgs>({
      query: (a) => `${base(a)}/arms/${a.armId}/sheets/${a.subjectId}`,
      providesTags: ['Results'],
    }),
    saveScoreCell: builder.mutation<
      R<{ row: SheetRow | null; stats: SubjectStats | null; rows: { enrollmentId: string; position: number | null }[] }>,
      SheetArgs & { enrollmentId: string; columnKey: string; score: number | null; absent?: boolean }
    >({
      query: ({ schoolId, termId, armId, subjectId, ...body }) => ({
        url: `${base({ schoolId, termId })}/arms/${armId}/sheets/${subjectId}/cells`,
        method: 'PUT',
        body,
      }),
      // The grid patches itself from the reply; other views refetch when opened
    }),
    saveScoreCells: builder.mutation<
      R<{ sheet: ScoreSheet; saved: number; errors: { enrollmentId: string; columnKey: string; name: string; message: string }[] }>,
      SheetArgs & { items: CellItem[] }
    >({
      query: ({ schoolId, termId, armId, subjectId, items }) => ({
        url: `${base({ schoolId, termId })}/arms/${armId}/sheets/${subjectId}/cells/bulk`,
        method: 'PUT',
        body: { items },
      }),
      // The grid replaces itself from the reply; the results list refetches when it's opened again
    }),
    downloadSheetTemplate: builder.query<string, SheetArgs>({
      query: (a) => ({ url: `${base(a)}/arms/${a.armId}/sheets/${a.subjectId}/template.xlsx`, responseHandler: toObjectUrl, cache: 'no-cache' }),
      keepUnusedDataFor: 0,
    }),
    readSheetTemplate: builder.mutation<R<ImportPreview>, SheetArgs & { file: File }>({
      query: ({ file, ...a }) => {
        const body = new FormData();
        body.append('file', file);
        return { url: `${base(a)}/arms/${a.armId}/sheets/${a.subjectId}/template`, method: 'POST', body };
      },
    }),
    submitScoreSheet: builder.mutation<R<{ status: SheetStatus; allSubjectsIn: boolean }>, SheetArgs>({
      query: (a) => ({ url: `${base(a)}/arms/${a.armId}/sheets/${a.subjectId}/submit`, method: 'POST' }),
      invalidatesTags: ['Results'],
      onQueryStarted: patchClassOnSuccess((v, _r, a) => {
        const s = v.subjects.find((x) => x.id === a.subjectId);
        if (s) {
          s.status = 'SUBMITTED';
          s.returnReason = null;
        }
      }),
    }),
    returnScoreSheet: builder.mutation<R<{ status: SheetStatus }>, SheetArgs & { reason: string }>({
      query: ({ reason, ...a }) => ({ url: `${base(a)}/arms/${a.armId}/sheets/${a.subjectId}/return`, method: 'POST', body: { reason } }),
      invalidatesTags: ['Results'],
      onQueryStarted: patchClassOnSuccess((v, _r, a) => {
        const s = v.subjects.find((x) => x.id === a.subjectId);
        if (s) {
          s.status = 'RETURNED';
          s.returnReason = a.reason;
        }
        v.can.check = false;
        v.can.release = false;
      }),
    }),
    placeAssessment: builder.mutation<R<unknown>, { schoolId: string; assessmentId: string; columnKey: string | null }>({
      query: ({ schoolId, assessmentId, columnKey }) => ({
        url: `/schools/${schoolId}/results/assessments/${assessmentId}/column`,
        method: 'PUT',
        body: { columnKey },
      }),
      invalidatesTags: ['Results', 'Assessments'],
    }),
    saveResultComments: builder.mutation<
      R<{ saved: number }>,
      ArmArgs & { items: { enrollmentId: string; formTeacherComment?: string | null; principalComment?: string | null }[] }
    >({
      query: ({ items, ...a }) => ({ url: `${base(a)}/arms/${a.armId}/comments`, method: 'PUT', body: { items } }),
      invalidatesTags: ['Results'],
    }),
    fillPrincipalComments: builder.mutation<R<{ saved: number }>, ArmArgs & { overwrite?: boolean }>({
      query: ({ overwrite, ...a }) => ({ url: `${base(a)}/arms/${a.armId}/principal-comments/fill`, method: 'POST', body: { overwrite } }),
      invalidatesTags: ['Results'],
    }),
    markClassChecked: builder.mutation<R<{ status: ClassStatus }>, ArmArgs>({
      query: (a) => ({ url: `${base(a)}/arms/${a.armId}/check`, method: 'POST' }),
      invalidatesTags: ['Results'],
      onQueryStarted: patchClassOnSuccess((v) => {
        v.status = 'CHECKED';
        v.can.check = false;
      }),
    }),
    releaseClass: builder.mutation<R<{ status: ClassStatus; students: number; visibleAt: string; scheduled: boolean }>, ArmArgs>({
      query: (a) => ({ url: `${base(a)}/arms/${a.armId}/release`, method: 'POST' }),
      invalidatesTags: ['Results'],
      onQueryStarted: patchClassOnSuccess((v, res) => {
        v.status = 'RELEASED';
        v.releasedAt = res.data.visibleAt;
        v.scheduled = res.data.scheduled;
        v.can.check = false;
        v.can.release = false;
      }),
    }),
    releaseCheckedClasses: builder.mutation<R<{ released: number; failed: { armId: string; reason: string }[] }>, { schoolId: string; termId: string }>({
      query: (a) => ({ url: `${base(a)}/release-checked`, method: 'POST' }),
      invalidatesTags: ['Results'],
    }),
    setResultsReleaseDate: builder.mutation<R<{ releaseAt: string | null; moved: number }>, { schoolId: string; termId: string; date: string | null }>({
      query: ({ date, ...a }) => ({ url: `${base(a)}/release-date`, method: 'PUT', body: { date } }),
      invalidatesTags: ['Results'],
    }),
    reopenClass: builder.mutation<R<{ status: ClassStatus }>, ArmArgs & { reason: string }>({
      query: ({ reason, ...a }) => ({ url: `${base(a)}/arms/${a.armId}/reopen`, method: 'POST', body: { reason } }),
      invalidatesTags: ['Results'],
      onQueryStarted: patchClassOnSuccess((v, _r, a) => {
        v.status = 'CHECKED';
        v.reopenReason = a.reason;
        v.can.reopen = false;
      }),
    }),
    // PDFs come back as a temporary object URL: the store only holds plain values
    downloadClassCards: builder.query<string, ArmArgs>({
      query: (a) => ({ url: `${base(a)}/arms/${a.armId}/cards.pdf`, responseHandler: toObjectUrl, cache: 'no-cache' }),
      keepUnusedDataFor: 0,
    }),
    getMyReportCards: builder.query<R<ReleasedReport[]>, void>({
      query: () => '/students/me/results',
      providesTags: ['Results'],
    }),
    downloadMyReportCard: builder.query<string, { termId: string }>({
      query: ({ termId }) => ({ url: `/students/me/results/${termId}/card.pdf`, responseHandler: toObjectUrl, cache: 'no-cache' }),
      keepUnusedDataFor: 0,
    }),
  }),
});

export const {
  useGetResultsOverviewQuery,
  useGetMyResultClassesQuery,
  useGetClassResultsQuery,
  useGetScoreSheetQuery,
  useSaveScoreCellMutation,
  useSaveScoreCellsMutation,
  useLazyDownloadSheetTemplateQuery,
  useReadSheetTemplateMutation,
  useSubmitScoreSheetMutation,
  useReturnScoreSheetMutation,
  usePlaceAssessmentMutation,
  useSaveResultCommentsMutation,
  useFillPrincipalCommentsMutation,
  useMarkClassCheckedMutation,
  useReleaseClassMutation,
  useReleaseCheckedClassesMutation,
  useSetResultsReleaseDateMutation,
  useReopenClassMutation,
  useLazyDownloadClassCardsQuery,
  useGetMyReportCardsQuery,
  useLazyDownloadMyReportCardQuery,
} = resultsApi;
