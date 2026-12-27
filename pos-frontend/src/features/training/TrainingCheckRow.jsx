import PropTypes from "prop-types";
import { MdCheck, MdLock } from "react-icons/md";

const TrainingCheckRow = ({ item, disabled = false, locked = false, onToggle, nested = false }) => {
  const isChecked = Boolean(item.checked);
  const canToggle = !disabled && !locked && Boolean(onToggle);
  const subItems = item.subItems || [];

  const checkbox = locked ? (
    <span className="flex h-7 w-7 items-center justify-center text-content-subtle" aria-hidden="true">
      <MdLock size={18} />
    </span>
  ) : (
    <span
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
        isChecked ? "border-brand bg-brand text-content" : "border-[#4a4a4a] bg-surface-raised"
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
            isChecked && !locked ? "text-content-muted line-through decoration-content-subtle" : "text-content"
          }`}
        >
          {item.title}
        </span>
        {item.detail ? (
          <span className="mt-0.5 block whitespace-pre-line text-xs text-content-muted">
            {item.detail}
          </span>
        ) : null}
        {isChecked && item.checkedBy?.name ? (
          <span className="mt-1 block text-xs text-content-subtle">
            Checked by {item.checkedBy.name}
          </span>
        ) : null}
      </span>
    </>
  );

  const rowClass = nested ? "min-h-[48px]" : "min-h-[56px]";

  const row = locked ? (
    <div className={`flex ${rowClass} items-start gap-2 px-2 py-1.5 opacity-50`}>{content}</div>
  ) : (
    <button
      type="button"
      role="checkbox"
      aria-checked={isChecked}
      aria-disabled={!canToggle}
      disabled={!canToggle}
      onClick={() => onToggle(item, !isChecked)}
      className={`flex ${rowClass} w-full items-start gap-2 rounded-lg px-2 py-1.5 transition-colors ${
        canToggle ? "hover:bg-[#2e2e2e] active:bg-line" : "cursor-default"
      }`}
    >
      {content}
    </button>
  );

  return (
    <li>
      {row}
      {subItems.length > 0 ? (
        <ul className="ml-8 border-l border-line pl-2">
          {subItems.map((subItem) => (
            <TrainingCheckRow
              key={subItem._id}
              item={subItem}
              disabled={disabled}
              locked={locked}
              onToggle={onToggle}
              nested
            />
          ))}
        </ul>
      ) : null}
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
    subItems: PropTypes.arrayOf(PropTypes.object),
  }).isRequired,
  disabled: PropTypes.bool,
  locked: PropTypes.bool,
  onToggle: PropTypes.func,
  nested: PropTypes.bool,
};

export default TrainingCheckRow;
