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

const storageOverviewTags = [
  { type: "StorageItem", id: "OVERVIEW" },
  { type: "StorageImport", id: "MISMATCH" },
  { type: "StorageExport", id: "MISMATCH" },
];

const withStoreHeader = (storeId) =>
  storeId
    ? { skipStoreHeader: true, headers: { "X-Store-Id": storeId } }
    : {};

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

export const storageApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // ── Storage suppliers ──────────────────────────────────────
    getSuppliers: build.query({
      query: (params = {}) => ({
        url: "/api/storage/supplier",
        method: "GET",
        params: cleanParams(params),
      }),
      providesTags: (result) => providesList("Supplier", result),
      ...CATALOG_CACHE,
    }),
    getActiveSuppliers: build.query({
      query: (storeId) => ({
        url: "/api/storage/supplier/active",
        method: "GET",
        ...withStoreHeader(typeof storeId === "string" && storeId ? storeId : undefined),
      }),
      providesTags: (result) => providesList("Supplier", result),
      ...CATALOG_CACHE,
    }),
    getSupplierById: build.query({
      query: (id) => ({
        url: `/api/storage/supplier/${id}`,
        method: "GET",
      }),
      providesTags: (_result, _error, id) => [{ type: "Supplier", id }],
    }),
    createSupplier: build.mutation({
      query: (data) => ({
        url: "/api/storage/supplier",
        method: "POST",
        data,
      }),
      invalidatesTags: invalidatesList("Supplier"),
    }),
    updateSupplier: build.mutation({
      query: ({ id, ...data }) => ({
        url: `/api/storage/supplier/${id}`,
        method: "PUT",
        data,
      }),
      invalidatesTags: (_result, _error, { id }) =>
        invalidatesList("Supplier", id),
    }),
    deleteSupplier: build.mutation({
      query: (id) => ({
        url: `/api/storage/supplier/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, id) => invalidatesList("Supplier", id),
    }),

    // ── Storage items ──────────────────────────────────────────
    getStorageItems: build.query({
      query: (params = {}) => {
        const { storeId, ...filters } = params && typeof params === "object" ? params : {};
        return {
          url: "/api/storage/item",
          method: "GET",
          params: cleanParams(filters),
          ...withStoreHeader(storeId),
        };
      },
      providesTags: (result) => providesList("StorageItem", result),
      ...CATALOG_CACHE,
    }),
    getStorageItemById: build.query({
      query: (id) => ({
        url: `/api/storage/item/${id}`,
        method: "GET",
      }),
      providesTags: (_result, _error, id) => [{ type: "StorageItem", id }],
    }),
    getStorageItemStores: build.query({
      query: (code) => ({
        url: `/api/storage/item/by-code/${encodeURIComponent(code)}/stores`,
        method: "GET",
      }),
      providesTags: [{ type: "StorageItem", id: "LIST" }],
    }),
    createStorageItem: build.mutation({
      query: (data) => ({ url: "/api/storage/item", method: "POST", data }),
      invalidatesTags: [
        { type: "StorageItem", id: "LIST" },
        { type: "StorageItem", id: "ANALYTICS" },
        { type: "StorageItem", id: "VARIANCE" },
        ...storageOverviewTags,
      ],
    }),
    updateStorageItem: build.mutation({
      query: ({ id, ...data }) => ({
        url: `/api/storage/item/${id}`,
        method: "PUT",
        data,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        ...invalidatesList("StorageItem", id),
        { type: "StorageItem", id: "ANALYTICS" },
        { type: "StorageItem", id: "VARIANCE" },
        ...storageOverviewTags,
      ],
    }),
    deleteStorageItem: build.mutation({
      query: (id) => ({
        url: `/api/storage/item/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, id) => [
        ...invalidatesList("StorageItem", id),
        { type: "StorageItem", id: "ANALYTICS" },
        { type: "StorageItem", id: "VARIANCE" },
        ...storageOverviewTags,
      ],
    }),
    getLowStockItems: build.query({
      query: () => ({ url: "/api/storage/item/low-stock", method: "GET" }),
      providesTags: [{ type: "StorageItem", id: "LIST" }],
    }),

    // ── Storage imports ────────────────────────────────────────
    getStorageImports: build.query({
      query: (params = {}) => ({
        url: "/api/storage/import",
        method: "GET",
        params: cleanParams(params),
      }),
      providesTags: (result) => providesList("StorageImport", result),
    }),
    getStorageImportById: build.query({
      query: (id) => ({
        url: `/api/storage/import/${id}`,
        method: "GET",
      }),
      providesTags: (_result, _error, id) => [{ type: "StorageImport", id }],
    }),
    createStorageImport: build.mutation({
      query: (payload) => {
        const { storeId, ...data } = payload || {};
        return {
          url: "/api/storage/import",
          method: "POST",
          data,
          ...withStoreHeader(storeId),
        };
      },
      invalidatesTags: [
        { type: "StorageImport", id: "LIST" },
        { type: "StorageItem", id: "LIST" },
        { type: "StorageItem", id: "ANALYTICS" },
        { type: "StorageItem", id: "VARIANCE" },
        ...storageOverviewTags,
      ],
    }),
    updateStorageImport: build.mutation({
      query: ({ id, ...data }) => ({
        url: `/api/storage/import/${id}`,
        method: "PUT",
        data,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        ...invalidatesList("StorageImport", id),
        { type: "StorageItem", id: "LIST" },
        { type: "StorageItem", id: "ANALYTICS" },
        { type: "StorageItem", id: "VARIANCE" },
        ...storageOverviewTags,
      ],
    }),
    cancelStorageImport: build.mutation({
      query: (id) => ({
        url: `/api/storage/import/${id}/cancel`,
        method: "PATCH",
      }),
      invalidatesTags: (_result, _error, id) => [
        ...invalidatesList("StorageImport", id),
        { type: "StorageItem", id: "LIST" },
        { type: "StorageItem", id: "ANALYTICS" },
        { type: "StorageItem", id: "VARIANCE" },
        ...storageOverviewTags,
      ],
    }),

    // ── Storage exports ────────────────────────────────────────
    getStorageExports: build.query({
      query: (params = {}) => ({
        url: "/api/storage/export",
        method: "GET",
        params: cleanParams(params),
      }),
      providesTags: (result) => providesList("StorageExport", result),
    }),
    getStorageExportById: build.query({
      query: (id) => ({
        url: `/api/storage/export/${id}`,
        method: "GET",
      }),
      providesTags: (_result, _error, id) => [{ type: "StorageExport", id }],
    }),
    createStorageExport: build.mutation({
      query: (payload) => {
        const { storeId, ...data } = payload || {};
        return {
          url: "/api/storage/export",
          method: "POST",
          data,
          ...withStoreHeader(storeId),
        };
      },
      invalidatesTags: [
        { type: "StorageExport", id: "LIST" },
        { type: "StorageItem", id: "LIST" },
        { type: "StorageItem", id: "ANALYTICS" },
        { type: "StorageItem", id: "VARIANCE" },
        ...storageOverviewTags,
      ],
    }),
    updateStorageExport: build.mutation({
      query: ({ id, ...data }) => ({
        url: `/api/storage/export/${id}`,
        method: "PUT",
        data,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        ...invalidatesList("StorageExport", id),
        { type: "StorageItem", id: "LIST" },
        { type: "StorageItem", id: "ANALYTICS" },
        { type: "StorageItem", id: "VARIANCE" },
        ...storageOverviewTags,
      ],
    }),
    cancelStorageExport: build.mutation({
      query: (id) => ({
        url: `/api/storage/export/${id}/cancel`,
        method: "PATCH",
      }),
      invalidatesTags: (_result, _error, id) => [
        ...invalidatesList("StorageExport", id),
        { type: "StorageItem", id: "LIST" },
        { type: "StorageItem", id: "ANALYTICS" },
        { type: "StorageItem", id: "VARIANCE" },
        ...storageOverviewTags,
      ],
    }),

    getStorageAnalytics: build.query({
      query: (params) => ({
        url: "/api/storage/analytics",
        method: "GET",
        timeout: SLOW_REQUEST_TIMEOUT_MS,
        params: cleanParams(params),
      }),
      providesTags: [{ type: "StorageItem", id: "ANALYTICS" }],
      ...ANALYTICS_CACHE,
    }),
    getStorageVariance: build.query({
      query: (params) => ({
        url: "/api/storage/variance",
        method: "GET",
        timeout: SLOW_REQUEST_TIMEOUT_MS,
        params: cleanParams(params),
      }),
      providesTags: [{ type: "StorageItem", id: "VARIANCE" }],
      ...ANALYTICS_CACHE,
    }),
    getStorageVarianceMovements: build.query({
      query: (params) => ({
        url: "/api/storage/variance/movements",
        method: "GET",
        timeout: SLOW_REQUEST_TIMEOUT_MS,
        params: cleanParams(params),
      }),
      providesTags: [{ type: "StorageItem", id: "VARIANCE" }],
      ...ANALYTICS_CACHE,
    }),
    getStorageOverview: build.query({
      query: () => ({
        url: "/api/storage/overview",
        method: "GET",
        timeout: SLOW_REQUEST_TIMEOUT_MS,
      }),
      providesTags: [{ type: "StorageItem", id: "OVERVIEW" }],
    }),
    patchStorageOverviewItem: build.mutation({
      query: ({ id, ...data }) => ({
        url: `/api/storage/overview/item/${id}`,
        method: "PATCH",
        data,
      }),
      invalidatesTags: storageOverviewTags,
    }),
    getTransferMismatches: build.query({
      query: (params = {}) => ({
        url: "/api/storage/transfer-mismatches",
        method: "GET",
        timeout: SLOW_REQUEST_TIMEOUT_MS,
        params: cleanParams(params),
      }),
      providesTags: [
        { type: "StorageImport", id: "MISMATCH" },
        { type: "StorageExport", id: "MISMATCH" },
      ],
    }),
  }),
});

