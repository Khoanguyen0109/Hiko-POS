import { baseApi } from "@/redux/api/baseApi";
import { providesList, invalidatesList } from "@/redux/api/tagHelpers";
import { SLOW_REQUEST_TIMEOUT_MS } from "@/shared/lib/requestTimeout";

const PEOPLE_CACHE = {
  keepUnusedDataFor: 300,
  refetchOnMountOrArgChange: 60,
};

const SALARY_CACHE = {
  keepUnusedDataFor: 120,
  refetchOnFocus: false,
};

const filterEmptyParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== "" && value !== null && value !== undefined
    )
  );

export const membersApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // --- Members ---
    getAllMembers: build.query({
      query: (params = {}) => ({
        url: "/api/member/",
        params,
      }),
      providesTags: (result) => providesList("Member", result),
      ...PEOPLE_CACHE,
    }),
    getMemberById: build.query({
      query: (id) => ({ url: `/api/member/${id}` }),
      providesTags: (_result, _error, id) => [{ type: "Member", id }],
      ...PEOPLE_CACHE,
    }),
    createMember: build.mutation({
      query: (data) => ({
        url: "/api/member/",
        method: "POST",
        data,
      }),
      invalidatesTags: [{ type: "Member", id: "LIST" }],
    }),
    updateMember: build.mutation({
      query: ({ id, ...data }) => ({
        url: `/api/member/${id}`,
        method: "PUT",
        data,
      }),
      invalidatesTags: (_result, _error, { id }) =>
        invalidatesList("Member", id),
    }),
    deleteMember: build.mutation({
      query: (id) => ({
        url: `/api/member/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, id) => invalidatesList("Member", id),
    }),
    toggleMemberActiveStatus: build.mutation({
      query: (id) => ({
        url: `/api/member/${id}/toggle-active`,
        method: "PATCH",
      }),
      invalidatesTags: (_result, _error, id) => invalidatesList("Member", id),
    }),
    getMemberStores: build.query({
      query: (id) => ({ url: `/api/member/${id}/stores` }),
      providesTags: (_result, _error, id) => [
        { type: "Member", id },
        { type: "Store", id: "LIST" },
      ],
      ...PEOPLE_CACHE,
    }),
    updateMemberStores: build.mutation({
      query: ({ id, assignments }) => ({
        url: `/api/member/${id}/stores`,
        method: "PUT",
        data: { assignments },
      }),
      invalidatesTags: (_result, _error, { id }) => [
        ...invalidatesList("Member", id),
        { type: "Store", id: "LIST" },
      ],
    }),
    getOwnProfile: build.query({
      query: () => ({ url: "/api/member/profile" }),
      providesTags: (result) =>
        result?._id
          ? [
              { type: "Member", id: result._id },
              { type: "Member", id: "PROFILE" },
            ]
          : [{ type: "Member", id: "PROFILE" }],
      ...PEOPLE_CACHE,
    }),
    updateOwnProfile: build.mutation({
      query: (data) => ({
        url: "/api/member/profile",
        method: "PUT",
        data,
      }),
      invalidatesTags: [{ type: "Member", id: "PROFILE" }, { type: "Member", id: "LIST" }],
    }),
    changePassword: build.mutation({
      query: (data) => ({
        url: "/api/member/change-password",
        method: "PUT",
        data,
      }),
    }),

    // --- Salary ---
    getMonthlySalary: build.query({
      query: ({ year, month }) => ({
        url: `/api/salary/${year}/${month}`,
      }),
      providesTags: (_result, _error, { year, month }) => [
        { type: "Salary", id: `${year}-${month}` },
        { type: "Salary", id: "LIST" },
      ],
      ...SALARY_CACHE,
    }),
    getAllMembersSalarySummary: build.query({
      query: (params = {}) => ({
        url: "/api/salary/summary/all",
        timeout: SLOW_REQUEST_TIMEOUT_MS,
        params: filterEmptyParams(params),
      }),
      providesTags: (result) => providesList("Salary", result),
      ...SALARY_CACHE,
    }),
  }),
});

export const {
  useGetAllMembersQuery,
  useGetMemberByIdQuery,
  useCreateMemberMutation,
  useUpdateMemberMutation,
  useDeleteMemberMutation,
  useToggleMemberActiveStatusMutation,
  useGetMemberStoresQuery,
  useUpdateMemberStoresMutation,
  useGetOwnProfileQuery,
  useUpdateOwnProfileMutation,
  useChangePasswordMutation,
  useGetMonthlySalaryQuery,
  useGetAllMembersSalarySummaryQuery,
} = membersApi;
