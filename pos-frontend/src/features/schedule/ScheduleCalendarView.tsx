import type { ReactElement } from "react";
import { formatCalendarDay, getMonthGridDays, getVietnamToday, toCalendarDay } from "@/shared/lib/date";
import type { CalendarDay } from "@/shared/lib/date";
import type { WeeklyScheduleEntry } from "@/types/schedule";

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const getScheduleStoreName = (schedule: WeeklyScheduleEntry): string | null => {
  const store = schedule?.store;
  if (store && typeof store === "object") return store.name || store.code || null;
  return null;
};

interface ScheduleCalendarViewProps {
  weekDates: CalendarDay[];
  schedules: WeeklyScheduleEntry[];
  selectedDay: CalendarDay | null;
  onSelectDay: (day: CalendarDay) => void;
}

/** A month grid, with the shifts of the day tapped below it. Used by the v2 UI's "Calendar" view. */
export const ScheduleCalendarView = ({ weekDates, schedules, selectedDay, onSelectDay }: ScheduleCalendarViewProps): ReactElement => {
  const calendarDays = getMonthGridDays(weekDates[0]);
  const monthLabel = formatCalendarDay(weekDates[0], "monthYear");
  const getSchedulesForDate = (date: CalendarDay): WeeklyScheduleEntry[] => schedules.filter((schedule) => toCalendarDay(schedule.date) === date);

  const selectedDaySchedules = selectedDay ? getSchedulesForDate(selectedDay) : [];

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-surface-raised p-4">
        <h3 className="mb-4 text-lg font-semibold text-content">{monthLabel}</h3>
        <div className="mb-2 grid grid-cols-7 gap-1">
          {WEEKDAY_LABELS.map((label) => (
            <div key={label} className="text-center text-[10px] font-medium uppercase text-content-subtle">
              {label}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map(({ day, inMonth }) => {
            const daySchedules = getSchedulesForDate(day);
            const isSelected = selectedDay === day;
            const isToday = getVietnamToday() === day;

            return (
              <button
                key={day}
                type="button"
                onClick={() => onSelectDay(day)}
                className={`min-h-[72px] rounded-lg border p-2 text-left transition-colors ${
                  isSelected ? "border-brand bg-brand-10" : "border-line bg-surface-input hover:border-[#4a4a4a]"
                } ${inMonth ? "" : "opacity-40"}`}
              >
                <span className={`text-sm font-semibold ${isToday ? "text-brand" : "text-content"}`}>{formatCalendarDay(day, "dayOfMonth")}</span>
                {daySchedules.length > 0 ? (
                  <span className="mt-2 block text-[10px] font-medium text-accent">
                    {daySchedules.length} shift{daySchedules.length === 1 ? "" : "s"}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {selectedDay ? (
        <div className="rounded-xl border border-line bg-surface-raised p-4">
          <h4 className="mb-3 text-base font-semibold text-content">{formatCalendarDay(selectedDay, "full")}</h4>
          {selectedDaySchedules.length === 0 ? (
            <p className="text-sm text-content-muted">No shifts scheduled for this day.</p>
          ) : (
            <div className="space-y-2">
              {selectedDaySchedules.map((schedule) => {
                const shift = schedule.shiftTemplate;
                const shiftName = typeof shift === "object" ? shift?.name || shift?.shortName || "Shift" : "Shift";
                const startTime = typeof shift === "object" ? shift?.startTime : null;
                const endTime = typeof shift === "object" ? shift?.endTime : null;
                const assignedCount = schedule.assignedMembers?.length || 0;
                const storeName = getScheduleStoreName(schedule);

                return (
                  <div key={schedule._id} className="rounded-lg border border-line bg-surface-input p-3">
                    {storeName ? <p className="text-[10px] font-medium uppercase tracking-wide text-content-subtle">{storeName}</p> : null}
                    <p className="text-sm font-medium text-content">{shiftName}</p>
                    {startTime && endTime ? (
                      <p className="mt-1 text-xs text-content-muted">
                        {startTime} - {endTime}
                      </p>
                    ) : null}
                    <p className="mt-1 text-xs text-accent">
                      {assignedCount} member{assignedCount === 1 ? "" : "s"} assigned
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <p className="text-sm text-content-muted">Tap a day to view shift details.</p>
      )}
    </div>
  );
};
