import { BRAND_PRIMARY } from "../../constants/colors.js";
import { useMemo } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { MdStore, MdAccessTime, MdCalendarToday, MdAccountBalanceWallet } from "react-icons/md";
import PropTypes from "prop-types";
import { useGetMySchedulesAllStoresQuery } from "../../redux/api/endpoints";
import { unwrapList } from "../../redux/api/queryResult";
import { ROUTES } from "../../constants";
import LoadingState from "../shared/LoadingState";
import { formatCalendarDay, getVietnamToday, getWeekDays, toCalendarDay } from "@/shared/lib/date";

const MyScheduleView = ({ year, week }) => {
  const navigate = useNavigate();
  const { data: schedulesResult, isLoading } = useGetMySchedulesAllStoresQuery({ year, week });
  const myAllStoresSchedules = unwrapList(schedulesResult);
  const activeStoreId = useSelector((state) => state.store.activeStore?._id || "");

  const weekDates = getWeekDays(year, week);

  const daySchedules = useMemo(() => {
    const map = {};
    for (const date of weekDates) {
      map[date] = [];
    }

    for (const sched of myAllStoresSchedules || []) {
      const dateStr = toCalendarDay(sched.date);
      if (!map[dateStr]) continue;

      const shift = sched.shiftTemplate;
      if (!shift) continue;

      const storeId = sched.store?._id || sched.store;

      map[dateStr].push({
        scheduleId: sched._id,
        storeId: storeId ? String(storeId) : "",
        storeName: sched.store?.name || "Unknown",
        storeCode: sched.store?.code || "",
        shiftName: shift.name || shift.shortName,
        startTime: shift.startTime,
        endTime: shift.endTime,
        durationHours: shift.durationHours || 0,
        color: shift.color || BRAND_PRIMARY,
      });
    }

    return map;
  }, [myAllStoresSchedules, weekDates]);

  const totalShifts = Object.values(daySchedules).reduce((sum, arr) => sum + arr.length, 0);
  const totalHours = Object.values(daySchedules)
    .flat()
    .reduce((sum, s) => sum + s.durationHours, 0);

  const handleCheckout = (shift) => {
    navigate(ROUTES.SHIFT_CHECKOUT, {
      state: { scheduleId: shift.scheduleId },
    });
  };

  if (isLoading) {
    return <LoadingState centered className="py-20" />;
  }

  return (
    <div className="space-y-3 max-w-2xl mx-auto">
      {weekDates.map((date) => {
        const shifts = daySchedules[date] || [];
        const isToday = getVietnamToday() === date;

        return (
          <div key={date}>
            <div className={`flex items-center gap-2 mb-2 ${isToday ? "text-brand" : "text-content-muted"}`}>
              <MdCalendarToday size={14} />
              <span className="text-xs font-bold uppercase tracking-wider">
                {formatCalendarDay(date, "weekdayLong")} {formatCalendarDay(date, "monthDay")}
                {isToday && (
                  <span className="ml-2 text-[10px] bg-brand-20 px-1.5 py-0.5 rounded">
                    Today
                  </span>
                )}
              </span>
            </div>

            {shifts.length > 0 ? (
              <div className="space-y-2">
                {shifts.map((shift) => (
                  <div
                    key={shift.scheduleId}
                    className="bg-surface-raised rounded-lg p-4 border border-line flex items-center gap-4"
                  >
                    <div
                      className="w-1 h-12 rounded-full flex-shrink-0"
                      style={{ backgroundColor: shift.color }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-content font-medium text-sm">{shift.shiftName}</p>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs text-content-muted flex items-center gap-1">
                          <MdAccessTime size={12} />
                          {shift.startTime} - {shift.endTime}
                        </span>
                        <span className="text-xs text-[#888]">{shift.durationHours}h</span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2 flex-shrink-0">
                      <div className="flex items-center gap-1.5 bg-surface-input rounded-lg px-3 py-1.5">
                        <MdStore size={14} className="text-purple-400" />
                        <span className="text-xs text-[#ccc] font-medium">{shift.storeName}</span>
                      </div>
                      {isToday && shift.storeId === String(activeStoreId) && (
                        <button
                          type="button"
                          onClick={() => handleCheckout(shift)}
                          className="flex items-center gap-1 text-xs px-3 py-1.5 bg-brand text-content font-medium rounded-lg hover:bg-brand-hover"
                        >
                          <MdAccountBalanceWallet size={14} />
                          Check out
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-surface rounded-lg p-4 border border-dashed border-surface-hover text-center">
                <span className="text-[#4a4a4a] text-sm">Day Off</span>
              </div>
            )}
          </div>
        );
      })}

      <div className="bg-surface-raised rounded-lg p-4 border border-line mt-4">
        <div className="flex items-center justify-between">
          <span className="text-content-muted text-sm">This week</span>
          <div className="flex items-center gap-4">
            <span className="text-content text-sm font-medium">
              {totalShifts} shift{totalShifts !== 1 ? "s" : ""}
            </span>
            <span className="text-accent text-sm font-bold">{totalHours.toFixed(1)} hours</span>
          </div>
        </div>
      </div>
    </div>
  );
};

MyScheduleView.propTypes = {
  year: PropTypes.number.isRequired,
  week: PropTypes.number.isRequired,
};

export default MyScheduleView;
