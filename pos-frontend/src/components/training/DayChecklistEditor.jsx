import PropTypes from "prop-types";
import { MdAdd } from "react-icons/md";
import ChecklistItemEditor from "./ChecklistItemEditor";
import { groupDraftItemsByDay } from "./checklistDraft";

const DayChecklistEditor = ({ items, onChange, onMove, onDelete, onAdd, onAddSubItem, onMoveSubItem }) => {
  const dayGroups = groupDraftItemsByDay(items);
  const nextDayNumber =
    dayGroups.length > 0 ? dayGroups[dayGroups.length - 1].dayNumber + 1 : 1;

  return (
    <div className="space-y-3">
      {dayGroups.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface-input px-4 py-6 text-center text-sm text-content-muted">
          No days yet. Add Day 1 to start the plan.
        </p>
      ) : null}

      {dayGroups.map((group) => (
        <section
          key={group.dayNumber}
          className="space-y-3 rounded-xl border border-line bg-surface-input p-3"
        >
          <h3 className="px-1 text-sm font-semibold text-content">
            Day {group.dayNumber}
            <span className="ml-2 text-xs font-normal text-content-subtle">
              {group.items.length} {group.items.length === 1 ? "item" : "items"}
            </span>
          </h3>
          <ul className="space-y-2">
            {group.items.map((item, index) => (
              <ChecklistItemEditor
                key={item.key}
                item={item}
                position={index + 1}
                isFirst={index === 0}
                isLast={index === group.items.length - 1}
                onChange={onChange}
                onMove={onMove}
                onDelete={onDelete}
                onAddSubItem={onAddSubItem}
                onMoveSubItem={onMoveSubItem}
              />
            ))}
          </ul>
          <button
            type="button"
            onClick={() => onAdd(group.dayNumber)}
            className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#4a4a4a] text-sm font-medium text-content-muted transition-colors hover:border-brand hover:text-brand"
          >
            <MdAdd size={18} />
            Add item to Day {group.dayNumber}
          </button>
        </section>
      ))}

      <button
        type="button"
        onClick={() => onAdd(nextDayNumber)}
        className="flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl border border-brand/40 bg-brand/10 text-sm font-semibold text-brand transition-colors hover:bg-brand/20"
      >
        <MdAdd size={18} />
        Add Day {nextDayNumber}
      </button>
    </div>
  );
};

DayChecklistEditor.propTypes = {
  items: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      dayNumber: PropTypes.number,
    })
  ).isRequired,
  onChange: PropTypes.func.isRequired,
  onMove: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  onAdd: PropTypes.func.isRequired,
  onAddSubItem: PropTypes.func.isRequired,
  onMoveSubItem: PropTypes.func.isRequired,
};

export default DayChecklistEditor;
