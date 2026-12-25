import { useState } from "react";
import PropTypes from "prop-types";
import { MdInfoOutline } from "react-icons/md";
import { useSaveTrainingChecklistMutation } from "../../redux/api/endpoints";
import { Button } from "@/shared/ui/Button";
import TrainingSegmentedControl from "./TrainingSegmentedControl";
import SelfChecklistEditor from "./SelfChecklistEditor";
import DayChecklistEditor from "./DayChecklistEditor";
import {
  CHECKLIST_TYPES,
  addDraftSubItem,
  countRemovedItems,
  deleteDraftNode,
  hasEmptyTitle,
  insertDraftItemInDay,
  isDraftChanged,
  moveDraftItem,
  moveDraftSubItem,
  toDraftItems,
  toPayloadItems,
  updateDraftNode,
} from "./checklistDraft";
import { useConfirm } from "@/shared/hooks/useConfirm";
import { useNotify } from "@/shared/hooks/useNotify";

const TYPE_LABELS = {
  [CHECKLIST_TYPES.SELF]: "Self-learning",
  [CHECKLIST_TYPES.DAY]: "Day plan",
};

const buildDrafts = (checklists) => ({
  [CHECKLIST_TYPES.SELF]: toDraftItems(checklists?.self),
  [CHECKLIST_TYPES.DAY]: toDraftItems(checklists?.day),
});

const ChecklistDraftEditor = ({ checklists }) => {
  const notify = useNotify();
  const confirm = useConfirm();
  const [segment, setSegment] = useState(CHECKLIST_TYPES.SELF);
  const [drafts, setDrafts] = useState(() => buildDrafts(checklists));
  const [saveChecklist, { isLoading: saving }] = useSaveTrainingChecklistMutation();

  const types = [CHECKLIST_TYPES.SELF, CHECKLIST_TYPES.DAY];
  const changedTypes = types.filter((type) =>
    isDraftChanged(drafts[type], checklists?.[type], type)
  );
  const hasInvalidTitle = changedTypes.some((type) => hasEmptyTitle(drafts[type]));
  const canSave = changedTypes.length > 0 && !hasInvalidTitle && !saving;

  const updateDraft = (updater) => {
    setDrafts((current) => ({ ...current, [segment]: updater(current[segment]) }));
  };

  const handleChange = (key, patch) => updateDraft((items) => updateDraftNode(items, key, patch));
  const handleMove = (key, direction) => updateDraft((items) => moveDraftItem(items, key, direction));
  const handleDelete = (key) => updateDraft((items) => deleteDraftNode(items, key));
  const handleAdd = (dayNumber) => updateDraft((items) => insertDraftItemInDay(items, dayNumber));
  const handleAddSubItem = (parentKey) => updateDraft((items) => addDraftSubItem(items, parentKey));
  const handleMoveSubItem = (parentKey, key, direction) =>
    updateDraft((items) => moveDraftSubItem(items, parentKey, key, direction));

  const handleDiscard = () => setDrafts(buildDrafts(checklists));

  const handleSave = async () => {
    const removedCount = changedTypes.reduce(
      (total, type) => total + countRemovedItems(drafts[type], checklists?.[type]),
      0
    );
    if (removedCount > 0) {
      const confirmed = await confirm({
        title: "Remove items",
        message: `${removedCount} ${removedCount === 1 ? "item" : "items"} will be removed, along with every member's progress on ${removedCount === 1 ? "it" : "them"}. Continue?`,
        confirmText: "Continue",
        tone: "danger",
      });
      if (!confirmed) return;
    }

    for (const type of changedTypes) {
      try {
        const saved = await saveChecklist({
          type,
          items: toPayloadItems(drafts[type], type),
        }).unwrap();
        setDrafts((current) => ({ ...current, [type]: toDraftItems(saved) }));
      } catch (err) {
        notify.error(err, `Could not save ${TYPE_LABELS[type].toLowerCase()}`);
        return;
      }
    }
    notify.success("Checklists saved");
  };

  const segments = types.map((type) => ({
    id: type,
    label: TYPE_LABELS[type],
    badge: changedTypes.includes(type) ? "• edited" : `${drafts[type].length}`,
  }));

  const editorProps = {
    items: drafts[segment],
    onChange: handleChange,
    onMove: handleMove,
    onDelete: handleDelete,
    onAdd: handleAdd,
    onAddSubItem: handleAddSubItem,
    onMoveSubItem: handleMoveSubItem,
  };

  return (
    <div className="space-y-4">
      <TrainingSegmentedControl segments={segments} value={segment} onChange={setSegment} />

      <div className="space-y-3 rounded-xl border border-line bg-surface-input p-4">
        <p className="flex items-start gap-2 text-xs text-content-muted">
          <MdInfoOutline size={16} className="mt-0.5 shrink-0 text-brand" />
          Changes apply to every member of this store.
        </p>
        {hasInvalidTitle ? (
          <p className="text-xs text-red-400">Fill in every item and sub-item title before saving.</p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="secondary"
            onClick={handleDiscard}
            disabled={changedTypes.length === 0 || saving}
            className="min-h-[44px]"
          >
            Discard
          </Button>
          <Button onClick={handleSave} disabled={!canSave} loading={saving} className="min-h-[44px]">
            Save
          </Button>
        </div>
      </div>

      {segment === CHECKLIST_TYPES.SELF ? (
        <SelfChecklistEditor {...editorProps} />
      ) : (
        <DayChecklistEditor {...editorProps} />
      )}
    </div>
  );
};

ChecklistDraftEditor.propTypes = {
  checklists: PropTypes.shape({
    self: PropTypes.object,
    day: PropTypes.object,
  }).isRequired,
};

export default ChecklistDraftEditor;
