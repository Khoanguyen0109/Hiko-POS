import PropTypes from "prop-types";
import DayStatusChip from "./DayStatusChip";
import TrainingCheckRow from "./TrainingCheckRow";
import { formatTrainingDate } from "./trainingUtils";

const DayPlanGroup = ({ day, canToggle, onToggle }) => {
  const isLocked = day.status === "locked";
  const isToday = day.status === "today";
  const formattedDate = formatTrainingDate(day.date);

  return (
    <section
      className={`rounded-xl border bg-[#262626] ${isToday ? "border-brand/60" : "border-[#343434]"}`}
    >
      <header className="flex items-start justify-between gap-3 border-b border-[#343434] px-4 py-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[#f5f5f5]">Day {day.dayNumber}</h3>
          {formattedDate ? (
            <p className="text-xs text-[#ababab]">
              {isLocked ? `Opens ${formattedDate}` : formattedDate}
            </p>
          ) : null}
        </div>
        <DayStatusChip status={day.status} />
      </header>

      {!isLocked && !canToggle ? (
        <p className="px-4 pt-3 text-xs text-[#6a6a6a]">A buddy or manager marks these.</p>
      ) : null}

      <ul className="divide-y divide-[#343434] p-2">
        {day.items.map((item) => (
          <TrainingCheckRow
            key={item._id}
            item={item}
            locked={isLocked}
            disabled={!canToggle}
            onToggle={onToggle}
          />
        ))}
      </ul>
    </section>
  );
};

DayPlanGroup.propTypes = {
  day: PropTypes.shape({
    dayNumber: PropTypes.number.isRequired,
    date: PropTypes.string,
    status: PropTypes.oneOf(["locked", "open", "today", "done"]).isRequired,
    items: PropTypes.arrayOf(PropTypes.object).isRequired,
  }).isRequired,
  canToggle: PropTypes.bool.isRequired,
  onToggle: PropTypes.func.isRequired,
};

export default DayPlanGroup;
