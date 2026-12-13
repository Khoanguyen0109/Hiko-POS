import { useState } from "react";
import PropTypes from "prop-types";
import TrainingSegmentedControl from "./TrainingSegmentedControl";
import SelfLearningList from "./SelfLearningList";
import DayPlanList from "./DayPlanList";

const SEGMENTS = {
  SELF: "self",
  DAY: "day",
};

const MemberTrainingView = ({ detail, onToggleSelf, onToggleDay, defaultSegment = SEGMENTS.SELF }) => {
  const [segment, setSegment] = useState(defaultSegment);
  const permissions = detail.permissions || {};

  const segments = [
    {
      id: SEGMENTS.SELF,
      label: "Self-learning",
      badge: `${detail.self?.checked ?? 0}/${detail.self?.total ?? 0}`,
    },
    {
      id: SEGMENTS.DAY,
      label: "Day plan",
      badge: detail.startDate
        ? `${detail.day?.completedDays ?? 0}/${detail.day?.totalDays ?? 0}`
        : undefined,
    },
  ];

  return (
    <div className="space-y-4">
      <TrainingSegmentedControl segments={segments} value={segment} onChange={setSegment} />

      {segment === SEGMENTS.SELF ? (
        <SelfLearningList
          self={detail.self}
          canToggle={Boolean(permissions.canToggleSelf)}
          onToggle={onToggleSelf}
        />
      ) : (
        <DayPlanList
          day={detail.day}
          startDate={detail.startDate}
          canToggle={Boolean(permissions.canToggleDay)}
          onToggle={onToggleDay}
        />
      )}
    </div>
  );
};

MemberTrainingView.propTypes = {
  detail: PropTypes.shape({
    startDate: PropTypes.string,
    permissions: PropTypes.shape({
      canEditAssignment: PropTypes.bool,
      canToggleDay: PropTypes.bool,
      canToggleSelf: PropTypes.bool,
    }),
    self: PropTypes.object,
    day: PropTypes.object,
  }).isRequired,
  onToggleSelf: PropTypes.func.isRequired,
  onToggleDay: PropTypes.func.isRequired,
  defaultSegment: PropTypes.oneOf([SEGMENTS.SELF, SEGMENTS.DAY]),
};

export default MemberTrainingView;
