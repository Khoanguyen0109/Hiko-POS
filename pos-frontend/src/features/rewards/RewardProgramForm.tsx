import type { ReactElement } from "react";
import { useController, useFormContext, useWatch } from "react-hook-form";
import { REWARD_PROGRAM_TYPE, REWARD_PROGRAM_TYPE_LABEL } from "@/constants/campaign";
import { useAddRewardProgramMutation, useUpdateRewardProgramMutation } from "@/redux/api/endpoints";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { toOptions } from "@/shared/lib/options";
import { FormSheet, NumberField, SelectField, TextareaField, TextField, useZodForm } from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import type { Category } from "@/types/category";
import type { RewardProgram } from "@/types/reward";
import { rewardProgramSchema, toFormValues, toPayload } from "./rewardProgramSchema";
import type { RewardProgramFormInput, RewardProgramFormValues } from "./rewardProgramSchema";

const FIELD_STYLES: FieldStyles = {
  label: "text-xs mb-1.5",
  requiredMark: "hidden",
  control: "bg-surface-raised px-3 text-sm",
};

const TYPE_OPTIONS = toOptions(REWARD_PROGRAM_TYPE_LABEL);

interface CategoriesFieldProps {
  categories: Category[];
}

const CategoriesField = ({ categories }: CategoriesFieldProps): ReactElement => {
  const { control } = useFormContext<RewardProgramFormInput>();
  const { field } = useController({ control, name: "eligibleCategories" });

  const toggle = (id: string): void => {
    const isSelected = field.value.includes(id);
    field.onChange(isSelected ? field.value.filter((selected) => selected !== id) : [...field.value, id]);
  };

  return (
    <div>
      <p className="block text-content-muted text-xs mb-1.5">Eligible Categories</p>
      <p className="text-content-subtle text-[11px] mb-2">
        Leave empty to count all dishes. Select categories to only count dishes from those categories.
      </p>
      <div
        role="group"
        aria-label="Eligible Categories"
        className="flex flex-wrap gap-2 p-2 bg-surface-raised border border-line rounded-lg min-h-[40px]"
      >
        {categories.map(({ _id, name, color }) => {
          const isSelected = field.value.includes(_id);
          return (
            <button
              key={_id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => toggle(_id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                isSelected ? "bg-brand text-content" : "bg-surface-input text-content-muted hover:bg-line"
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                style={{ backgroundColor: color || "#6a6a6a" }}
              />
              {name}
            </button>
          );
        })}
        {categories.length === 0 ? (
          <span className="text-content-subtle text-xs">No categories available</span>
        ) : null}
      </div>
    </div>
  );
};

const CycleLengthField = (): ReactElement => {
  const { control } = useFormContext<RewardProgramFormInput>();
  const dishThreshold = useWatch({ control, name: "dishThreshold" });
  return (
    <NumberField<RewardProgramFormInput>
      name="cycleLength"
      label="Cycle Length"
      inputMode="numeric"
      min={dishThreshold || "1"}
      placeholder="Same as threshold"
      styles={{ control: "placeholder-[#4a4a4a]" }}
    />
  );
};

/** The value of the reward, which depends on the type. */
const RewardValueField = (): ReactElement => {
  const { control } = useFormContext<RewardProgramFormInput>();
  const type = useWatch({ control, name: "type" });
  return type === REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT ? (
    <NumberField<RewardProgramFormInput>
      key="discountPercent"
      name="discountPercent"
      label="Discount %"
      required
      inputMode="numeric"
      min="1"
      max="100"
    />
  ) : (
    <NumberField<RewardProgramFormInput>
      key="maxFreeDishValue"
      name="maxFreeDishValue"
      label="Max Value (opt.)"
      inputMode="numeric"
      min="0"
    />
  );
};

interface RewardProgramFormProps {
  /** The program to edit; null for a new one. */
  program: RewardProgram | null;
  categories: Category[];
  onClose: () => void;
}

const RewardProgramForm = ({ program, categories, onClose }: RewardProgramFormProps): ReactElement => {
  const notify = useNotify();
  const [addRewardProgram] = useAddRewardProgramMutation();
  const [updateRewardProgram] = useUpdateRewardProgramMutation();
  const form = useZodForm(rewardProgramSchema, {
    values: toFormValues(program),
    resetOptions: { keepDirtyValues: true },
  });
  const { isSubmitted } = form.formState;

  // The rule about the threshold and the cycle shows its error at the cycle.
  const checkCycleLength = (): void => {
    if (isSubmitted) void form.trigger("cycleLength");
  };

  const handleSubmit = async (values: RewardProgramFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      if (program) {
        await updateRewardProgram({ id: program._id, ...toPayload(values, "edit") }).unwrap();
        notify.success("Program updated!");
      } else {
        await addRewardProgram(toPayload(values, "create")).unwrap();
        notify.success("Program created!");
      }
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, "Operation failed");
      sheet.showError(message);
      notify.error(message);
    }
  };

  const submitText = program ? "Update" : "Create";

  return (
    <FormSheet
      form={form}
      recordKey={program?._id ?? null}
      onSubmit={handleSubmit}
      isOpen
      onClose={onClose}
      title={program ? "Edit Program" : "New Reward Program"}
      size="lg"
      className="space-y-4"
      fieldStyles={FIELD_STYLES}
      footer={({ submitProps, isBusy }) => (
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium text-content-muted hover:bg-line transition-colors"
          >
            Cancel
          </button>
          <button
            {...submitProps}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-brand text-content hover:bg-brand-hover transition-colors disabled:opacity-50"
          >
            {isBusy ? "Saving…" : submitText}
          </button>
        </div>
      )}
    >
      <TextField<RewardProgramFormInput> name="name" label="Name" required />
      <TextareaField<RewardProgramFormInput> name="description" label="Description" rows={2} />
      <SelectField<RewardProgramFormInput> name="type" label="Type" options={TYPE_OPTIONS} />
      <CategoriesField categories={categories} />

      <div className="grid grid-cols-2 gap-3">
        <NumberField<RewardProgramFormInput>
          name="dishThreshold"
          label="Dish Threshold"
          required
          inputMode="numeric"
          min="1"
          onChange={checkCycleLength}
        />
        <CycleLengthField />
      </div>
      <p className="text-content-subtle text-[11px] -mt-2">
        Cycle length controls how often this reward repeats. Set the same value on linked programs to prevent
        double-triggering. Leave empty if this program is standalone.
      </p>

      <div className="grid grid-cols-2 gap-3">
        <RewardValueField />
      </div>
      <NumberField<RewardProgramFormInput> name="priority" label="Priority" inputMode="numeric" min="0" />
    </FormSheet>
  );
};

export default RewardProgramForm;
