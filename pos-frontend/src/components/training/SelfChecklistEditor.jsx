import PropTypes from "prop-types";
import { MdAdd } from "react-icons/md";
import ChecklistItemEditor from "./ChecklistItemEditor";

const SelfChecklistEditor = ({ items, onChange, onMove, onDelete, onAdd, onAddSubItem, onMoveSubItem }) => (
  <div className="space-y-3 rounded-xl border border-line bg-surface-input p-3">
    {items.length === 0 ? (
      <p className="px-1 py-4 text-center text-sm text-content-muted">No self-learning items yet.</p>
    ) : (
      <ul className="space-y-2">
        {items.map((item, index) => (
          <ChecklistItemEditor
            key={item.key}
            item={item}
            position={index + 1}
            isFirst={index === 0}
            isLast={index === items.length - 1}
            onChange={onChange}
            onMove={onMove}
            onDelete={onDelete}
            onAddSubItem={onAddSubItem}
            onMoveSubItem={onMoveSubItem}
          />
        ))}
      </ul>
    )}
    <button
      type="button"
      onClick={() => onAdd(null)}
      className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#4a4a4a] text-sm font-medium text-content-muted transition-colors hover:border-brand hover:text-brand"
    >
      <MdAdd size={18} />
      Add item
    </button>
  </div>
);

SelfChecklistEditor.propTypes = {
  items: PropTypes.arrayOf(PropTypes.shape({ key: PropTypes.string.isRequired })).isRequired,
  onChange: PropTypes.func.isRequired,
  onMove: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  onAdd: PropTypes.func.isRequired,
  onAddSubItem: PropTypes.func.isRequired,
  onMoveSubItem: PropTypes.func.isRequired,
};

export default SelfChecklistEditor;
