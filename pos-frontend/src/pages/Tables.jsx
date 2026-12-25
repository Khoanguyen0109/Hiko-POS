import { useState, useEffect } from "react";
import BackButton from "../components/shared/BackButton";
import TableCard from "../components/tables/TableCard";
import { useGetTablesQuery } from "../redux/api/endpoints";
import { unwrapList } from "../redux/api/queryResult";
import { useNotify } from "@/shared/hooks/useNotify";

const Tables = () => {
  const notify = useNotify();
  const { data: tablesResult, isLoading: loading, error } = useGetTablesQuery();
  const tables = unwrapList(tablesResult);
  const [status, setStatus] = useState("all");

  useEffect(() => {
    document.title = "POS | Tables";
  }, []);

  useEffect(() => {
    if (error) {
      notify.error(error);
    }
  }, [error, notify]);

  return (
    <section className="bg-surface-raised pb-20">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between px-4 sm:px-10 py-4 gap-4">
        <div className="flex items-center gap-4">
          <BackButton />
          <h1 className="text-content text-xl sm:text-2xl font-bold tracking-wider">
            Tables
          </h1>
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          <button
            onClick={() => setStatus("all")}
            className={`text-content-muted text-sm sm:text-lg ${
              status === "all" && "bg-[#383838] rounded-lg px-3 sm:px-5 py-2"
            } rounded-lg px-3 sm:px-5 py-2 font-semibold`}
          >
            All
          </button>
          <button
            onClick={() => setStatus("booked")}
            className={`text-content-muted text-sm sm:text-lg ${
              status === "booked" && "bg-[#383838] rounded-lg px-3 sm:px-5 py-2"
            } rounded-lg px-3 sm:px-5 py-2 font-semibold`}
          >
            Booked
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 px-4 sm:px-16 py-4 h-[calc(100vh-200px)] sm:h-[650px] overflow-y-scroll scrollbar-hide">
        {loading ? (
          <div className="col-span-full flex justify-center items-center">
            <div className="text-content-muted">Loading tables...</div>
          </div>
        ) : (
          tables?.map((table) => {
            return (
              <TableCard
                key={table._id}
                id={table._id}
                name={table.tableNo}
                status={table.status}
                initials={table?.currentOrder?.customerDetails?.name}
                seats={table.seats}
              />
            );
          })
        )}
      </div>
    </section>
  );
};

export default Tables;
