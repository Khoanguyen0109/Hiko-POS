import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { FormProvider, useWatch } from "react-hook-form";
import type { FieldErrors } from "react-hook-form";
import { MdInfoOutline } from "react-icons/md";
import { useSaveTrainingChecklistMutation } from "@/redux/api/endpoints";
import { useConfirm } from "@/shared/hooks/useConfirm";
import { useNotify } from "@/shared/hooks/useNotify";
import { Button } from "@/shared/ui/Button";
import { FieldStylesContext, useZodForm } from "@/shared/ui/form";
import type { FieldStyles } from "@/shared/ui/form";
import type { TrainingChecklist, TrainingChecklists, TrainingChecklistType } from "@/types/training";
import {
  CHECKLIST_TYPES,
  checklistSchema,
  countRemovedItems,
  hasEmptyTitle,
  isChecklistChanged,
  toFormItems,
  toFormValues,
  toPayloadItems,
} from "./checklistSchema";
import type { ChecklistFormInput, ChecklistFormValues, ChecklistItemInput } from "./checklistSchema";
import DayChecklistEditor from "./DayChecklistEditor";
import SelfChecklistEditor from "./SelfChecklistEditor";
import TrainingSegmentedControl from "./TrainingSegmentedControl";

const TYPE_LABELS: Record<TrainingChecklistType, string> = { self: "Self-learning", day: "Day plan" };

const isSame = (items: readonly ChecklistItemInput[], others: readonly ChecklistItemInput[]): boolean =>
  JSON.stringify(items) === JSON.stringify(others);

const FIELD_STYLES: FieldStyles = {
  control: "bg-surface-input px-3 text-sm placeholder-content-subtle",
  error: "text-xs",
};

interface ChecklistDraftEditorProps {
  checklists: TrainingChecklists;
}

/** Edits both checklists of the store, and saves those that changed. */
const ChecklistDraftEditor = ({ checklists }: ChecklistDraftEditorProps): ReactElement => {
  const notify = useNotify();
  const confirm = useConfirm();
  const [saveChecklist, { isLoading: isSaving }] = useSaveTrainingChecklistMutation();
  const [segment, setSegment] = useState<TrainingChecklistType>("self");
  /** What the backend has, to compare the form with. */
  const [savedItems, setSavedItems] = useState(() => toFormValues(checklists));
  const form = useZodForm(checklistSchema, { defaultValues: savedItems });
  const { control, getValues, setValue } = form;
  const items: ChecklistFormInput = {
    self: useWatch({ control, name: "self" }),
    day: useWatch({ control, name: "day" }),
  };

  // A list that nobody changed here follows the backend. `keepDirtyValues` would undo added and
  // removed items in the other one.
  const takenRef = useRef(checklists);
  useEffect(() => {
    if (takenRef.current === checklists) return;
    takenRef.current = checklists;
    const nextItems = toFormValues(checklists);
    for (const type of CHECKLIST_TYPES) {
      // New values mount the inputs again, which loses the focus and closes an empty detail.
      if (isSame(nextItems[type], savedItems[type])) continue;
      if (!isChecklistChanged(getValues(type), savedItems[type], type)) setValue(type, nextItems[type]);
    }
    setSavedItems(nextItems);
  }, [checklists, getValues, savedItems, setValue]);

  const changedTypes = CHECKLIST_TYPES.filter((type) => isChecklistChanged(items[type], savedItems[type], type));
  const hasInvalidTitle = changedTypes.some((type) => hasEmptyTitle(items[type]));
  const canSave = changedTypes.length > 0 && !hasInvalidTitle && !isSaving;

  const confirmRemoval = async (): Promise<boolean> => {
    const count = changedTypes.reduce((total, type) => total + countRemovedItems(items[type], savedItems[type]), 0);
    if (count === 0) return true;
    return confirm({
      title: "Remove items",
      message: `${count} ${count === 1 ? "item" : "items"} will be removed, along with every member's progress on ${count === 1 ? "it" : "them"}. Continue?`,
      confirmText: "Continue",
      tone: "danger",
    });
  };

  const save = async (values: ChecklistFormValues): Promise<void> => {
    if (!(await confirmRemoval())) return;

    for (const type of changedTypes) {
      try {
        const saved = (await saveChecklist({
          type,
          items: toPayloadItems(values[type], type),
        }).unwrap()) as TrainingChecklist;
        // The answer has the ids of new items.
        const nextItems = toFormItems(saved);
        if (!isSame(nextItems, getValues(type))) setValue(type, nextItems);
        setSavedItems((current) => ({ ...current, [type]: nextItems }));
      } catch (error) {
        notify.error(error, `Could not save ${TYPE_LABELS[type].toLowerCase()}`);
        return;
      }
    }
    notify.success("Checklists saved");
  };

  const showErrors = (errors: FieldErrors<ChecklistFormInput>): void => {
    if (!errors[segment]) setSegment(errors.self ? "self" : "day");
  };

  const segments = CHECKLIST_TYPES.map((type) => ({
    id: type,
    label: TYPE_LABELS[type],
    badge: changedTypes.includes(type) ? "• edited" : String(items[type].length),
  }));

  // Not a form element: the Enter key in a title must not save the list for the whole store.
  return (
    <FormProvider {...form}>
      <FieldStylesContext.Provider value={FIELD_STYLES}>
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
                onClick={() => form.reset(savedItems)}
                disabled={changedTypes.length === 0 || isSaving}
                className="min-h-[44px]"
              >
                Discard
              </Button>
              <Button
                onClick={() => void form.handleSubmit(save, showErrors)()}
                disabled={!canSave}
                loading={isSaving}
                className="min-h-[44px]"
              >
                Save
              </Button>
            </div>
          </div>

          {segment === "self" ? <SelfChecklistEditor /> : <DayChecklistEditor />}
        </div>
      </FieldStylesContext.Provider>
    </FormProvider>
  );
};

export default ChecklistDraftEditor;
