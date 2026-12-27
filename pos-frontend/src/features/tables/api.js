import { baseApi } from "@/redux/api/baseApi";
import { providesList, invalidatesList } from "@/redux/api/tagHelpers";

const TABLE_CACHE = {
  keepUnusedDataFor: 60,
  refetchOnMountOrArgChange: 30,
};

export const tablesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getTables: build.query({
      query: () => ({ url: "/api/table", method: "GET" }),
      providesTags: (result) => providesList("Table", result),
      ...TABLE_CACHE,
    }),

    createTable: build.mutation({
      query: (data) => ({ url: "/api/table/", method: "POST", data }),
      invalidatesTags: invalidatesList("Table"),
    }),

    updateTable: build.mutation({
      query: ({ tableId, ...tableData }) => ({
        url: `/api/table/${tableId}`,
        method: "PUT",
        data: tableData,
      }),
      invalidatesTags: (_result, _error, { tableId }) =>
        invalidatesList("Table", tableId),
    }),
  }),
});

export const {
  useGetTablesQuery,
  useCreateTableMutation,
  useUpdateTableMutation,
} = tablesApi;
