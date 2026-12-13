import PropTypes from "prop-types";
import { toPercent } from "./trainingUtils";

const TrainingProgressBar = ({ label, value, total, suffix = "" }) => {
  const percent = toPercent(value, total);
  const isComplete = total > 0 && value >= total;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-[#ababab]">{label}</span>
        <span className={isComplete ? "font-semibold text-brand" : "text-[#f5f5f5]"}>
          {value}/{total}
          {suffix ? ` ${suffix}` : ""}
        </span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-[#343434]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={value}
        aria-label={label}
      >
        <div
          className="h-full rounded-full bg-brand transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
};

TrainingProgressBar.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.number.isRequired,
  total: PropTypes.number.isRequired,
  suffix: PropTypes.string,
};

export default TrainingProgressBar;
