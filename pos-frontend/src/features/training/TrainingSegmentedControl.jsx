import PropTypes from "prop-types";

const TrainingSegmentedControl = ({ segments, value, onChange }) => (
  <div className="flex gap-1 rounded-lg border border-line bg-[#141414] p-1" role="tablist">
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
              ? "bg-surface-input text-brand shadow-sm"
              : "text-content-muted hover:bg-surface-input/60 hover:text-content"
          }`}
        >
          <span>{segment.label}</span>
          {segment.badge ? (
            <span className="text-xs text-content-muted">{segment.badge}</span>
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
