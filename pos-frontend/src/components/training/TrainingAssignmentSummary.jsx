import PropTypes from "prop-types";
import PersonChips from "./PersonChips";
import { formatTrainingDate } from "./trainingUtils";

const TrainingAssignmentSummary = ({ startDate, buddies }) => (
  <dl className="space-y-3 rounded-xl border border-[#343434] bg-[#262626] p-4">
    <div className="flex items-center justify-between gap-3">
      <dt className="text-sm text-[#ababab]">Start date</dt>
      <dd className="text-sm text-[#f5f5f5]">
        {startDate ? formatTrainingDate(startDate, { year: "numeric" }) : "Not set"}
      </dd>
    </div>
    <div className="space-y-2">
      <dt className="text-sm text-[#ababab]">Buddies</dt>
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
