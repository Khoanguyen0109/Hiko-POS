import { useState } from "react";
import type { ChangeEvent, ReactElement } from "react";
import { MdAccessTime, MdAttachMoney, MdCalendarToday, MdCancel, MdCheckCircle, MdStar } from "react-icons/md";
import { EXTRA_WORK_TYPE } from "@/constants/schedule";
import type { ExtraWorkType } from "@/constants/schedule";
import { formatInstant } from "@/shared/lib/date";
import type { MonthlySalary } from "@/types/schedule";

const WORK_TYPE_COLORS: Record<ExtraWorkType, string> = {
  [EXTRA_WORK_TYPE.OVERTIME]: "bg-orange-900/20 text-orange-400 border-orange-700",
  [EXTRA_WORK_TYPE.EXTRA_SHIFT]: "bg-blue-900/20 text-blue-400 border-blue-700",
  [EXTRA_WORK_TYPE.EMERGENCY]: "bg-red-900/20 text-red-400 border-red-700",
  [EXTRA_WORK_TYPE.TRAINING]: "bg-green-900/20 text-green-400 border-green-700",
  [EXTRA_WORK_TYPE.EVENT]: "bg-purple-900/20 text-purple-400 border-purple-700",
  [EXTRA_WORK_TYPE.OTHER]: "bg-gray-900/20 text-gray-400 border-gray-700",
};

const getWorkTypeColor = (workType: string): string =>
  WORK_TYPE_COLORS[workType as ExtraWorkType] || WORK_TYPE_COLORS[EXTRA_WORK_TYPE.OTHER];

interface SalaryCalculatorSectionProps {
  month: number;
  year: number;
  currentYear: number;
  onMonthChange: (month: number) => void;
  onYearChange: (year: number) => void;
  salaryData: MonthlySalary | null;
  loading: boolean;
}

