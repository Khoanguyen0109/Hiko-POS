import type { ReactElement } from "react";
import { useFormContext, useFormState } from "react-hook-form";
import { WEEKDAY_LABEL } from "@/constants/promotion";
import { toOptions } from "@/shared/lib/options";
import { CheckboxField, DateField, FieldStylesContext, NumberField } from "@/shared/ui/form";
import { CheckboxGroupField } from "./CheckboxGroupField";
import { PLAIN_FIELD_STYLES } from "./promotionFieldStyles";
import type { PromotionFormInput } from "./promotionSchema";
import { TimeSlotFields } from "./TimeSlotFields";

const DAY_OPTIONS = toOptions(WEEKDAY_LABEL).map(({ value, label }) => ({ value, label: label.slice(0, 3) }));

/** When and how often the promotion counts, and its status. */
export const PromotionConditionFields = (): ReactElement => {
  const { control, trigger } = useFormContext<PromotionFormInput>();
  const { isSubmitted } = useFormState({ control });

  // The rule about the order of the dates shows its error at the end date.
  const checkEndDate = (): void => {
    if (isSubmitted) void trigger("endDate");
  };

  return (
    <FieldStylesContext.Provider value={PLAIN_FIELD_STYLES}>
      <div className="border-t pt-6">
        <h3 className="text-lg font-medium text-content mb-4">Conditions</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <NumberField<PromotionFormInput>
            name="minOrderAmount"
            label="Minimum Order Amount (₫)"
            min="0"
            step="0.01"
            placeholder="0"
          />
          <NumberField<PromotionFormInput>
            name="maxOrderAmount"
            label="Maximum Order Amount (₫)"
            min="0"
            step="0.01"
            placeholder="No limit"
          />
          <NumberField<PromotionFormInput>
            name="usageLimit"
            label="Usage Limit"
            inputMode="numeric"
            min="1"
            placeholder="Unlimited"
          />
          <NumberField<PromotionFormInput>
            name="perCustomerLimit"
            label="Per Customer Limit"
            inputMode="numeric"
            min="1"
            placeholder="Unlimited"
          />
        </div>
      </div>

      <CheckboxGroupField
        name="daysOfWeek"
        label="Active Days (leave empty for all days)"
        options={DAY_OPTIONS}
        layout="days"
      />

      <TimeSlotFields />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <DateField<PromotionFormInput> name="startDate" label="Start Date" required onChange={checkEndDate} />
        <DateField<PromotionFormInput> name="endDate" label="End Date" required />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <CheckboxField<PromotionFormInput>
          name="isActive"
          label="Active"
          className="mr-0 border-line bg-surface-input text-brand"
          labelClassName="w-full gap-2 p-3 font-medium text-content bg-surface-input border border-line rounded-md hover:bg-surface-hover cursor-pointer"
        />
        {/* A priority can be negative, and the keypads of phones have no minus sign. */}
        <NumberField<PromotionFormInput>
          name="priority"
          label="Priority (higher = applied first)"
          inputMode="text"
          placeholder="0"
        />
      </div>
    </FieldStylesContext.Provider>
  );
};
