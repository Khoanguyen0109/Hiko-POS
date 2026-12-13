import PropTypes from "prop-types";

const STATUS_STYLES = {
  locked: { label: "Locked", className: "bg-[#343434] text-[#ababab]" },
  today: { label: "Today", className: "bg-brand text-[#f5f5f5]" },
  open: { label: "Open", className: "bg-blue-500/15 text-blue-400" },
  done: { label: "Done", className: "bg-green-500/15 text-green-400" },
};

const DayStatusChip = ({ status }) => {
  const style = STATUS_STYLES[status] || STATUS_STYLES.locked;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.className}`}
    >
      {style.label}
    </span>
  );
};

DayStatusChip.propTypes = {
  status: PropTypes.oneOf(["locked", "open", "today", "done"]).isRequired,
};

export default DayStatusChip;