/** Monthly salary calculator: a month/year picker, summary cards, the by-store table, and the shift and extra work breakdowns. */
export const SalaryCalculatorSection = ({
  month,
  year,
  currentYear,
  onMonthChange,
  onYearChange,
  salaryData,
  loading,
}: SalaryCalculatorSectionProps): ReactElement => {
  const [showShiftDetails, setShowShiftDetails] = useState(false);
  const [showExtraWorkDetails, setShowExtraWorkDetails] = useState(false);

  return (
    <div className="bg-gradient-to-br from-surface-raised to-surface rounded-lg sm:rounded-xl border border-line shadow-xl overflow-hidden">
      <div className="bg-gradient-to-r from-accent/10 to-brand/10 p-3 sm:p-6 border-b border-line">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-content text-lg sm:text-2xl font-bold flex items-center gap-2 sm:gap-3">
              <div className="p-1.5 sm:p-2 bg-gradient-to-br from-accent to-brand rounded-lg">
                <MdAttachMoney size={18} className="sm:w-6 sm:h-6 text-content" />
              </div>
              Monthly Salary
            </h2>
            <p className="text-content-muted text-xs sm:text-sm mt-1 sm:mt-2 ml-0 sm:ml-14">Earnings and tickets across every assigned store</p>
          </div>
        </div>
      </div>

      <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
        <div className="bg-surface-input/50 rounded-lg p-3 sm:p-4 border border-line-strong">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="flex items-center gap-2 text-content-muted text-xs sm:text-sm font-medium mb-1.5 sm:mb-2">
                <MdCalendarToday size={14} className="sm:w-4 sm:h-4" />
                Select Month
              </label>
              <select
                value={month}
                onChange={(e: ChangeEvent<HTMLSelectElement>) => onMonthChange(parseInt(e.target.value, 10))}
                className="w-full px-3 sm:px-4 py-2 sm:py-3 bg-surface-raised text-content text-sm border border-line-strong rounded-lg focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-all cursor-pointer hover:border-accent/50"
              >
                {Array.from({ length: 12 }, (_, i) => {
                  const monthDate = new Date(2000, i, 1);
                  return (
                    <option key={i + 1} value={i + 1}>
                      {monthDate.toLocaleString("en-US", { month: "long" })}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block text-content-muted text-xs sm:text-sm font-medium mb-1.5 sm:mb-2">Select Year</label>
              <select
                value={year}
                onChange={(e: ChangeEvent<HTMLSelectElement>) => onYearChange(parseInt(e.target.value, 10))}
                className="w-full px-3 sm:px-4 py-2 sm:py-3 bg-surface-raised text-content text-sm border border-line-strong rounded-lg focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-all cursor-pointer hover:border-accent/50"
              >
                {Array.from({ length: 5 }, (_, i) => {
                  const optionYear = currentYear - 2 + i;
                  return (
                    <option key={optionYear} value={optionYear}>
                      {optionYear}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-8 sm:py-12">
            <div className="animate-spin rounded-full h-12 w-12 sm:h-16 sm:w-16 border-t-4 border-b-4 border-accent mb-4"></div>
            <p className="text-content-muted text-xs sm:text-sm">Loading salary data...</p>
          </div>
        ) : salaryData ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-4">
              <div className="bg-gradient-to-br from-surface-input to-surface-raised rounded-lg sm:rounded-xl p-3 sm:p-5 border border-line-strong hover:border-accent/50 transition-all">
                <div className="flex items-center justify-between mb-2 sm:mb-3">
                  <p className="text-content-muted text-[10px] sm:text-xs font-medium uppercase tracking-wide">Total Shifts</p>
                  <MdCalendarToday className="text-content-subtle w-3 h-3 sm:w-4 sm:h-4" />
                </div>
                <p className="text-content text-base sm:text-lg font-bold">{salaryData.summary.totalShifts}</p>
                <p className="text-content-subtle text-[10px] sm:text-xs mt-1 sm:mt-2">shifts this month</p>
              </div>

              <div className="bg-gradient-to-br from-surface-input to-surface-raised rounded-lg sm:rounded-xl p-3 sm:p-5 border border-line-strong hover:border-brand/50 transition-all">
                <div className="flex items-center justify-between mb-2 sm:mb-3">
                  <p className="text-content-muted text-[10px] sm:text-xs font-medium uppercase tracking-wide">Total Hours</p>
                  <MdAccessTime className="text-content-subtle w-3 h-3 sm:w-4 sm:h-4" />
                </div>
                <p className="text-brand text-base sm:text-lg font-bold">{salaryData.summary.totalHours}h</p>
                <p className="text-content-subtle text-[9px] sm:text-xs mt-1 sm:mt-2 leading-tight">
                  {salaryData.summary.regularHours !== undefined && salaryData.summary.regularHours > 0 && (
                    <span className="block sm:inline">Regular: {salaryData.summary.regularHours}h</span>
                  )}
                  {salaryData.summary.extraWorkHours !== undefined && salaryData.summary.extraWorkHours !== 0 && (
                    <span className={`block sm:inline ${salaryData.summary.extraWorkHours > 0 ? "text-accent" : "text-red-400"}`}>
                      {salaryData.summary.regularHours && salaryData.summary.regularHours > 0 ? " " : ""}
                      Extra: {salaryData.summary.extraWorkHours > 0 ? "+" : ""}
                      {salaryData.summary.extraWorkHours}h
                    </span>
                  )}
                </p>
              </div>

              <div className="bg-gradient-to-br from-surface-input to-surface-raised rounded-lg sm:rounded-xl p-3 sm:p-5 border border-line-strong hover:border-accent/50 transition-all">
                <div className="flex items-center justify-between mb-2 sm:mb-3">
                  <p className="text-content-muted text-[10px] sm:text-xs font-medium uppercase tracking-wide">Hourly Rate</p>
                  <MdAttachMoney className="text-content-subtle w-3 h-3 sm:w-4 sm:h-4" />
                </div>
                <p className="text-content text-base sm:text-lg font-bold">{salaryData.summary.hourlyRate}</p>
                <p className="text-content-subtle text-[10px] sm:text-xs mt-1 sm:mt-2">per hour</p>
              </div>

              <div className="bg-gradient-to-br from-accent/20 via-accent/10 to-brand/10 rounded-lg sm:rounded-xl p-3 sm:p-5 border-2 border-accent/50 shadow-lg shadow-accent/10 hover:shadow-accent/20 transition-all relative overflow-hidden">
                <div className="absolute top-0 right-0 w-20 h-20 bg-accent/10 rounded-full blur-2xl"></div>
                <div className="relative z-10">
                  <div className="flex items-center justify-between mb-2 sm:mb-3">
                    <p className="text-accent text-[10px] sm:text-xs font-bold uppercase tracking-wide">Total Salary</p>
                    <MdAttachMoney className="text-accent w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <p className="text-accent text-base sm:text-lg font-bold">{salaryData.summary.totalSalary.toLocaleString("en-US")}</p>
                  <p className="text-accent/70 text-[9px] sm:text-xs mt-1 sm:mt-2 font-medium leading-tight">
                    {salaryData.summary.regularSalary !== undefined && salaryData.summary.regularSalary > 0 && (
                      <span className="block sm:inline">Regular: {salaryData.summary.regularSalary}</span>
                    )}
                    {salaryData.summary.extraWorkPayment !== undefined && salaryData.summary.extraWorkPayment !== 0 && (
                      <span className={`block sm:inline ${salaryData.summary.extraWorkPayment > 0 ? "text-accent" : "text-red-400"}`}>
                        {salaryData.summary.regularSalary !== undefined && salaryData.summary.regularSalary > 0 ? " " : ""}
                        Extra: {salaryData.summary.extraWorkPayment > 0 ? "+" : ""}
                        {Math.abs(salaryData.summary.extraWorkPayment)}
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="bg-gradient-to-br from-surface-input to-surface-raised rounded-lg sm:rounded-xl p-3 sm:p-5 border border-line-strong hover:border-brand/50 transition-all">
                <div className="flex items-center justify-between mb-2 sm:mb-3">
                  <p className="text-content-muted text-[10px] sm:text-xs font-medium uppercase tracking-wide">Tickets</p>
                  <MdStar className="text-content-subtle w-3 h-3 sm:w-4 sm:h-4" />
                </div>
                <p className="text-content text-base sm:text-lg font-bold">{salaryData.summary.totalTickets || 0}</p>
                <p className="text-content-subtle text-[10px] sm:text-xs mt-1 sm:mt-2">{salaryData.period.monthName}</p>
              </div>

              <div className="bg-gradient-to-br from-surface-input to-surface-raised rounded-lg sm:rounded-xl p-3 sm:p-5 border border-line-strong hover:border-brand/50 transition-all">
                <div className="flex items-center justify-between mb-2 sm:mb-3">
                  <p className="text-content-muted text-[10px] sm:text-xs font-medium uppercase tracking-wide">Ticket Points</p>
                  <MdStar className="text-brand w-3 h-3 sm:w-4 sm:h-4" />
                </div>
                <p className="text-brand text-base sm:text-lg font-bold">{salaryData.summary.totalTicketScore || 0}</p>
                <p className="text-content-subtle text-[10px] sm:text-xs mt-1 sm:mt-2">{salaryData.period.monthName}</p>
              </div>
            </div>

            {salaryData.stores && salaryData.stores.length > 0 && (
              <div className="bg-surface-input/30 rounded-lg sm:rounded-xl border border-line-strong overflow-hidden">
                <div className="px-3 sm:px-6 py-3 sm:py-4 border-b border-line-strong">
                  <p className="text-content font-semibold text-sm sm:text-base">By store</p>
                  <p className="text-content-muted text-[10px] sm:text-xs mt-0.5">Every store you are assigned to this month</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px]">
                    <thead>
                      <tr className="border-b border-line">
                        <th className="px-3 sm:px-4 py-2 text-left text-content-muted text-[10px] sm:text-xs font-medium">Store</th>
                        <th className="px-3 sm:px-4 py-2 text-right text-content-muted text-[10px] sm:text-xs font-medium">Shifts</th>
                        <th className="px-3 sm:px-4 py-2 text-right text-content-muted text-[10px] sm:text-xs font-medium">Hours</th>
                        <th className="px-3 sm:px-4 py-2 text-right text-content-muted text-[10px] sm:text-xs font-medium">Pay</th>
                        <th className="px-3 sm:px-4 py-2 text-right text-content-muted text-[10px] sm:text-xs font-medium">Tickets</th>
                        <th className="px-3 sm:px-4 py-2 text-right text-content-muted text-[10px] sm:text-xs font-medium">Points</th>
                      </tr>
                    </thead>
                    <tbody>
                      {salaryData.stores.map((row) => (
                        <tr key={row.store.id} className="border-b border-line last:border-0">
                          <td className="px-3 sm:px-4 py-2.5 text-content text-xs sm:text-sm font-medium">{row.store.name}</td>
                          <td className="px-3 sm:px-4 py-2.5 text-content text-xs sm:text-sm text-right">{row.summary.totalShifts}</td>
                          <td className="px-3 sm:px-4 py-2.5 text-brand text-xs sm:text-sm text-right">{row.summary.totalHours}h</td>
                          <td className="px-3 sm:px-4 py-2.5 text-accent text-xs sm:text-sm text-right">{row.summary.totalSalary.toLocaleString("en-US")}</td>
                          <td className="px-3 sm:px-4 py-2.5 text-content text-xs sm:text-sm text-right">{row.summary.totalTickets}</td>
                          <td className="px-3 sm:px-4 py-2.5 text-brand text-xs sm:text-sm text-right">{row.summary.totalTicketScore}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {salaryData.shifts && salaryData.shifts.length > 0 && (
              <div className="bg-surface-input/30 rounded-lg sm:rounded-xl border border-line-strong overflow-hidden">
                <button
                  onClick={() => setShowShiftDetails(!showShiftDetails)}
                  className="w-full flex items-center justify-between px-3 sm:px-6 py-3 sm:py-4 bg-surface-input/50 hover:bg-surface-hover transition-all group"
                >
                  <div className="flex items-center gap-2 sm:gap-3">
                    <div className={`p-1.5 sm:p-2 rounded-lg transition-all ${showShiftDetails ? "bg-accent/20" : "bg-line-strong"}`}>
                      <MdCalendarToday size={16} className={`sm:w-4 sm:h-4 ${showShiftDetails ? "text-accent" : "text-content-muted"}`} />
                    </div>
                    <div className="text-left">
                      <span className="text-content font-semibold text-sm sm:text-base">Shift Details</span>
                      <p className="text-content-muted text-[10px] sm:text-xs mt-0.5">{salaryData.shifts.length} shifts recorded</p>
                    </div>
                  </div>
                  <div className={`p-1.5 sm:p-2 rounded-lg transition-all ${showShiftDetails ? "bg-accent/10 rotate-180" : "bg-line-strong"}`}>
                    <span className="text-content-muted font-bold text-xs">▼</span>
                  </div>
                </button>

                {showShiftDetails && (
                  <div className="p-2 sm:p-4 space-y-2 sm:space-y-3 max-h-[400px] sm:max-h-[500px] overflow-y-auto bg-surface-raised/50">
                    {salaryData.shifts.map((shift, index) => (
                      <div
                        key={index}
                        className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 sm:p-4 bg-surface-input rounded-lg hover:bg-surface-hover transition-all border border-line-strong hover:border-accent/30 group"
                      >
                        <div className="flex items-center gap-2 sm:gap-4 mb-2 sm:mb-0">
                          <div
                            className="w-1 h-8 sm:h-12 rounded-full group-hover:shadow-lg transition-all"
                            style={{ backgroundColor: shift.color, boxShadow: `0 0 10px ${shift.color}40` }}
                          />
                          <div>
                            <p className="text-content font-semibold text-xs sm:text-sm">{formatInstant(shift.date, "weekdayMonthDayYear")}</p>
                            <p className="text-content-muted text-[10px] sm:text-xs mt-0.5 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full" style={{ backgroundColor: shift.color }}></span>
                              {shift.shiftName}
                              {shift.storeName ? <span className="text-content-subtle"> · {shift.storeName}</span> : null}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 sm:gap-4 sm:gap-6">
                          <div className="text-center sm:text-right">
                            <p className="text-content-subtle text-[9px] sm:text-xs uppercase tracking-wide mb-0.5 sm:mb-1">Time</p>
                            <p className="text-content text-xs sm:text-sm font-medium flex items-center gap-1 justify-center sm:justify-end">
                              <MdAccessTime size={12} className="sm:w-3.5 sm:h-3.5 text-accent" />
                              <span className="text-[10px] sm:text-xs">{shift.startTime}</span>
                              <span className="text-content-subtle">-</span>
                              <span className="text-[10px] sm:text-xs">{shift.endTime}</span>
                            </p>
                          </div>
                          <div className="text-center sm:text-right">
                            <p className="text-content-subtle text-[9px] sm:text-xs uppercase tracking-wide mb-0.5 sm:mb-1">Hours</p>
                            <p className="text-brand text-sm sm:text-base font-bold">{shift.hours}h</p>
                          </div>
                          <div className="text-center sm:text-right">
                            <p className="text-content-subtle text-[9px] sm:text-xs uppercase tracking-wide mb-0.5 sm:mb-1">Earned</p>
                            <p className="text-accent text-sm sm:text-base font-bold">
                              {(shift.hours * salaryData.summary.hourlyRate).toLocaleString("en-US")}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {salaryData.shifts &&
              salaryData.shifts.length === 0 &&
              (!salaryData.extraWork || salaryData.extraWork.length === 0) &&
              !(salaryData.summary.totalTickets && salaryData.summary.totalTickets > 0) && (
                <div className="text-center py-8 sm:py-16 bg-surface-input/30 rounded-lg sm:rounded-xl border border-dashed border-line-strong">
                  <div className="inline-block p-3 sm:p-4 bg-surface-raised rounded-full mb-3 sm:mb-4">
                    <MdCalendarToday size={32} className="sm:w-12 sm:h-12 text-line-strong" />
                  </div>
                  <p className="text-content-muted text-sm sm:text-lg font-medium">No activity at any assigned store this month</p>
                  <p className="text-content-subtle text-xs sm:text-sm mt-2 max-w-md mx-auto px-4">
                    Your salary and tickets will show here once shifts or tickets are recorded
                  </p>
                </div>
              )}

            {salaryData.extraWork && salaryData.extraWork.length > 0 && (
              <div className="bg-surface-input/30 rounded-lg sm:rounded-xl border border-line-strong overflow-hidden">
                <button
                  onClick={() => setShowExtraWorkDetails(!showExtraWorkDetails)}
                  className="w-full flex items-center justify-between px-3 sm:px-6 py-3 sm:py-4 bg-surface-input/50 hover:bg-surface-hover transition-all group"
                >
                  <div className="flex items-center gap-2 sm:gap-3">
                    <div className={`p-1.5 sm:p-2 rounded-lg transition-all ${showExtraWorkDetails ? "bg-brand-20" : "bg-line-strong"}`}>
                      <MdAccessTime size={16} className={`sm:w-4 sm:h-4 ${showExtraWorkDetails ? "text-brand" : "text-content-muted"}`} />
                    </div>
                    <div className="text-left">
                      <span className="text-content font-semibold text-sm sm:text-base">Extra Work Entries</span>
                      <p className="text-content-muted text-[10px] sm:text-xs mt-0.5">
                        {salaryData.extraWork.length} {salaryData.extraWork.length === 1 ? "entry" : "entries"} •
                        <span className="hidden sm:inline">
                          {" "}
                          Total: {salaryData.summary.extraWorkHours || 0}h • Payment: {salaryData.summary.extraWorkPayment || 0}
                        </span>
                        <span className="sm:hidden block">
                          {" "}
                          {salaryData.summary.extraWorkHours || 0}h • {salaryData.summary.extraWorkPayment || 0}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className={`p-1.5 sm:p-2 rounded-lg transition-all ${showExtraWorkDetails ? "bg-brand-10 rotate-180" : "bg-line-strong"}`}>
                    <span className="text-content-muted font-bold text-xs">▼</span>
                  </div>
                </button>

                {showExtraWorkDetails && (
                  <div className="p-2 sm:p-4 bg-surface-raised/50">
                    <div className="overflow-x-auto -mx-2 sm:mx-0">
                      <table className="w-full min-w-[600px]">
                        <thead>
                          <tr className="border-b border-line">
                            <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-content-muted text-[10px] sm:text-xs font-medium">Date</th>
                            <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-content-muted text-[10px] sm:text-xs font-medium">Store</th>
                            <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-content-muted text-[10px] sm:text-xs font-medium">Type</th>
                            <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-content-muted text-[10px] sm:text-xs font-medium">Duration</th>
                            <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-content-muted text-[10px] sm:text-xs font-medium hidden sm:table-cell">Rate</th>
                            <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-content-muted text-[10px] sm:text-xs font-medium">Payment</th>
                            <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-content-muted text-[10px] sm:text-xs font-medium">Status</th>
                            <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-content-muted text-[10px] sm:text-xs font-medium hidden md:table-cell">
                              Description
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {salaryData.extraWork.map((entry, index) => (
                            <tr key={index} className="border-b border-line hover:bg-surface-input transition-colors">
                              <td className="px-2 sm:px-4 py-2 sm:py-3 text-content text-xs sm:text-sm">{formatInstant(entry.date, "monthDayYear")}</td>
                              <td className="px-2 sm:px-4 py-2 sm:py-3 text-content-muted text-xs sm:text-sm">{entry.storeName || "-"}</td>
                              <td className="px-2 sm:px-4 py-2 sm:py-3">
                                <span
                                  className={`inline-flex px-1.5 sm:px-2 py-0.5 sm:py-1 rounded text-[10px] sm:text-xs font-medium border ${getWorkTypeColor(entry.workType)}`}
                                >
                                  {entry.workType.replace("_", " ")}
                                </span>
                              </td>
                              <td
                                className={`px-2 sm:px-4 py-2 sm:py-3 text-xs sm:text-sm font-medium ${
                                  entry.durationHours < 0 ? "text-red-400" : "text-accent"
                                }`}
                              >
                                {entry.durationHours > 0 ? "+" : ""}
                                {entry.durationHours}h
                              </td>
                              <td className="px-2 sm:px-4 py-2 sm:py-3 text-content-muted text-xs sm:text-sm hidden sm:table-cell">{entry.hourlyRate || 0}</td>
                              <td
                                className={`px-2 sm:px-4 py-2 sm:py-3 text-xs sm:text-sm font-medium ${
                                  (entry.paymentAmount || 0) < 0 ? "text-red-400" : "text-brand"
                                }`}
                              >
                                {(entry.paymentAmount || 0) > 0 ? "+" : ""}
                                {entry.paymentAmount || 0}
                              </td>
                              <td className="px-2 sm:px-4 py-2 sm:py-3">
                                <div className="flex flex-col gap-0.5 sm:gap-1">
                                  <span
                                    className={`inline-flex items-center px-1.5 sm:px-2 py-0.5 sm:py-1 rounded text-[9px] sm:text-xs font-medium ${
                                      entry.isApproved ? "bg-green-900/30 text-green-400" : "bg-yellow-900/30 text-yellow-400"
                                    }`}
                                  >
                                    {entry.isApproved ? (
                                      <>
                                        <MdCheckCircle size={10} className="sm:w-3 sm:h-3 mr-0.5 sm:mr-1" /> <span className="hidden sm:inline">Approved</span>
                                      </>
                                    ) : (
                                      <>
                                        <MdCancel size={10} className="sm:w-3 sm:h-3 mr-0.5 sm:mr-1" /> <span className="hidden sm:inline">Pending</span>
                                      </>
                                    )}
                                  </span>
                                  {entry.isApproved && (
                                    <span
                                      className={`inline-flex items-center px-1.5 sm:px-2 py-0.5 sm:py-1 rounded text-[9px] sm:text-xs font-medium ${
                                        entry.isPaid ? "bg-blue-900/30 text-blue-400" : "bg-orange-900/30 text-orange-400"
                                      }`}
                                    >
                                      {entry.isPaid ? (
                                        <>
                                          <MdAttachMoney size={10} className="sm:w-3 sm:h-3 mr-0.5 sm:mr-1" /> <span className="hidden sm:inline">Paid</span>
                                        </>
                                      ) : (
                                        <span className="hidden sm:inline">Unpaid</span>
                                      )}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-2 sm:px-4 py-2 sm:py-3 text-content-muted text-xs sm:text-sm max-w-xs truncate hidden md:table-cell">
                                {entry.description || "-"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-8 sm:py-16 bg-surface-input/30 rounded-lg sm:rounded-xl border border-dashed border-line-strong">
            <p className="text-content-muted text-sm sm:text-lg">Unable to load salary data</p>
            <p className="text-content-subtle text-xs sm:text-sm mt-2 px-4">Please try again later or contact support</p>
          </div>
        )}
      </div>
    </div>
  );
};
