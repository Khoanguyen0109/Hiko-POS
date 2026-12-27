import { baseApi } from "@/redux/api/baseApi";
import { providesList, invalidatesList } from "@/redux/api/tagHelpers";

const CATALOG_CACHE = {
  keepUnusedDataFor: 300,
  refetchOnMountOrArgChange: 60,
};

const SEARCH_CACHE = {
  keepUnusedDataFor: 15,
};

export const customersApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // ── Customers ──────────────────────────────────────────────
    getCustomers: build.query({
      query: () => ({ url: "/api/customer", method: "GET" }),
      providesTags: (result) => providesList("Customer", result),
      ...CATALOG_CACHE,
    }),
    getCustomerById: build.query({
      query: (customerId) => ({
        url: `/api/customer/${customerId}`,
        method: "GET",
      }),
      providesTags: (_result, _error, id) => [{ type: "Customer", id }],
    }),
    addCustomer: build.mutation({
      query: (data) => ({ url: "/api/customer/", method: "POST", data }),
      invalidatesTags: invalidatesList("Customer"),
    }),
    updateCustomer: build.mutation({
      query: ({ customerId, ...customerData }) => ({
        url: `/api/customer/${customerId}`,
        method: "PUT",
        data: customerData,
      }),
      invalidatesTags: (_result, _error, { customerId }) =>
        invalidatesList("Customer", customerId),
    }),
    deleteCustomer: build.mutation({
      query: (customerId) => ({
        url: `/api/customer/${customerId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, id) =>
        invalidatesList("Customer", id),
    }),
    searchCustomers: build.query({
      query: (query) => ({
        url: "/api/customer/search",
        method: "GET",
        params: { q: query },
      }),
      ...SEARCH_CACHE,
    }),
    getCustomerRewards: build.query({
      query: (customerId) => ({
        url: `/api/customer/${customerId}/rewards`,
        method: "GET",
      }),
      providesTags: (_result, _error, id) => [{ type: "Customer", id }],
    }),
    getCustomerHistory: build.query({
      query: (customerId) => ({
        url: `/api/customer/${customerId}/history`,
        method: "GET",
      }),
      providesTags: (_result, _error, id) => [{ type: "Customer", id }],
    }),
  }),
});

export const {
  useGetCustomersQuery,
  useGetCustomerByIdQuery,
  useAddCustomerMutation,
  useUpdateCustomerMutation,
  useDeleteCustomerMutation,
  useSearchCustomersQuery,
  useGetCustomerRewardsQuery,
  useGetCustomerHistoryQuery,
} = customersApi;
