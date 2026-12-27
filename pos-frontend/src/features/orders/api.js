import { baseApi } from "@/redux/api/baseApi";
import { providesList, invalidatesList } from "@/redux/api/tagHelpers";
import { isTimeoutError, SLOW_REQUEST_TIMEOUT_MS } from "@/shared/lib/requestTimeout";

const ORDER_CACHE = {
  keepUnusedDataFor: 30,
  refetchOnMountOrArgChange: 15,
};

const ALL_FILTER = "all";

const buildOrderQueryParams = (params = {}) => {
  const queryParams = {};

  if (params.startDate) queryParams.startDate = params.startDate;
  if (params.endDate) queryParams.endDate = params.endDate;
  if (params.status && params.status !== ALL_FILTER) {
    queryParams.status = params.status;
  }
  if (params.createdBy && params.createdBy !== ALL_FILTER) {
    queryParams.createdBy = params.createdBy;
  }
  if (params.paymentMethod && params.paymentMethod !== ALL_FILTER) {
    queryParams.paymentMethod = params.paymentMethod;
  }
  if (params.thirdPartyVendor && params.thirdPartyVendor !== ALL_FILTER) {
    queryParams.thirdPartyVendor = params.thirdPartyVendor;
  }
  if (params.source && params.source !== ALL_FILTER) {
    queryParams.source = params.source;
  }
  if (params.paginate) {
    queryParams.paginate = "true";
    if (params.page) queryParams.page = params.page;
    if (params.limit) queryParams.limit = params.limit;
  }

  return queryParams;
};

const pickDefined = (fields) => {
  const data = {};
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined) data[key] = value;
  });
  return data;
};

export const ordersApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getOrders: build.query({
      query: (params = {}) => ({
        url: "/api/order",
        method: "GET",
        params: buildOrderQueryParams(params),
        // Without pages the answer holds every order of the period.
        timeout: params.paginate ? undefined : SLOW_REQUEST_TIMEOUT_MS,
      }),
      providesTags: (result) => providesList("Order", result),
      ...ORDER_CACHE,
    }),

    getOrderById: build.query({
      query: (orderId) => ({ url: `/api/order/${orderId}`, method: "GET" }),
      providesTags: (_result, _error, id) => [{ type: "Order", id }],
      ...ORDER_CACHE,
    }),

    createOrder: build.mutation({
      query: (data) => ({ url: "/api/order/", method: "POST", data }),
      invalidatesTags: (_result, _error, { customer }) => [
        { type: "Order", id: "LIST" },
        { type: "Table", id: "LIST" },
        // The order earned points, and may have used a reward.
        ...(customer ? [{ type: "Customer", id: customer }] : []),
      ],
    }),

    updateOrder: build.mutation({
      query: ({
        orderId,
        orderStatus,
        paymentMethod,
        thirdPartyVendor,
        appliedPromotions,
        appliedReward,
        customer,
      }) => ({
        url: `/api/order/${orderId}`,
        method: "PUT",
        data: pickDefined({
          orderStatus,
          paymentMethod,
          thirdPartyVendor,
          appliedPromotions,
          appliedReward,
          customer,
        }),
      }),
      invalidatesTags: (_result, error, { orderId, appliedReward }) => [
        ...invalidatesList("Order", orderId),
        { type: "Table", id: "LIST" },
        // The page fetches the rewards of the customer again only after a success.
        ...(appliedReward !== undefined && isTimeoutError(error) ? ["Customer"] : []),
      ],
    }),

    updateOrderItems: build.mutation({
      query: ({ orderId, items }) => ({
        url: `/api/order/${orderId}/items`,
        method: "PATCH",
        data: { items },
      }),
      invalidatesTags: (_result, _error, { orderId }) => [
        ...invalidatesList("Order", orderId),
        { type: "Table", id: "LIST" },
      ],
    }),

    deleteOrder: build.mutation({
      query: (orderId) => ({ url: `/api/order/${orderId}`, method: "DELETE" }),
      invalidatesTags: (_result, _error, orderId) => [
        ...invalidatesList("Order", orderId),
        { type: "Table", id: "LIST" },
      ],
    }),

    getPaymentByOrderId: build.query({
      query: (orderId) => ({
        url: `/api/payment/order/${orderId}`,
        method: "GET",
      }),
    }),

    getAllPayments: build.query({
      query: (params) => ({ url: "/api/payment", method: "GET", params }),
    }),

    processCashPayment: build.mutation({
      query: (data) => ({ url: "/api/payment/cash", method: "POST", data }),
      invalidatesTags: (_result, _error, { orderId }) =>
        invalidatesList("Order", orderId),
    }),
  }),
});

export const {
  useGetOrdersQuery,
  useGetOrderByIdQuery,
  useGetPaymentByOrderIdQuery,
  useGetAllPaymentsQuery,
  useCreateOrderMutation,
  useUpdateOrderMutation,
  useUpdateOrderItemsMutation,
  useDeleteOrderMutation,
  useProcessCashPaymentMutation,
} = ordersApi;

export const PLACE_ORDER_CACHE_KEY = "place-order";
