import PropTypes from "prop-types";
import { SCHEDULE_VIEW_MODE, SCHEDULE_VIEW_MODE_LABEL } from "@/constants/schedule";
import { toOptions } from "@/shared/lib/options";

const VIEW_OPTIONS = toOptions(SCHEDULE_VIEW_MODE_LABEL);

const ScheduleViewSwitcher = ({ value, onChange }) => (
  <div
    className="flex w-full max-w-full gap-1 overflow-x-auto rounded-lg bg-surface p-1 sm:w-fit"
    role="tablist"
    aria-label="Schedule view mode"
  >
    {VIEW_OPTIONS.map((option) => {
      const isActive = value === option.value;
      return (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={isActive}
          onClick={() => onChange(option.value)}
          className={`whitespace-nowrap rounded-md px-4 py-2 text-sm font-medium transition-all ${
            isActive
              ? "bg-brand text-content"
              : "text-content-muted hover:bg-surface-input hover:text-content"
          }`}
        >
          {option.label}
        </button>
      );
    })}
  </div>
);

ScheduleViewSwitcher.propTypes = {
  value: PropTypes.oneOf(Object.values(SCHEDULE_VIEW_MODE)).isRequired,
  onChange: PropTypes.func.isRequired,
};

export default ScheduleViewSwitcher;
