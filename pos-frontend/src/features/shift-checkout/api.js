import { baseApi } from "@/redux/api/baseApi";
import { providesList, invalidatesList } from "@/redux/api/tagHelpers";

const SCHEDULE_CACHE = {
  keepUnusedDataFor: 60,
  refetchOnMountOrArgChange: 30,
};

export const shiftCheckoutApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getShiftCheckoutPreview: build.query({
      query: ({ scheduleId, memberId } = {}) => ({
        url: `/api/shift-checkout/preview/${scheduleId}`,
        params: memberId ? { memberId } : undefined,
      }),
      providesTags: (_result, _error, arg) => [
        { type: "ShiftCheckout", id: arg?.scheduleId },
        { type: "ShiftCheckout", id: "LIST" },
      ],
      ...SCHEDULE_CACHE,
    }),
    submitShiftCheckout: build.mutation({
      query: (data) => ({
        url: "/api/shift-checkout",
        method: "POST",
        data,
      }),
      invalidatesTags: [
        { type: "ShiftCheckout", id: "LIST" },
        { type: "Schedule", id: "LIST" },
      ],
    }),
    submitShiftCheckIn: build.mutation({
      query: (data) => ({
        url: "/api/shift-checkout/check-in",
        method: "POST",
        data,
      }),
      invalidatesTags: [
        { type: "ShiftCheckout", id: "LIST" },
        { type: "Schedule", id: "LIST" },
      ],
    }),
    getMyShiftCheckoutsToday: build.query({
      query: (params) => ({
        url: "/api/shift-checkout/my-today",
        params,
      }),
      providesTags: (result) => providesList("ShiftCheckout", result),
      ...SCHEDULE_CACHE,
    }),
    getDayShiftCheckouts: build.query({
      query: (date) => ({ url: `/api/shift-checkout/day/${date}` }),
      providesTags: (result) => providesList("ShiftCheckout", result),
      ...SCHEDULE_CACHE,
    }),
    getShiftCheckoutList: build.query({
      query: (params) => ({
        url: "/api/shift-checkout/list",
        params,
      }),
      providesTags: (result) => providesList("ShiftCheckout", result),
      ...SCHEDULE_CACHE,
    }),
    getShiftCheckoutById: build.query({
      query: (id) => ({ url: `/api/shift-checkout/${id}` }),
      providesTags: (_result, _error, id) => [{ type: "ShiftCheckout", id }],
      ...SCHEDULE_CACHE,
    }),
    deleteShiftCheckout: build.mutation({
      query: (id) => ({
        url: `/api/shift-checkout/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, id) => [
        ...invalidatesList("ShiftCheckout", id),
        { type: "Schedule", id: "LIST" },
      ],
    }),
    updateShiftCheckout: build.mutation({
      query: ({ id, ...data }) => ({
        url: `/api/shift-checkout/${id}`,
        method: "PATCH",
        data,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        ...invalidatesList("ShiftCheckout", id),
        { type: "Schedule", id: "LIST" },
      ],
    }),
  }),
});

export const {
  useGetShiftCheckoutPreviewQuery,
  useSubmitShiftCheckoutMutation,
  useSubmitShiftCheckInMutation,
  useGetMyShiftCheckoutsTodayQuery,
  useGetDayShiftCheckoutsQuery,
  useGetShiftCheckoutListQuery,
  useGetShiftCheckoutByIdQuery,
  useDeleteShiftCheckoutMutation,
  useUpdateShiftCheckoutMutation,
} = shiftCheckoutApi;
