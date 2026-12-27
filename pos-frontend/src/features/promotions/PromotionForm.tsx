import { useMemo, useState } from "react";
import type { ReactElement } from "react";
import { useFormContext, useFormState } from "react-hook-form";
import { useAddPromotionMutation, useUpdatePromotionMutation } from "@/redux/api/endpoints";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { FormSheet, TextareaField, TextField, useServerValues, useZodForm } from "@/shared/ui/form";
import type { SubmittedSheet } from "@/shared/ui/form";
import type { Promotion } from "@/types/promotion";
import { PromotionConditionFields } from "./PromotionConditionFields";
import { PromotionScopeFields, PromotionTypeFields } from "./PromotionDiscountFields";
import { MAIN_FIELD_STYLES } from "./promotionFieldStyles";
import { promotionSchemas, toFormValues, toPayload } from "./promotionSchema";
import type { PromotionFormInput, PromotionFormValues } from "./promotionSchema";

/** Points to errors further down, which can be out of view in this long form. */
const ErrorSummary = (): ReactElement | null => {
  const { control } = useFormContext<PromotionFormInput>();
  const { errors } = useFormState({ control });
  if (Object.keys(errors).every((name) => name === "root")) return null;
  return (
    <div role="alert" className="rounded-md border border-red-500/40 bg-red-900/20 px-3 py-2 text-sm text-red-300">
      Please fix the highlighted fields before saving
    </div>
  );
};

const CodeField = (): ReactElement => {
  const { control, setValue } = useFormContext<PromotionFormInput>();
  const { isSubmitted } = useFormState({ control });
  return (
    <TextField<PromotionFormInput>
      name="code"
      label="Promotion Code"
      placeholder="e.g., WEEKEND20"
      hint="Leave empty to auto-generate"
      onChange={(event) => {
        setValue("code", event.target.value.toUpperCase(), { shouldValidate: isSubmitted });
      }}
    />
  );
};

interface PromotionFormProps {
  /** The promotion to edit; null for a new one. */
  promotion: Promotion | null;
  onClose: () => void;
}

const PromotionForm = ({ promotion, onClose }: PromotionFormProps): ReactElement => {
  const notify = useNotify();
  const [addPromotion] = useAddPromotionMutation();
  const [updatePromotion] = useUpdatePromotionMutation();
  const [source, setSource] = useState(promotion);
  const form = useZodForm(promotion ? promotionSchemas.edit : promotionSchemas.create, {
    values: toFormValues(source),
    resetOptions: { keepDirtyValues: true },
  });
  const { dirtyFields } = form.formState;
  // `keepDirtyValues` undoes added and removed slots, so a form with changed slots only takes over
  // the fields that nobody changed.
  if (source !== promotion && !dirtyFields.timeSlots) setSource(promotion);
  useServerValues(
    form,
    useMemo(() => (source === promotion ? null : toFormValues(promotion)), [source, promotion])
  );

  const handleSubmit = async (values: PromotionFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      if (promotion) {
        await updatePromotion({ promotionId: promotion._id, ...toPayload(values, "edit") }).unwrap();
        notify.success("Promotion updated successfully!");
      } else {
        await addPromotion(toPayload(values, "create")).unwrap();
        notify.success("Promotion created successfully!");
      }
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, "Failed to save promotion");
      sheet.showError(message);
      notify.error(message);
    }
  };

  const submitText = promotion ? "Update" : "Create";

  return (
    <FormSheet
      form={form}
      recordKey={promotion?._id ?? null}
      onSubmit={handleSubmit}
      isOpen
      onClose={onClose}
      title={promotion ? "Edit Promotion" : "Create New Promotion"}
      size="xl"
      fieldStyles={MAIN_FIELD_STYLES}
      footer={({ submitProps, isBusy }) => (
        <div className="flex justify-end space-x-3 pt-6 border-t border-line">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-content-muted bg-surface-input border border-line rounded-md hover:bg-surface-hover hover:text-content transition-colors"
          >
            Cancel
          </button>
          <button
            {...submitProps}
            className="px-6 py-2 bg-brand text-content rounded-md hover:bg-brand-hover disabled:bg-brand-50 disabled:cursor-not-allowed transition-colors font-medium"
          >
            {isBusy ? "Saving..." : submitText} Promotion
          </button>
        </div>
      )}
    >
      <ErrorSummary />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <TextField<PromotionFormInput>
          name="name"
          label="Promotion Name"
          required
          placeholder="e.g., Weekend Special"
        />
        <CodeField />
      </div>
      <TextareaField<PromotionFormInput>
        name="description"
        label="Description"
        placeholder="Describe this promotion..."
      />
      <PromotionTypeFields />
      <PromotionScopeFields />
      <PromotionConditionFields />
    </FormSheet>
  );
};

export default PromotionForm;
