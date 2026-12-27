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

export const campaignsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // ── Campaigns ──────────────────────────────────────────────
    getCampaigns: build.query({
      query: () => ({ url: "/api/campaign", method: "GET" }),
      providesTags: (result) => providesList("Campaign", result),
    }),
    getCampaignById: build.query({
      query: (campaignId) => ({
        url: `/api/campaign/${campaignId}`,
        method: "GET",
      }),
      providesTags: (_result, _error, id) => [{ type: "Campaign", id }],
    }),
    addCampaign: build.mutation({
      query: (data) => ({ url: "/api/campaign", method: "POST", data }),
      invalidatesTags: [
        { type: "Campaign", id: "LIST" },
        { type: "Campaign", id: "ANALYTICS" },
      ],
    }),
    updateCampaign: build.mutation({
      query: ({ campaignId, ...data }) => ({
        url: `/api/campaign/${campaignId}`,
        method: "PUT",
        data,
      }),
      invalidatesTags: (_result, _error, { campaignId }) => [
        ...invalidatesList("Campaign", campaignId),
        { type: "Campaign", id: "ANALYTICS" },
      ],
    }),
    deactivateCampaign: build.mutation({
      query: (campaignId) => ({
        url: `/api/campaign/${campaignId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, id) => [
        ...invalidatesList("Campaign", id),
        { type: "Campaign", id: "ANALYTICS" },
      ],
    }),
    validateVoucher: build.mutation({
      query: (qrToken) => ({
        url: `/api/voucher/validate/${encodeURIComponent(qrToken)}`,
        method: "GET",
      }),
    }),
    redeemVoucher: build.mutation({
      query: (qrToken) => ({
        url: "/api/voucher/redeem",
        method: "POST",
        data: { qrToken },
      }),
      invalidatesTags: [
        { type: "Campaign", id: "LIST" },
        { type: "Campaign", id: "ANALYTICS" },
      ],
    }),
    getCampaignDashboardAnalytics: build.query({
      query: (params = {}) => ({
        url: "/api/campaign/analytics/dashboard",
        method: "GET",
        timeout: SLOW_REQUEST_TIMEOUT_MS,
        params: cleanParams(params),
      }),
      providesTags: [{ type: "Campaign", id: "ANALYTICS" }],
      ...ANALYTICS_CACHE,
    }),
    clearCampaignParticipation: build.mutation({
      query: (participationId) => ({
        url: `/api/campaign/participations/${participationId}/clear`,
        method: "POST",
      }),
      invalidatesTags: [
        { type: "Campaign", id: "LIST" },
        { type: "Campaign", id: "ANALYTICS" },
      ],
    }),
  }),
});

export const {
  useGetCampaignsQuery,
  useGetCampaignByIdQuery,
  useAddCampaignMutation,
  useUpdateCampaignMutation,
  useDeactivateCampaignMutation,
  useValidateVoucherMutation,
  useRedeemVoucherMutation,
  useGetCampaignDashboardAnalyticsQuery,
  useClearCampaignParticipationMutation,
} = campaignsApi;
