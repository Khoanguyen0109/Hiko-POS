import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
import { useFieldArray, useFormContext, useFormState } from "react-hook-form";
import { TimeField } from "@/shared/ui/form";
import type { FieldStyles } from "@/shared/ui/form";
import type { PromotionFormInput } from "./promotionSchema";

const TIME_STYLES: FieldStyles = { control: "w-auto bg-surface" };

/** The times of day at which the promotion counts, in Vietnam time. */
export const TimeSlotFields = (): ReactElement => {
  const { control, trigger } = useFormContext<PromotionFormInput>();
  const { isSubmitted } = useFormState({ control });
  const { fields, append, remove } = useFieldArray({ control, name: "timeSlots" });
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const removeButtonsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const removedIndexRef = useRef<number | null>(null);

  // The focused button disappears with its slot, so the focus moves to the slot that takes its place.
  useEffect(() => {
    if (removedIndexRef.current === null) return;
    const nextButton = removeButtonsRef.current[removedIndexRef.current];
    removedIndexRef.current = null;
    (nextButton ?? addButtonRef.current)?.focus();
  }, [fields]);

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="block text-sm font-medium text-content">Time Slots (for Happy Hour)</p>
        <button
          ref={addButtonRef}
          type="button"
          onClick={() => append({ start: "", end: "" }, { shouldFocus: false })}
          className="text-brand text-sm hover:text-brand/80 font-medium"
        >
          + Add Time Slot
        </button>
      </div>

      {fields.map((field, index) => (
        <div
          key={field.id}
          className="flex items-center space-x-2 mb-2 p-3 bg-surface-input border border-line rounded-md"
        >
          <TimeField<PromotionFormInput>
            name={`timeSlots.${index}.start`}
            aria-label={`Start of time slot ${index + 1}`}
            styles={TIME_STYLES}
            onChange={() => {
              // The rule about both times shows its error at the end.
              if (isSubmitted) void trigger(`timeSlots.${index}.end`);
            }}
          />
          <span className="text-content-muted">to</span>
          <TimeField<PromotionFormInput>
            name={`timeSlots.${index}.end`}
            aria-label={`End of time slot ${index + 1}`}
            styles={TIME_STYLES}
          />
          <button
            ref={(button) => {
              removeButtonsRef.current[index] = button;
            }}
            type="button"
            onClick={() => {
              removedIndexRef.current = index;
              remove(index);
            }}
            className="text-red-400 hover:text-red-300 text-sm font-medium px-2 py-1 hover:bg-red-900/20 rounded"
          >
            Remove
          </button>
        </div>
      ))}
    </div>
  );
};
