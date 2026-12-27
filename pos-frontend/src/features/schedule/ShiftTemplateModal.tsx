import type { ReactElement } from "react";
import { useController, useFormContext } from "react-hook-form";
import { MdAccessTime, MdColorLens, MdSave } from "react-icons/md";
import { BRAND_PRIMARY } from "@/constants/colors";
import { useCreateShiftTemplateMutation, useUpdateShiftTemplateMutation } from "@/redux/api/endpoints";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { FormSheet, TextareaField, TextField, TimeField, useZodForm } from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import type { ShiftTemplate } from "@/types/schedule";
import { shiftTemplateSchema, toFormValues, toPayload } from "./shiftTemplateSchema";
import type { ShiftTemplateFormInput, ShiftTemplateFormValues } from "./shiftTemplateSchema";

const COLORS = [
  { name: "Gold", value: BRAND_PRIMARY },
  { name: "Red", value: "#FF6B6B" },
  { name: "Blue", value: "#4ECDC4" },
  { name: "Green", value: "#95E1D3" },
  { name: "Purple", value: "#A78BFA" },
  { name: "Orange", value: "#FB923C" },
];

const FIELD_STYLES: FieldStyles = {
  label: "font-medium",
  requiredMark: "text-inherit",
  control: "bg-surface-input placeholder-content-muted transition-colors",
};

const ColorField = (): ReactElement => {
  const { control } = useFormContext<ShiftTemplateFormInput>();
  const { field } = useController({ control, name: "color" });
  return (
    <div>
      <p className="block text-content-muted text-sm font-medium mb-2">
        <MdColorLens className="inline mr-1" size={16} />
        Color
      </p>
      <div role="group" aria-label="Color" className="grid grid-cols-6 gap-2">
        {COLORS.map((color) => (
          <button
            key={color.value}
            type="button"
            aria-pressed={field.value === color.value}
            onClick={() => field.onChange(color.value)}
            className={`w-10 h-10 rounded-lg transition-all ${
              field.value === color.value ? "ring-2 ring-content ring-offset-2 ring-offset-surface-raised" : ""
            }`}
            style={{ backgroundColor: color.value }}
            title={color.name}
          />
        ))}
      </div>
    </div>
  );
};

interface ShiftTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  /** The template to edit. */
  template?: ShiftTemplate | null;
}

const ShiftTemplateModal = ({ isOpen, onClose, mode, template = null }: ShiftTemplateModalProps): ReactElement => {
  const notify = useNotify();
  const [createShiftTemplate] = useCreateShiftTemplateMutation();
  const [updateShiftTemplate] = useUpdateShiftTemplateMutation();
  const editedTemplate = mode === "edit" ? template : null;
  const form = useZodForm(shiftTemplateSchema, {
    values: toFormValues(editedTemplate),
    resetOptions: { keepDirtyValues: true },
  });
  const { isSubmitted } = form.formState;

  const handleSubmit = async (values: ShiftTemplateFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      if (editedTemplate) {
        await updateShiftTemplate({ id: editedTemplate._id, ...toPayload(values, "edit") }).unwrap();
        notify.success("Shift template updated successfully!");
      } else {
        await createShiftTemplate(toPayload(values, "create")).unwrap();
        notify.success("Shift template created successfully!");
      }
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, "Operation failed");
      sheet.showError(message);
      notify.error(message);
    }
  };

  // The rule about the order of the times shows its error at the end time.
  const checkEndTime = (): void => {
    if (isSubmitted) void form.trigger("endTime");
  };

  const submitText = mode === "edit" ? "Update" : "Create";
  const busyText = mode === "edit" ? "Updating..." : "Creating...";

  return (
    <FormSheet
      form={form}
      recordKey={editedTemplate?._id ?? null}
      onSubmit={handleSubmit}
      isOpen={isOpen}
      onClose={onClose}
      title={mode === "edit" ? "Edit Shift Template" : "Create Shift Template"}
      size="md"
      className="space-y-4"
      fieldStyles={FIELD_STYLES}
      footer={({ submitProps, isBusy }) => (
        <div className="flex items-center gap-3 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="flex-1 px-4 py-2 bg-surface-input text-content rounded-lg font-medium hover:bg-line transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            {...submitProps}
            className="flex-1 px-4 py-2 bg-brand text-content rounded-lg font-medium hover:bg-brand-hover transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <MdSave size={16} />
            {isBusy ? busyText : submitText}
          </button>
        </div>
      )}
    >
      <TextField<ShiftTemplateFormInput>
        name="name"
        label="Shift Name"
        required
        placeholder="e.g., Morning Shift"
      />
      <TextField<ShiftTemplateFormInput>
        name="shortName"
        label="Short Name"
        required
        placeholder="e.g., MORNING"
        styles={{ control: "uppercase" }}
      />
      <div className="grid grid-cols-2 gap-4">
        <TimeField<ShiftTemplateFormInput>
          name="startTime"
          label={
            <>
              <MdAccessTime className="inline mr-1" size={16} />
              Start Time
            </>
          }
          required
          onChange={checkEndTime}
        />
        <TimeField<ShiftTemplateFormInput>
          name="endTime"
          label={
            <>
              <MdAccessTime className="inline mr-1" size={16} />
              End Time
            </>
          }
          required
        />
      </div>
      <ColorField />
      <TextareaField<ShiftTemplateFormInput>
        name="description"
        label="Description (Optional)"
        placeholder="e.g., Early morning operations"
      />
    </FormSheet>
  );
};

export default ShiftTemplateModal;
