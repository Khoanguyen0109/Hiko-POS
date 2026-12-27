import { useState } from "react";
import type { ChangeEvent, ReactElement } from "react";
import { MdStar } from "react-icons/md";
import { formatInstantLocal } from "@/shared/lib/date";
import type { MyTicketsSummary } from "@/types/ticket";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

interface MyTicketsSectionProps {
  month: number;
  year: number;
  currentYear: number;
  onMonthChange: (month: number) => void;
  onYearChange: (year: number) => void;
  ticketData: MyTicketsSummary | null;
  loading: boolean;
}

/** The signed-in member's own tickets: a month/year picker, score summary cards, and a collapsible ticket list. */
export const MyTicketsSection = ({ month, year, currentYear, onMonthChange, onYearChange, ticketData, loading }: MyTicketsSectionProps): ReactElement => {
  const [showTicketList, setShowTicketList] = useState(false);

  return (
    <div className="bg-surface-raised rounded-lg border border-line">
      <div className="p-4 sm:p-6 border-b border-line">
        <h2 className="text-content text-lg sm:text-xl font-semibold flex items-center gap-2">
          <MdStar size={18} className="sm:w-5 sm:h-5 text-brand" />
          My Tickets
        </h2>
        <p className="text-content-muted text-xs sm:text-sm mt-1">Your score tickets by month</p>
      </div>

      <div className="p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-3 flex-wrap">
          <select
            value={month}
            onChange={(e: ChangeEvent<HTMLSelectElement>) => onMonthChange(Number(e.target.value))}
            className="bg-surface-input border border-line rounded-lg px-3 py-2 text-content text-sm focus:outline-none focus:border-brand"
          >
            {MONTHS.map((m, i) => (
              <option key={i} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e: ChangeEvent<HTMLSelectElement>) => onYearChange(Number(e.target.value))}
            className="bg-surface-input border border-line rounded-lg px-3 py-2 text-content text-sm focus:outline-none focus:border-brand"
          >
            {Array.from({ length: 3 }, (_, i) => currentYear - i).map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="text-center py-6 text-content-muted text-sm">Loading tickets…</div>
        ) : ticketData ? (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-surface-input rounded-lg p-3">
                <p className="text-content-muted text-xs uppercase tracking-wide">Monthly Score</p>
                <p className="text-brand text-xl font-bold mt-1">{ticketData.monthlyScore}</p>
              </div>
              <div className="bg-surface-input rounded-lg p-3">
                <p className="text-content-muted text-xs uppercase tracking-wide">Monthly Tickets</p>
                <p className="text-content text-xl font-bold mt-1">{ticketData.monthlyCount}</p>
              </div>
              <div className="bg-surface-input rounded-lg p-3">
                <p className="text-content-muted text-xs uppercase tracking-wide">All-Time Score</p>
                <p className="text-brand text-xl font-bold mt-1">{ticketData.allTimeScore}</p>
              </div>
              <div className="bg-surface-input rounded-lg p-3">
                <p className="text-content-muted text-xs uppercase tracking-wide">All-Time Tickets</p>
                <p className="text-content text-xl font-bold mt-1">{ticketData.allTimeCount}</p>
              </div>
            </div>

            {ticketData.tickets?.length > 0 && (
              <div>
                <button
                  onClick={() => setShowTicketList(!showTicketList)}
                  className="w-full flex items-center justify-between px-4 py-3 bg-surface-input rounded-lg hover:bg-surface-hover transition-colors text-sm"
                >
                  <span className="text-content font-medium">
                    {ticketData.tickets.length} ticket{ticketData.tickets.length !== 1 ? "s" : ""} this month
                  </span>
                  <span className="text-content-muted">{showTicketList ? "▲" : "▼"}</span>
                </button>
                {showTicketList && (
                  <div className="mt-2 divide-y divide-line rounded-lg border border-line overflow-hidden">
                    {ticketData.tickets.map((t) => (
                      <div key={t._id} className="flex items-start gap-3 px-4 py-3 bg-surface-raised">
                        <MdStar size={16} className="text-brand mt-0.5 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-content text-sm font-medium truncate">{t.title}</p>
                          {t.note && <p className="text-content-subtle text-xs mt-0.5 truncate">{t.note}</p>}
                          <p className="text-content-muted text-xs mt-0.5">
                            {formatInstantLocal(t.createdAt, "date")}
                            {t.store?.name ? ` · ${t.store.name}` : ""}
                          </p>
                        </div>
                        <span className="text-brand font-bold text-sm flex-shrink-0">+{t.score}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {ticketData.tickets?.length === 0 && <p className="text-content-subtle text-sm text-center py-4">No tickets this month.</p>}
          </>
        ) : null}
      </div>
    </div>
  );
};
