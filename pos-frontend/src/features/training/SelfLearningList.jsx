import PropTypes from "prop-types";
import { MdSchool } from "react-icons/md";
import EmptyState from "@/components/shared/EmptyState";
import TrainingProgressBar from "./TrainingProgressBar";
import TrainingCheckRow from "./TrainingCheckRow";

const SelfLearningList = ({ self, canToggle, onToggle }) => {
  const items = self?.items || [];

  if (items.length === 0) {
    return (
      <EmptyState
        icon={MdSchool}
        title="No self-learning items yet"
        message="An admin has not added any self-learning items for this store."
      />
    );
  }

  return (
    <div className="rounded-xl border border-line bg-surface-input">
      <div className="border-b border-line p-4">
        <TrainingProgressBar label="Self-learning" value={self.checked} total={self.total} />
        {!canToggle ? (
          <p className="mt-2 text-xs text-content-subtle">Only the member or a manager can tick these.</p>
        ) : null}
      </div>
      <ul className="divide-y divide-line p-2">
        {items.map((item) => (
          <TrainingCheckRow
            key={item._id}
            item={item}
            disabled={!canToggle}
            onToggle={onToggle}
          />
        ))}
      </ul>
    </div>
  );
};

SelfLearningList.propTypes = {
  self: PropTypes.shape({
    checked: PropTypes.number,
    total: PropTypes.number,
    items: PropTypes.arrayOf(PropTypes.object),
  }),
  canToggle: PropTypes.bool.isRequired,
  onToggle: PropTypes.func.isRequired,
};

export default SelfLearningList;
