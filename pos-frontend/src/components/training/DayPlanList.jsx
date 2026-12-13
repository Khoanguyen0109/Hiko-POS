import PropTypes from "prop-types";
import { MdChecklist, MdEventBusy } from "react-icons/md";
import EmptyState from "../shared/EmptyState";
import TrainingProgressBar from "./TrainingProgressBar";
import DayPlanGroup from "./DayPlanGroup";
import { formatTrainingDate } from "./trainingUtils";

const DayPlanList = ({ day, startDate, canToggle, onToggle }) => {
  const days = day?.days || [];

  if (!startDate) {
    return (
      <EmptyState
        icon={MdEventBusy}
        title="Not started"
        message="Training start date not set yet. A manager will set it."
      />
    );
  }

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
      <div className="space-y-3 rounded-xl border border-[#343434] bg-[#262626] p-4">
        <p className="text-xs text-[#ababab]">
          Started {formatTrainingDate(startDate, { year: "numeric" })}
          {day.currentDay ? ` · Day ${day.currentDay} today` : ""}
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
