import PropTypes from "prop-types";
import PersonChips from "./PersonChips";
import { formatCalendarDay } from "@/shared/lib/date";

const TrainingAssignmentSummary = ({ startDate, buddies }) => (
  <dl className="space-y-3 rounded-xl border border-line bg-surface-input p-4">
    <div className="flex items-center justify-between gap-3">
      <dt className="text-sm text-content-muted">Start date</dt>
      <dd className="text-sm text-content">
        {startDate ? formatCalendarDay(startDate, "weekdayMonthDayYear") : "Not set"}
      </dd>
    </div>
    <div className="space-y-2">
      <dt className="text-sm text-content-muted">Buddies</dt>
      <dd>
        <PersonChips people={buddies} />
      </dd>
    </div>
  </dl>
);

TrainingAssignmentSummary.propTypes = {
  startDate: PropTypes.string,
  buddies: PropTypes.arrayOf(PropTypes.object),
};

export default TrainingAssignmentSummary;
