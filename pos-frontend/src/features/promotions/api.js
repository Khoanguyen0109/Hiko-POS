import { baseApi } from "@/redux/api/baseApi";
import { providesList, invalidatesList } from "@/redux/api/tagHelpers";
import { SLOW_REQUEST_TIMEOUT_MS } from "@/shared/lib/requestTimeout";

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

export const promotionsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // ── Promotions ─────────────────────────────────────────────
    getPromotions: build.query({
      query: (params = {}) => ({
        url: "/api/promotion",
        method: "GET",
        params: cleanParams(params),
      }),
      transformResponse: (result) => {
        if (Array.isArray(result)) {
          return { data: result, pagination: null };
        }
        return {
          data: result?.promotions ?? result?.data ?? [],
          pagination: result?.pagination ?? null,
        };
      },
      providesTags: (result) => providesList("Promotion", result),
    }),
    getPromotionById: build.query({
      query: (promotionId) => ({
        url: `/api/promotion/${promotionId}`,
        method: "GET",
      }),
      providesTags: (_result, _error, id) => [{ type: "Promotion", id }],
    }),
    addPromotion: build.mutation({
      query: (data) => ({ url: "/api/promotion/", method: "POST", data }),
      invalidatesTags: [
        { type: "Promotion", id: "LIST" },
        { type: "Promotion", id: "ANALYTICS" },
      ],
    }),
    updatePromotion: build.mutation({
      query: ({ promotionId, ...promotionData }) => ({
        url: `/api/promotion/${promotionId}`,
        method: "PUT",
        data: promotionData,
      }),
      invalidatesTags: (_result, _error, { promotionId }) => [
        ...invalidatesList("Promotion", promotionId),
        { type: "Promotion", id: "ANALYTICS" },
      ],
    }),
    deletePromotion: build.mutation({
      query: (promotionId) => ({
        url: `/api/promotion/${promotionId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, id) => [
        ...invalidatesList("Promotion", id),
        { type: "Promotion", id: "ANALYTICS" },
      ],
    }),
    togglePromotionStatus: build.mutation({
      query: (promotionId) => ({
        url: `/api/promotion/${promotionId}/toggle-status`,
        method: "PATCH",
      }),
      invalidatesTags: (_result, _error, id) =>
        invalidatesList("Promotion", id),
    }),
    getPromotionAnalytics: build.query({
      query: (params = {}) => ({
        url: "/api/promotion/analytics",
        method: "GET",
        timeout: SLOW_REQUEST_TIMEOUT_MS,
        params: cleanParams({
          startDate: params.startDate,
          endDate: params.endDate,
        }),
      }),
      providesTags: [{ type: "Promotion", id: "ANALYTICS" }],
      ...ANALYTICS_CACHE,
    }),
    validateCouponCode: build.mutation({
      query: (code) => ({
        url: "/api/promotion/validate-coupon",
        method: "POST",
        data: { code },
        isSave: false,
      }),
    }),
  }),
});

export const {
  useGetPromotionsQuery,
  useGetPromotionByIdQuery,
  useAddPromotionMutation,
  useUpdatePromotionMutation,
  useDeletePromotionMutation,
  useTogglePromotionStatusMutation,
  useGetPromotionAnalyticsQuery,
  useValidateCouponCodeMutation,
} = promotionsApi;