export const {
  useGetSuppliersQuery,
  useGetActiveSuppliersQuery,
  useGetSupplierByIdQuery,
  useCreateSupplierMutation,
  useUpdateSupplierMutation,
  useDeleteSupplierMutation,
  useGetStorageItemsQuery,
  useGetStorageItemByIdQuery,
  useGetStorageItemStoresQuery,
  useCreateStorageItemMutation,
  useUpdateStorageItemMutation,
  useDeleteStorageItemMutation,
  useGetLowStockItemsQuery,
  useGetStorageImportsQuery,
  useLazyGetStorageImportsQuery,
  useGetStorageImportByIdQuery,
  useCreateStorageImportMutation,
  useUpdateStorageImportMutation,
  useCancelStorageImportMutation,
  useGetStorageExportsQuery,
  useLazyGetStorageExportsQuery,
  useGetStorageExportByIdQuery,
  useCreateStorageExportMutation,
  useUpdateStorageExportMutation,
  useCancelStorageExportMutation,
  useGetStorageAnalyticsQuery,
  useGetStorageVarianceQuery,
  useGetStorageVarianceMovementsQuery,
  useGetStorageOverviewQuery,
  usePatchStorageOverviewItemMutation,
  useGetTransferMismatchesQuery,
} = storageApi;
