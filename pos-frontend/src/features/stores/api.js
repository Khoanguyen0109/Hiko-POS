import { baseApi } from "@/redux/api/baseApi";
import { providesList, invalidatesList } from "@/redux/api/tagHelpers";

const PEOPLE_CACHE = {
  keepUnusedDataFor: 300,
  refetchOnMountOrArgChange: 60,
};

export const storesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // --- Stores ---
    getMyStores: build.query({
      query: () => ({ url: "/api/store/my-stores" }),
      providesTags: (result) => providesList("Store", result),
      ...PEOPLE_CACHE,
    }),
    getAllStores: build.query({
      query: () => ({ url: "/api/store" }),
      providesTags: (result) => providesList("Store", result),
      ...PEOPLE_CACHE,
    }),
    createStore: build.mutation({
      query: (data) => ({
        url: "/api/store",
        method: "POST",
        data,
      }),
      invalidatesTags: [{ type: "Store", id: "LIST" }],
    }),
    getStoreById: build.query({
      query: (id) => ({ url: `/api/store/${id}` }),
      providesTags: (_result, _error, id) => [{ type: "Store", id }],
      ...PEOPLE_CACHE,
    }),
    updateStore: build.mutation({
      query: ({ id, ...data }) => ({
        url: `/api/store/${id}`,
        method: "PUT",
        data,
      }),
      invalidatesTags: (_result, _error, { id }) => invalidatesList("Store", id),
    }),
    deleteStore: build.mutation({
      query: (id) => ({
        url: `/api/store/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, id) => invalidatesList("Store", id),
    }),
    getStoreMembers: build.query({
      query: (storeId) => ({ url: `/api/store/${storeId}/members` }),
      providesTags: (result, _error, storeId) => [
        ...providesList("Member", result),
        { type: "Store", id: storeId },
      ],
      ...PEOPLE_CACHE,
    }),
    addStoreMember: build.mutation({
      query: ({ storeId, ...data }) => ({
        url: `/api/store/${storeId}/members`,
        method: "POST",
        data,
      }),
      invalidatesTags: (_result, _error, { storeId, userId }) => [
        ...invalidatesList("Store", storeId),
        ...invalidatesList("Member", userId),
      ],
    }),
    updateStoreMemberRole: build.mutation({
      query: ({ storeId, userId, ...data }) => ({
        url: `/api/store/${storeId}/members/${userId}`,
        method: "PUT",
        data,
      }),
      invalidatesTags: (_result, _error, { storeId, userId }) => [
        ...invalidatesList("Store", storeId),
        ...invalidatesList("Member", userId),
      ],
    }),
    removeStoreMember: build.mutation({
      query: ({ storeId, userId }) => ({
        url: `/api/store/${storeId}/members/${userId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, { storeId, userId }) => [
        ...invalidatesList("Store", storeId),
        ...invalidatesList("Member", userId),
      ],
    }),
  }),
});

export const {
  useGetMyStoresQuery,
  useGetAllStoresQuery,
  useCreateStoreMutation,
  useGetStoreByIdQuery,
  useUpdateStoreMutation,
  useDeleteStoreMutation,
  useGetStoreMembersQuery,
  useAddStoreMemberMutation,
  useUpdateStoreMemberRoleMutation,
  useRemoveStoreMemberMutation,
} = storesApi;
