import { baseApi } from "@/redux/api/baseApi";

const invalidateDocs = (id) =>
  id
    ? [
        { type: "Docs", id },
        { type: "Docs", id: "TREE" },
      ]
    : [{ type: "Docs", id: "TREE" }];

export const docsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // ── Docs ───────────────────────────────────────────────────
    getDocTree: build.query({
      query: () => ({ url: "/api/docs/tree", method: "GET" }),
      providesTags: [{ type: "Docs", id: "TREE" }],
    }),
    getDocById: build.query({
      query: (id) => ({ url: `/api/docs/${id}`, method: "GET" }),
      providesTags: (_result, _error, id) => [{ type: "Docs", id }],
      // A read that started before a save can end after it, with the text from before.
      merge: (current, incoming) =>
        incoming?.updatedAt < current?.updatedAt ? undefined : incoming,
    }),
    createFolder: build.mutation({
      query: (data) => ({ url: "/api/docs/folder", method: "POST", data }),
      invalidatesTags: [{ type: "Docs", id: "TREE" }],
    }),
    createDoc: build.mutation({
      query: (data) => ({ url: "/api/docs", method: "POST", data }),
      invalidatesTags: [{ type: "Docs", id: "TREE" }],
    }),
    updateDoc: build.mutation({
      query: ({ id, data }) => ({
        url: `/api/docs/${id}`,
        method: "PUT",
        data,
      }),
      invalidatesTags: (_result, _error, { id }) => invalidateDocs(id),
    }),
    publishDoc: build.mutation({
      query: (id) => ({
        url: `/api/docs/${id}/publish`,
        method: "PATCH",
      }),
      invalidatesTags: (_result, _error, id) => invalidateDocs(id),
    }),
    unpublishDoc: build.mutation({
      query: (id) => ({
        url: `/api/docs/${id}/unpublish`,
        method: "PATCH",
      }),
      invalidatesTags: (_result, _error, id) => invalidateDocs(id),
    }),
    deleteDocNode: build.mutation({
      query: (id) => ({ url: `/api/docs/${id}`, method: "DELETE" }),
      invalidatesTags: (_result, _error, id) => invalidateDocs(id),
    }),
  }),
});

export const {
  useGetDocTreeQuery,
  useGetDocByIdQuery,
  useCreateFolderMutation,
  useCreateDocMutation,
  useUpdateDocMutation,
  usePublishDocMutation,
  useUnpublishDocMutation,
  useDeleteDocNodeMutation,
} = docsApi;
