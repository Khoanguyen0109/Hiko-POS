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

const spendingSubListTags = (listId, result) => {
  const items = Array.isArray(result)
    ? result
    : Array.isArray(result?.data)
      ? result.data
      : [];
  return [
    ...items.map((item) => ({ type: "Spending", id: item._id })),
    { type: "Spending", id: listId },
  ];
};

const invalidateSpendingSub = (listId, id) =>
  id
    ? [
        { type: "Spending", id },
        { type: "Spending", id: listId },
      ]
    : [{ type: "Spending", id: listId }];

const invalidateSpendingRecords = (id) => [
  ...invalidatesList("Spending", id),
  { type: "Spending", id: "DASHBOARD" },
  { type: "Spending", id: "ANALYTICS" },
];

export const spendingApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // ── Spending ───────────────────────────────────────────────
    getSpending: build.query({
      query: (params = {}) => ({
        url: "/api/spending",
        method: "GET",
        params: cleanParams(params),
      }),
      providesTags: (result) => providesList("Spending", result),
    }),
    getSpendingById: build.query({
      query: (spendingId) => ({
        url: `/api/spending/${spendingId}`,
        method: "GET",
      }),
      providesTags: (_result, _error, id) => [{ type: "Spending", id }],
    }),
    addSpending: build.mutation({
      query: (data) => ({ url: "/api/spending/", method: "POST", data }),
      invalidatesTags: invalidateSpendingRecords(),
    }),
    updateSpending: build.mutation({
      query: ({ spendingId, ...spendingData }) => ({
        url: `/api/spending/${spendingId}`,
        method: "PUT",
        data: spendingData,
      }),
      invalidatesTags: (_result, _error, { spendingId }) =>
        invalidateSpendingRecords(spendingId),
    }),
    deleteSpending: build.mutation({
      query: (spendingId) => ({
        url: `/api/spending/${spendingId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, id) =>
        invalidateSpendingRecords(id),
    }),

    getSpendingCategories: build.query({
      query: (params = {}) => ({
        url: "/api/spending/categories",
        method: "GET",
        params: cleanParams(params),
      }),
      providesTags: (result) => spendingSubListTags("CATEGORY-LIST", result),
    }),
    getSpendingCategoryById: build.query({
      query: (categoryId) => ({
        url: `/api/spending/categories/${categoryId}`,
        method: "GET",
      }),
      providesTags: (_result, _error, id) => [{ type: "Spending", id }],
    }),
    addSpendingCategory: build.mutation({
      query: (data) => ({
        url: "/api/spending/categories/",
        method: "POST",
        data,
      }),
      invalidatesTags: invalidateSpendingSub("CATEGORY-LIST"),
    }),
    updateSpendingCategory: build.mutation({
      query: ({ categoryId, ...categoryData }) => ({
        url: `/api/spending/categories/${categoryId}`,
        method: "PUT",
        data: categoryData,
      }),
      invalidatesTags: (_result, _error, { categoryId }) =>
        invalidateSpendingSub("CATEGORY-LIST", categoryId),
    }),
    deleteSpendingCategory: build.mutation({
      query: (categoryId) => ({
        url: `/api/spending/categories/${categoryId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, id) =>
        invalidateSpendingSub("CATEGORY-LIST", id),
    }),

    getVendors: build.query({
      query: (params = {}) => ({
        url: "/api/spending/vendors",
        method: "GET",
        params: cleanParams(params),
      }),
      providesTags: (result) => spendingSubListTags("VENDOR-LIST", result),
    }),
    getVendorById: build.query({
      query: (vendorId) => ({
        url: `/api/spending/vendors/${vendorId}`,
        method: "GET",
      }),
      providesTags: (_result, _error, id) => [{ type: "Spending", id }],
    }),
    addVendor: build.mutation({
      query: (data) => ({
        url: "/api/spending/vendors/",
        method: "POST",
        data,
      }),
      invalidatesTags: invalidateSpendingSub("VENDOR-LIST"),
    }),
    updateVendor: build.mutation({
      query: ({ vendorId, ...vendorData }) => ({
        url: `/api/spending/vendors/${vendorId}`,
        method: "PUT",
        data: vendorData,
      }),
      invalidatesTags: (_result, _error, { vendorId }) =>
        invalidateSpendingSub("VENDOR-LIST", vendorId),
    }),
    deleteVendor: build.mutation({
      query: (vendorId) => ({
        url: `/api/spending/vendors/${vendorId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, id) =>
        invalidateSpendingSub("VENDOR-LIST", id),
    }),

    getSpendingDashboard: build.query({
      query: () => ({
        url: "/api/spending/analytics/dashboard",
        method: "GET",
        timeout: SLOW_REQUEST_TIMEOUT_MS,
      }),
      providesTags: [{ type: "Spending", id: "DASHBOARD" }],
      ...ANALYTICS_CACHE,
    }),
    getSpendingAnalytics: build.query({
      query: (params = {}) => ({
        url: "/api/spending/analytics/reports",
        method: "GET",
        timeout: SLOW_REQUEST_TIMEOUT_MS,
        params: cleanParams(params),
      }),
      providesTags: [{ type: "Spending", id: "ANALYTICS" }],
      ...ANALYTICS_CACHE,
    }),
  }),
});

export const {
  useGetSpendingQuery,
  useGetSpendingByIdQuery,
  useAddSpendingMutation,
  useUpdateSpendingMutation,
  useDeleteSpendingMutation,
  useGetSpendingCategoriesQuery,
  useGetSpendingCategoryByIdQuery,
  useAddSpendingCategoryMutation,
  useUpdateSpendingCategoryMutation,
  useDeleteSpendingCategoryMutation,
  useGetVendorsQuery,
  useGetVendorByIdQuery,
  useAddVendorMutation,
  useUpdateVendorMutation,
  useDeleteVendorMutation,
  useGetSpendingDashboardQuery,
  useGetSpendingAnalyticsQuery,
} = spendingApi;
