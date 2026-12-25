import { useState } from "react";
import PropTypes from "prop-types";
import { MdAdd, MdArrowDownward, MdArrowUpward, MdDeleteOutline } from "react-icons/md";

const iconButtonClass =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-content-muted transition-colors hover:bg-line hover:text-content disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent";

const TitleRow = ({
  value,
  positionLabel,
  ariaLabel,
  placeholder,
  isFirst,
  isLast,
  onChange,
  onMove,
  onDelete,
}) => (
  <div className="flex items-center gap-1">
    <span className="w-6 shrink-0 text-center text-xs text-content-subtle">{positionLabel}</span>
    <input
      type="text"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-line bg-surface-input px-3 text-sm text-content placeholder-content-subtle focus:border-brand focus:outline-none"
    />
    <button
      type="button"
      onClick={() => onMove(-1)}
      disabled={isFirst}
      aria-label="Move up"
      className={iconButtonClass}
    >
      <MdArrowUpward size={18} />
    </button>
    <button
      type="button"
      onClick={() => onMove(1)}
      disabled={isLast}
      aria-label="Move down"
      className={iconButtonClass}
    >
      <MdArrowDownward size={18} />
    </button>
    <button
      type="button"
      onClick={onDelete}
      aria-label="Delete item"
      className={`${iconButtonClass} hover:text-red-400`}
    >
      <MdDeleteOutline size={18} />
    </button>
  </div>
);

TitleRow.propTypes = {
  value: PropTypes.string.isRequired,
  positionLabel: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  ariaLabel: PropTypes.string.isRequired,
  placeholder: PropTypes.string.isRequired,
  isFirst: PropTypes.bool.isRequired,
  isLast: PropTypes.bool.isRequired,
  onChange: PropTypes.func.isRequired,
  onMove: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
};

const ChecklistItemEditor = ({
  item,
  position,
  isFirst,
  isLast,
  onChange,
  onMove,
  onDelete,
  onAddSubItem,
  onMoveSubItem,
}) => {
  const [showDetail, setShowDetail] = useState(Boolean(item.detail));
  const subItems = item.subItems || [];

  return (
    <li className="space-y-2 rounded-lg border border-line bg-surface-raised p-2">
      <TitleRow
        value={item.title}
        positionLabel={position}
        ariaLabel={`Item ${position} title`}
        placeholder="Item title"
        isFirst={isFirst}
        isLast={isLast}
        onChange={(title) => onChange(item.key, { title })}
        onMove={(direction) => onMove(item.key, direction)}
        onDelete={() => onDelete(item.key)}
      />

      {showDetail ? (
        <textarea
          value={item.detail}
          onChange={(event) => onChange(item.key, { detail: event.target.value })}
          placeholder="Optional detail"
          aria-label={`Item ${position} detail`}
          rows={2}
          className="ml-7 block w-[calc(100%-1.75rem)] resize-y rounded-lg border border-line bg-surface-input px-3 py-2 text-sm text-content placeholder-content-subtle focus:border-brand focus:outline-none"
        />
      ) : null}

      {!item.detail ? (
        <button
          type="button"
          onClick={() => setShowDetail((current) => !current)}
          className="ml-7 min-h-[32px] text-xs font-medium text-content-muted hover:text-brand"
        >
          {showDetail ? "Hide detail" : "+ Add detail"}
        </button>
      ) : null}

      {subItems.length > 0 ? (
        <ul className="ml-4 space-y-2 border-l border-line pl-3">
          {subItems.map((subItem, index) => (
            <li key={subItem.key} className="space-y-1">
              <TitleRow
                value={subItem.title}
                positionLabel={`${position}.${index + 1}`}
                ariaLabel={`Item ${position} sub-item ${index + 1} title`}
                placeholder="Sub-item title"
                isFirst={index === 0}
                isLast={index === subItems.length - 1}
                onChange={(title) => onChange(subItem.key, { title })}
                onMove={(direction) => onMoveSubItem(item.key, subItem.key, direction)}
                onDelete={() => onDelete(subItem.key)}
              />
            </li>
          ))}
        </ul>
      ) : null}

      <button
        type="button"
        onClick={() => onAddSubItem(item.key)}
        className="ml-7 flex min-h-[36px] items-center gap-1 text-xs font-medium text-content-muted hover:text-brand"
      >
        <MdAdd size={16} />
        Add sub-item
      </button>
    </li>
  );
};

ChecklistItemEditor.propTypes = {
  item: PropTypes.shape({
    key: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    detail: PropTypes.string.isRequired,
    subItems: PropTypes.arrayOf(
      PropTypes.shape({
        key: PropTypes.string.isRequired,
        title: PropTypes.string.isRequired,
      })
    ),
  }).isRequired,
  position: PropTypes.number.isRequired,
  isFirst: PropTypes.bool.isRequired,
  isLast: PropTypes.bool.isRequired,
  onChange: PropTypes.func.isRequired,
  onMove: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  onAddSubItem: PropTypes.func.isRequired,
  onMoveSubItem: PropTypes.func.isRequired,
};

export default ChecklistItemEditor;
