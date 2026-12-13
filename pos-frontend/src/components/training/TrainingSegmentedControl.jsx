import PropTypes from "prop-types";

const TrainingSegmentedControl = ({ segments, value, onChange }) => (
  <div className="flex gap-1 rounded-lg border border-[#343434] bg-[#141414] p-1" role="tablist">
    {segments.map((segment) => {
      const isActive = segment.id === value;
      return (
        <button
          key={segment.id}
          type="button"
          role="tab"
          aria-selected={isActive}
          onClick={() => onChange(segment.id)}
          className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors ${
            isActive
              ? "bg-[#262626] text-brand shadow-sm"
              : "text-[#ababab] hover:bg-[#262626]/60 hover:text-[#f5f5f5]"
          }`}
        >
          <span>{segment.label}</span>
          {segment.badge ? (
            <span className="text-xs text-[#ababab]">{segment.badge}</span>
          ) : null}
        </button>
      );
    })}
  </div>
);

TrainingSegmentedControl.propTypes = {
  segments: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      badge: PropTypes.string,
    })
  ).isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
};

export default TrainingSegmentedControl;
