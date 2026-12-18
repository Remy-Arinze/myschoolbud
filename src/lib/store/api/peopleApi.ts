import { apiSlice } from './apiSlice';

export type PersonKind = 'teacher' | 'student' | 'admin';

export interface PersonCard {
  kind: PersonKind;
  id: string;
  name: string;
  photo: string | null;
  publicId: string | null;
  headline: string;
  status: 'ACTIVE' | 'NOT_ACTIVATED' | 'SUSPENDED' | 'ARCHIVED' | null;
  lastSeenAt: string | null;
  facts: { label: string; value: string }[];
  contact: { email: string | null; phone: string | null } | null;
  href: string | null;
}

export const peopleApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    /** The hover card for a person, trimmed by the server to what the viewer may see */
    getPersonCard: builder.query<{ success: boolean; data: PersonCard }, { schoolId: string; kind: PersonKind; id: string }>({
      query: ({ schoolId, kind, id }) => `/schools/${schoolId}/people/${kind}/${id}/card`,
      // Cards are glanced at repeatedly while scanning a list; keep them a few minutes
      keepUnusedDataFor: 300,
      providesTags: (_r, _e, { kind, id }) => [kind === 'student' ? { type: 'Student', id } : { type: 'TeachingBoard', id }],
    }),
  }),
});

export const { useLazyGetPersonCardQuery } = peopleApi;
