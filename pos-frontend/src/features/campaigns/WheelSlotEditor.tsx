import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
import { useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { MdAdd } from "react-icons/md";
import { FieldStylesContext, FormError } from "@/shared/ui/form";
import type { FieldStyles } from "@/shared/ui/form";
import type { FreeDish } from "@/types/campaign";
import { createEmptySlot, getTotalWeight } from "./campaignSchema";
import type { CampaignFormInput } from "./campaignSchema";
import WheelSlotFields from "./WheelSlotFields";

const MIN_SLOTS = 2;

const SLOT_FIELD_STYLES: FieldStyles = {
  label: "text-xs font-medium mb-1",
  requiredMark: "hidden",
  control: "px-3 rounded-md text-sm placeholder-content-subtle",
};

const TotalWeight = (): ReactElement => {
  const { control } = useFormContext<CampaignFormInput>();
  const slots = useWatch({ control, name: "wheelSlots" });
  return <>{getTotalWeight(slots)}</>;
};

interface WheelSlotEditorProps {
  /** The dishes that can be a free product. */
  dishes: FreeDish[];
}

const WheelSlotEditor = ({ dishes }: WheelSlotEditorProps): ReactElement => {
  const { control } = useFormContext<CampaignFormInput>();
  const { fields, append, remove } = useFieldArray({ control, name: "wheelSlots" });
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const removeButtonsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const removedIndexRef = useRef<number | null>(null);

  // The focused button disappears with its slot, so the focus moves to the slot that takes its place.
  useEffect(() => {
    if (removedIndexRef.current === null) return;
    const nextButton = removeButtonsRef.current[removedIndexRef.current];
    removedIndexRef.current = null;
    (nextButton && !nextButton.disabled ? nextButton : addButtonRef.current)?.focus();
  }, [fields]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-medium text-content">Wheel slots</h3>
          <p className="text-xs text-content-muted mt-1">
            At least 2 slots required. Total weight: <TotalWeight />
          </p>
        </div>
        <button
          ref={addButtonRef}
          type="button"
          onClick={() => append(createEmptySlot(fields.length), { shouldFocus: false })}
          className="inline-flex items-center px-3 py-1.5 text-sm bg-surface-input border border-line rounded-md text-content hover:bg-surface-hover transition-colors"
        >
          <MdAdd size={16} className="mr-1" />
          Add slot
        </button>
      </div>

      <FormError<CampaignFormInput> name="wheelSlots" />

      <FieldStylesContext.Provider value={SLOT_FIELD_STYLES}>
        <div className="space-y-3">
          {fields.map((field, index) => (
            <WheelSlotFields
              key={field.id}
              index={index}
              dishes={dishes}
              canRemove={fields.length > MIN_SLOTS}
              onRemove={() => {
                removedIndexRef.current = index;
                remove(index);
              }}
              removeButtonRef={(button) => {
                removeButtonsRef.current[index] = button;
              }}
            />
          ))}
        </div>
      </FieldStylesContext.Provider>
    </div>
  );
};

export default WheelSlotEditor;
