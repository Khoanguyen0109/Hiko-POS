import PropTypes from "prop-types";
import DayStatusChip from "./DayStatusChip";
import TrainingCheckRow from "./TrainingCheckRow";
import { formatCalendarDay } from "@/shared/lib/date";

const DayPlanGroup = ({ day, canToggle, onToggle }) => {
  const isToday = day.status === "today";
  const formattedDate = formatCalendarDay(day.date, "weekdayMonthDay");

  return (
    <section
      className={`rounded-xl border bg-surface-input ${isToday ? "border-brand/60" : "border-line"}`}
    >
      <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-content">Day {day.dayNumber}</h3>
          {formattedDate ? <p className="text-xs text-content-muted">{formattedDate}</p> : null}
        </div>
        <DayStatusChip status={day.status} />
      </header>

      {!canToggle ? (
        <p className="px-4 pt-3 text-xs text-content-subtle">A buddy or manager marks these.</p>
      ) : null}

      <ul className="divide-y divide-line p-2">
        {day.items.map((item) => (
          <TrainingCheckRow
            key={item._id}
            item={item}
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
