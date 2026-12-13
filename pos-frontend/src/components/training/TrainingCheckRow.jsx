import PropTypes from "prop-types";
import { MdCheck, MdLock } from "react-icons/md";

const TrainingCheckRow = ({ item, disabled = false, locked = false, onToggle }) => {
  const isChecked = Boolean(item.checked);
  const canToggle = !disabled && !locked && Boolean(onToggle);

  const checkbox = locked ? (
    <span className="flex h-7 w-7 items-center justify-center text-[#6a6a6a]" aria-hidden="true">
      <MdLock size={18} />
    </span>
  ) : (
    <span
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
        isChecked ? "border-brand bg-brand text-[#f5f5f5]" : "border-[#4a4a4a] bg-[#1f1f1f]"
      } ${disabled ? "opacity-50" : ""}`}
      aria-hidden="true"
    >
      {isChecked ? <MdCheck size={20} /> : null}
    </span>
  );

  const content = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center">{checkbox}</span>
      <span className="min-w-0 flex-1 py-1 text-left">
        <span
          className={`block text-sm font-medium ${
            isChecked && !locked ? "text-[#ababab] line-through decoration-[#6a6a6a]" : "text-[#f5f5f5]"
          }`}
        >
          {item.title}
        </span>
        {item.detail ? (
          <span className="mt-0.5 block whitespace-pre-line text-xs text-[#ababab]">
            {item.detail}
          </span>
        ) : null}
        {isChecked && item.checkedBy?.name ? (
          <span className="mt-1 block text-xs text-[#6a6a6a]">
            Checked by {item.checkedBy.name}
          </span>
        ) : null}
      </span>
    </>
  );

  if (locked) {
    return (
      <li className="flex min-h-[56px] items-start gap-2 px-2 py-1.5 opacity-50">{content}</li>
    );
  }

  return (
    <li>
      <button
        type="button"
        role="checkbox"
        aria-checked={isChecked}
        aria-disabled={!canToggle}
        disabled={!canToggle}
        onClick={() => onToggle(item, !isChecked)}
        className={`flex min-h-[56px] w-full items-start gap-2 rounded-lg px-2 py-1.5 transition-colors ${
          canToggle ? "hover:bg-[#2e2e2e] active:bg-[#343434]" : "cursor-default"
        }`}
      >
        {content}
      </button>
    </li>
  );
};

TrainingCheckRow.propTypes = {
  item: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    detail: PropTypes.string,
    checked: PropTypes.bool,
    checkedBy: PropTypes.shape({ name: PropTypes.string }),
  }).isRequired,
  disabled: PropTypes.bool,
  locked: PropTypes.bool,
  onToggle: PropTypes.func,
};

export default TrainingCheckRow;
