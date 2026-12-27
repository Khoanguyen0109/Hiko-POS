import { baseApi } from "@/redux/api/baseApi";
import { providesList, invalidatesList } from "@/redux/api/tagHelpers";
import { SLOW_REQUEST_TIMEOUT_MS } from "@/shared/lib/requestTimeout";

const CATALOG_CACHE = {
  keepUnusedDataFor: 300,
  refetchOnMountOrArgChange: 60,
};

const ANALYTICS_CACHE = {
  keepUnusedDataFor: 120,
  refetchOnFocus: false,
};

const cleanParams = (params = {}) => {
  const queryParams = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value === "" || value === null || value === undefined) return;
    if (Array.isArray(value)) {
      if (value.length === 0) return;
      queryParams[key] = value.join(",");
      return;
    }
    queryParams[key] = value;
  });
  return queryParams;
};

export const rewardsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // ── Reward programs ────────────────────────────────────────
    getRewardPrograms: build.query({
      query: (params = {}) => ({
        url: "/api/reward-program",
        method: "GET",
        params: cleanParams(params),
      }),
      providesTags: (result) => providesList("Reward", result),
      ...CATALOG_CACHE,
    }),
    getRewardProgramById: build.query({
      query: (id) => ({
        url: `/api/reward-program/${id}`,
        method: "GET",
      }),
      providesTags: (_result, _error, id) => [{ type: "Reward", id }],
    }),
    addRewardProgram: build.mutation({
      query: (data) => ({ url: "/api/reward-program", method: "POST", data }),
      invalidatesTags: [
        { type: "Reward", id: "LIST" },
        { type: "Reward", id: "ANALYTICS" },
      ],
    }),
    updateRewardProgram: build.mutation({
      query: ({ id, ...data }) => ({
        url: `/api/reward-program/${id}`,
        method: "PUT",
        data,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        ...invalidatesList("Reward", id),
        { type: "Reward", id: "ANALYTICS" },
      ],
    }),
    deleteRewardProgram: build.mutation({
      query: (id) => ({
        url: `/api/reward-program/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, id) => [
        ...invalidatesList("Reward", id),
        { type: "Reward", id: "ANALYTICS" },
      ],
    }),
    toggleRewardProgramStatus: build.mutation({
      query: (id) => ({
        url: `/api/reward-program/${id}/toggle-status`,
        method: "PATCH",
      }),
      invalidatesTags: (_result, _error, id) => invalidatesList("Reward", id),
    }),
    getRewardAnalytics: build.query({
      query: (params = {}) => ({
        url: "/api/reward-program/analytics",
        method: "GET",
        timeout: SLOW_REQUEST_TIMEOUT_MS,
        params: cleanParams(params),
      }),
      providesTags: [{ type: "Reward", id: "ANALYTICS" }],
      ...ANALYTICS_CACHE,
    }),
  }),
});

export const {
  useGetRewardProgramsQuery,
  useGetRewardProgramByIdQuery,
  useAddRewardProgramMutation,
  useUpdateRewardProgramMutation,
  useDeleteRewardProgramMutation,
  useToggleRewardProgramStatusMutation,
  useGetRewardAnalyticsQuery,
} = rewardsApi;
