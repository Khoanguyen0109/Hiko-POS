import PropTypes from "prop-types";
import { MdChecklist } from "react-icons/md";
import EmptyState from "@/components/shared/EmptyState";
import TrainingProgressBar from "./TrainingProgressBar";
import DayPlanGroup from "./DayPlanGroup";
import { formatCalendarDay } from "@/shared/lib/date";

const DayPlanList = ({ day, startDate, canToggle, onToggle }) => {
  const days = day?.days || [];

  if (days.length === 0) {
    return (
      <EmptyState
        icon={MdChecklist}
        title="No day plan yet"
        message="An admin has not added any day plan items for this store."
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="space-y-3 rounded-xl border border-line bg-surface-input p-4">
        <p className="text-xs text-content-muted">
          {startDate
            ? `Started ${formatCalendarDay(startDate, "weekdayMonthDayYear")}${
                day.currentDay ? ` · Day ${day.currentDay} today` : ""
              }`
            : "Check items as you complete them, including days you already trained."}
        </p>
        <TrainingProgressBar
          label="Days completed"
          value={day.completedDays}
          total={day.totalDays}
          suffix="days"
        />
        <TrainingProgressBar
          label="Items checked"
          value={day.checkedItems}
          total={day.totalItems}
        />
      </div>

      {days.map((dayGroup) => (
        <DayPlanGroup
          key={dayGroup.dayNumber}
          day={dayGroup}
          canToggle={canToggle}
          onToggle={onToggle}
        />
      ))}
    </div>
  );
};

DayPlanList.propTypes = {
  day: PropTypes.shape({
    completedDays: PropTypes.number,
    totalDays: PropTypes.number,
    currentDay: PropTypes.number,
    checkedItems: PropTypes.number,
    totalItems: PropTypes.number,
    days: PropTypes.arrayOf(PropTypes.object),
  }),
  startDate: PropTypes.string,
  canToggle: PropTypes.bool.isRequired,
  onToggle: PropTypes.func.isRequired,
};

export default DayPlanList;
