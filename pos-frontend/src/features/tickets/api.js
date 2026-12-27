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

const invalidateTickets = (id) => [
  ...invalidatesList("Ticket", id),
  { type: "Ticket", id: "SUMMARY" },
  { type: "Ticket", id: "MINE" },
];

export const ticketsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // ── Tickets ────────────────────────────────────────────────
    getTickets: build.query({
      query: (params = {}) => ({
        url: "/api/ticket",
        method: "GET",
        params: cleanParams(params),
      }),
      providesTags: (result) => providesList("Ticket", result),
    }),
    createTicket: build.mutation({
      query: (data) => ({ url: "/api/ticket", method: "POST", data }),
      invalidatesTags: invalidateTickets(),
    }),
    updateTicket: build.mutation({
      query: ({ ticketId, ...data }) => ({
        url: `/api/ticket/${ticketId}`,
        method: "PUT",
        data,
      }),
      invalidatesTags: (_result, _error, { ticketId }) =>
        invalidateTickets(ticketId),
    }),
    deleteTicket: build.mutation({
      query: (ticketId) => ({
        url: `/api/ticket/${ticketId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, id) => invalidateTickets(id),
    }),
    getTicketSummary: build.query({
      query: (params = {}) => ({
        url: "/api/ticket/summary",
        method: "GET",
        timeout: SLOW_REQUEST_TIMEOUT_MS,
        params: cleanParams({ month: params.month, year: params.year }),
      }),
      providesTags: [{ type: "Ticket", id: "SUMMARY" }],
      ...ANALYTICS_CACHE,
    }),
    getMyTickets: build.query({
      query: (params = {}) => ({
        url: "/api/ticket/my-tickets",
        method: "GET",
        params: cleanParams({ month: params.month, year: params.year }),
      }),
      providesTags: (result) => [
        ...providesList("Ticket", result),
        { type: "Ticket", id: "MINE" },
      ],
    }),
  }),
});

export const {
  useGetTicketsQuery,
  useCreateTicketMutation,
  useUpdateTicketMutation,
  useDeleteTicketMutation,
  useGetTicketSummaryQuery,
  useGetMyTicketsQuery,
} = ticketsApi;
