import { useState } from "react";
import PropTypes from "prop-types";
import { MdArrowDownward, MdArrowUpward, MdDeleteOutline } from "react-icons/md";

const iconButtonClass =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#ababab] transition-colors hover:bg-[#343434] hover:text-[#f5f5f5] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent";

const ChecklistItemEditor = ({
  item,
  position,
  isFirst,
  isLast,
  onChange,
  onMove,
  onDelete,
}) => {
  const [showDetail, setShowDetail] = useState(Boolean(item.detail));

  return (
    <li className="space-y-2 rounded-lg border border-[#343434] bg-[#1f1f1f] p-2">
      <div className="flex items-center gap-1">
        <span className="w-6 shrink-0 text-center text-xs text-[#6a6a6a]">{position}</span>
        <input
          type="text"
          value={item.title}
          onChange={(event) => onChange(item.key, { title: event.target.value })}
          placeholder="Item title"
          aria-label={`Item ${position} title`}
          className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-[#343434] bg-[#262626] px-3 text-sm text-[#f5f5f5] placeholder-[#6a6a6a] focus:border-brand focus:outline-none"
        />
        <button
          type="button"
          onClick={() => onMove(item.key, -1)}
          disabled={isFirst}
          aria-label="Move up"
          className={iconButtonClass}
        >
          <MdArrowUpward size={18} />
        </button>
        <button
          type="button"
          onClick={() => onMove(item.key, 1)}
          disabled={isLast}
          aria-label="Move down"
          className={iconButtonClass}
        >
          <MdArrowDownward size={18} />
        </button>
        <button
          type="button"
          onClick={() => onDelete(item.key)}
          aria-label="Delete item"
          className={`${iconButtonClass} hover:text-red-400`}
        >
          <MdDeleteOutline size={18} />
        </button>
      </div>

      {showDetail ? (
        <textarea
          value={item.detail}
          onChange={(event) => onChange(item.key, { detail: event.target.value })}
          placeholder="Optional detail"
          aria-label={`Item ${position} detail`}
          rows={2}
          className="ml-7 block w-[calc(100%-1.75rem)] resize-y rounded-lg border border-[#343434] bg-[#262626] px-3 py-2 text-sm text-[#f5f5f5] placeholder-[#6a6a6a] focus:border-brand focus:outline-none"
        />
      ) : null}

      {!item.detail ? (
        <button
          type="button"
          onClick={() => setShowDetail((current) => !current)}
          className="ml-7 min-h-[32px] text-xs font-medium text-[#ababab] hover:text-brand"
        >
          {showDetail ? "Hide detail" : "+ Add detail"}
        </button>
      ) : null}
    </li>
  );
};

ChecklistItemEditor.propTypes = {
  item: PropTypes.shape({
    key: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    detail: PropTypes.string.isRequired,
  }).isRequired,
  position: PropTypes.number.isRequired,
  isFirst: PropTypes.bool.isRequired,
  isLast: PropTypes.bool.isRequired,
  onChange: PropTypes.func.isRequired,
  onMove: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
};

export default ChecklistItemEditor;
