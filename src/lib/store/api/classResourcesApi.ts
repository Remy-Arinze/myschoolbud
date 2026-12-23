import { apiSlice } from './apiSlice';

interface R<T> {
  success: boolean;
  data: T;
  message?: string;
}

export type ResourceKind = 'FILE' | 'LINK' | 'VIDEO';

/** A file, link or video shared with one arm, a whole level, or a tertiary class. */
export interface ClassResourceItem {
  id: string;
  kind: ResourceKind;
  name: string;
  fileType: string;
  fileSize: number | null;
  mimeType: string | null;
  description: string | null;
  url: string | null;
  videoId: string | null;
  startSeconds: number | null;
  endSeconds: number | null;
  subjectId: string | null;
  subjectName: string | null;
  topic: string | null;
  wholeLevel: boolean;
  classLevelName: string | null;
  uploadedBy: string;
  uploadedByName?: string;
  canDelete: boolean;
  createdAt: string;
}

interface Placement {
  subjectId?: string;
  topic?: string;
  description?: string;
  wholeLevel?: boolean;
}

const tag = (classId: string) => [{ type: 'ClassResource' as const, id: classId }];

export const classResourcesApi = apiSlice.injectEndpoints({
  endpoints: (b) => ({
    getClassResourceList: b.query<R<ClassResourceItem[]>, { schoolId: string; classId: string }>({
      query: ({ schoolId, classId }) => `/schools/${schoolId}/classes/${classId}/resources`,
      providesTags: (_r, _e, a) => tag(a.classId),
    }),
    addClassFile: b.mutation<R<ClassResourceItem>, { schoolId: string; classId: string; file: File } & Placement>({
      query: ({ schoolId, classId, file, ...p }) => {
        const form = new FormData();
        form.append('file', file);
        for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== '') form.append(k, String(v));
        return { url: `/schools/${schoolId}/classes/${classId}/resources/upload`, method: 'POST', body: form };
      },
      invalidatesTags: (_r, _e, a) => tag(a.classId),
    }),
    addClassLink: b.mutation<
      R<ClassResourceItem>,
      { schoolId: string; classId: string; url: string; title?: string; startSeconds?: number; endSeconds?: number } & Placement
    >({
      query: ({ schoolId, classId, ...body }) => ({ url: `/schools/${schoolId}/classes/${classId}/resources/link`, method: 'POST', body }),
      invalidatesTags: (_r, _e, a) => tag(a.classId),
    }),
    removeClassResource: b.mutation<R<void>, { schoolId: string; classId: string; resourceId: string }>({
      query: ({ schoolId, classId, resourceId }) => ({ url: `/schools/${schoolId}/classes/${classId}/resources/${resourceId}`, method: 'DELETE' }),
      invalidatesTags: (_r, _e, a) => tag(a.classId),
    }),
  }),
});

export const { useGetClassResourceListQuery, useAddClassFileMutation, useAddClassLinkMutation, useRemoveClassResourceMutation } = classResourcesApi;

/** Download a file through the API (signed in): the storage address is never shown. */
export async function downloadClassResource(opts: { schoolId: string; classId: string; resourceId: string; token: string | null | undefined }): Promise<Blob> {
  const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
  const res = await fetch(`${base}/schools/${opts.schoolId}/classes/${opts.classId}/resources/${opts.resourceId}/download`, {
    headers: opts.token ? { authorization: `Bearer ${opts.token}` } : {},
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.message || 'Could not download this file');
  }
  return res.blob();
}
