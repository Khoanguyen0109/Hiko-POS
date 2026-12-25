import { useId } from "react";
import type { ReactElement } from "react";
import { useController, useFormContext, useWatch } from "react-hook-form";
import { MdColorLens } from "react-icons/md";
import { useAddSpendingCategoryMutation, useUpdateSpendingCategoryMutation } from "@/redux/api/endpoints";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { CheckboxField, FormSheet, TextareaField, TextField, useZodForm } from "@/shared/ui/form";
import type { SubmittedSheet } from "@/shared/ui/form";
import type { SpendingCategory } from "@/types/spending";
import { categorySchema, toFormValues, toPayload } from "./categorySchema";
import type { CategoryFormInput, CategoryFormValues } from "./categorySchema";

const TITLES = { create: "Add New Category", edit: "Edit Category", view: "View Category" };

const COLORS = [
  "#3B82F6", // Blue
  "#10B981", // Green
  "#F59E0B", // Yellow
  "#EF4444", // Red
  "#8B5CF6", // Purple
  "#F97316", // Orange
  "#06B6D4", // Cyan
  "#84CC16", // Lime
  "#EC4899", // Pink
  "#6366F1", // Indigo
  "#14B8A6", // Teal
  "#F43F5E", // Rose
  "#64748B", // Slate
  "#7C3AED", // Violet
  "#6B7280", // Gray
];

interface ColorFieldProps {
  readOnly: boolean;
}

const ColorField = ({ readOnly }: ColorFieldProps): ReactElement => {
  const { control } = useFormContext<CategoryFormInput>();
  const { field } = useController({ control, name: "color" });
  const customColorId = useId();

  return (
    <div>
      <p className="block text-content-muted text-sm mb-2">
        <MdColorLens className="inline mr-1" />
        Color
      </p>
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-line" style={{ backgroundColor: field.value }} />
          <span className="text-content font-medium">{field.value}</span>
        </div>

        {readOnly ? null : (
          <>
            <div role="group" aria-label="Color" className="grid grid-cols-5 gap-2">
              {COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-pressed={field.value === color}
                  onClick={() => field.onChange(color)}
                  className={`w-8 h-8 rounded-full border-2 transition-all ${
                    field.value === color ? "border-brand scale-110" : "border-line hover:border-content-muted"
                  }`}
                  style={{ backgroundColor: color }}
                  title={color}
                />
              ))}
            </div>
            <div>
              <label htmlFor={customColorId} className="block text-content-muted text-xs mb-1">
                Custom Color
              </label>
              <input
                {...field}
                id={customColorId}
                type="color"
                className="w-full h-10 bg-surface border border-line rounded-lg cursor-pointer"
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
};

const CategoryPreview = (): ReactElement => {
  const { control } = useFormContext<CategoryFormInput>();
  const [name, description, color, isActive] = useWatch({
    control,
    name: ["name", "description", "color", "isActive"],
  });
  return (
    <div className="bg-surface rounded-lg p-4 border border-line">
      <h3 className="text-content font-medium mb-2">Preview</h3>
      <div className="flex items-center gap-3">
        <div className="w-4 h-4 rounded-full" style={{ backgroundColor: color }} />
        <div>
          <p className="text-content font-medium">{name || "Category Name"}</p>
          {description ? <p className="text-content-muted text-sm">{description}</p> : null}
        </div>
        <span
          className={`ml-auto px-2 py-1 rounded text-xs font-medium ${
            isActive ? "bg-green-500 text-white" : "bg-gray-500 text-white"
          }`}
        >
          {isActive ? "Active" : "Inactive"}
        </span>
      </div>
    </div>
  );
};

interface CategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: "create" | "edit" | "view";
  /** The category to edit or view. */
  category?: SpendingCategory | null;
}

const CategoryModal = ({ isOpen, onClose, mode = "create", category = null }: CategoryModalProps): ReactElement => {
  const notify = useNotify();
  const [addCategory] = useAddSpendingCategoryMutation();
  const [updateCategory] = useUpdateSpendingCategoryMutation();
  const editedCategory = mode === "create" ? null : category;
  const form = useZodForm(categorySchema, {
    values: toFormValues(editedCategory),
    resetOptions: { keepDirtyValues: true },
  });

  const handleSubmit = async (values: CategoryFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      if (editedCategory) {
        await updateCategory({ categoryId: editedCategory._id, ...toPayload(values, "edit") }).unwrap();
        notify.success("Category updated!");
      } else {
        await addCategory(toPayload(values, "create")).unwrap();
        notify.success("Category created!");
      }
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, `Failed to ${mode} category`);
      sheet.showError(message);
      notify.error(message);
    }
  };

  return (
    <FormSheet
      form={form}
      recordKey={editedCategory?._id ?? null}
      onSubmit={handleSubmit}
      isOpen={isOpen}
      onClose={onClose}
      title={TITLES[mode]}
      size="md"
      submitText={mode === "create" ? "Create Category" : "Update Category"}
      readOnly={mode === "view"}
    >
      <TextField<CategoryFormInput> name="name" label="Category Name" required placeholder="Enter category name" />
      <TextareaField<CategoryFormInput>
        name="description"
        label="Description"
        placeholder="Enter category description"
        styles={{ control: "resize-y" }}
      />
      <ColorField readOnly={mode === "view"} />
      <CheckboxField<CategoryFormInput> name="isActive" label="Active Category" />
      <CategoryPreview />
    </FormSheet>
  );
};

export default CategoryModal;
