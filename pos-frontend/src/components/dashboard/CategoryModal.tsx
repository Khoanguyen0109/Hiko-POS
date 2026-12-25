import { useId } from "react";
import type { ReactElement } from "react";
import { useController, useFormContext, useWatch } from "react-hook-form";
import { MdCategory, MdColorLens } from "react-icons/md";
import { useCreateCategoryMutation, useUpdateCategoryMutation } from "@/redux/api/endpoints/catalogEndpoints";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { FormSheet, TextareaField, TextField, useZodForm } from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import type { Category } from "@/types/category";
import {
  categorySchema,
  COLOR_OPTIONS,
  DESCRIPTION_MAX_LENGTH,
  NAME_MAX_LENGTH,
  toFormValues,
  toPayload,
} from "./categorySchema";
import type { CategoryFormInput, CategoryFormValues } from "./categorySchema";

const FIELD_STYLES: FieldStyles = { look: "boxed", label: "font-medium", requiredMark: "text-inherit" };

const TextFields = (): ReactElement => {
  const { control } = useFormContext<CategoryFormInput>();
  const [name, description] = useWatch({ control, name: ["name", "description"] });
  return (
    <>
      <TextField<CategoryFormInput>
        name="name"
        label="Category Name"
        required
        maxLength={NAME_MAX_LENGTH}
        placeholder="Enter category name"
        hint={`${name.length}/${NAME_MAX_LENGTH} characters`}
      />
      <TextareaField<CategoryFormInput>
        name="description"
        label={
          <>
            Description <span className="text-xs">(Optional)</span>
          </>
        }
        maxLength={DESCRIPTION_MAX_LENGTH}
        placeholder="Enter category description"
        hint={`${description.length}/${DESCRIPTION_MAX_LENGTH} characters`}
      />
    </>
  );
};

const ColorField = (): ReactElement => {
  const { control } = useFormContext<CategoryFormInput>();
  const { field } = useController({ control, name: "color" });
  const colorName = COLOR_OPTIONS.find((color) => color.value === field.value)?.name ?? "Custom";

  return (
    <div>
      <p className="block text-content-muted mb-3 text-sm font-medium">
        <MdColorLens className="inline mr-2" size={16} />
        Category Color
      </p>

      <div className="mb-4 p-3 bg-surface-raised rounded-lg border border-line">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-line" style={{ backgroundColor: field.value }} />
          <div>
            <p className="text-content font-medium">{colorName}</p>
            <p className="text-content-muted text-xs">{field.value}</p>
          </div>
        </div>
      </div>

      <div role="group" aria-label="Category Color" className="grid grid-cols-5 gap-3">
        {COLOR_OPTIONS.map((color) => {
          const isSelected = field.value === color.value;
          return (
            <button
              key={color.value}
              type="button"
              aria-pressed={isSelected}
              onClick={() => field.onChange(color.value)}
              className={`relative w-12 h-12 rounded-lg border-2 transition-all duration-200 hover:scale-110 ${
                isSelected ? "border-brand shadow-lg scale-110" : "border-line hover:border-brand"
              }`}
              style={{ backgroundColor: color.value }}
              title={color.name}
            >
              {isSelected ? (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-3 h-3 bg-white rounded-full" />
                </div>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const ActiveSwitch = (): ReactElement => {
  const { register } = useFormContext<CategoryFormInput>();
  const id = useId();
  return (
    <div className="flex items-center justify-between p-3 bg-surface-raised rounded-lg border border-line">
      <div>
        <label id={`${id}-label`} htmlFor={id} className="text-content font-medium">
          Active Category
        </label>
        <p className="text-content-muted text-xs">Active categories will be available for dish assignment</p>
      </div>
      <label className="relative inline-flex items-center cursor-pointer">
        <input
          {...register("isActive")}
          id={id}
          type="checkbox"
          aria-labelledby={`${id}-label`}
          className="sr-only peer"
        />
        <div className="w-11 h-6 bg-line peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-brand" />
      </label>
    </div>
  );
};

const CategoryPreview = (): ReactElement => {
  const { control } = useFormContext<CategoryFormInput>();
  const [name, description, color] = useWatch({ control, name: ["name", "description", "color"] });
  return (
    <div className="p-4 bg-surface-raised rounded-lg border border-line">
      <h3 className="text-content-muted text-sm font-medium mb-3">Preview:</h3>
      <div className="p-4 rounded-lg text-white font-semibold text-center" style={{ backgroundColor: color }}>
        {name || "Category Name"}
      </div>
      {description ? <p className="text-content-muted text-sm mt-2 text-center">{description}</p> : null}
    </div>
  );
};

interface CategoryModalProps {
  /** Called with false to close the form, which is only mounted while it is open. */
  setIsCategoryModalOpen: (isOpen: boolean) => void;
  /** The category to edit; without one, the form creates a category. */
  editingCategory?: Category | null;
}

const CategoryModal = ({ setIsCategoryModalOpen, editingCategory = null }: CategoryModalProps): ReactElement => {
  const notify = useNotify();
  const [createCategory] = useCreateCategoryMutation();
  const [updateCategory] = useUpdateCategoryMutation();
  const form = useZodForm(categorySchema, {
    values: toFormValues(editingCategory),
    resetOptions: { keepDirtyValues: true },
  });

  const handleSubmit = async (values: CategoryFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      if (editingCategory) {
        await updateCategory({ categoryId: editingCategory._id, ...toPayload(values, "edit") }).unwrap();
        notify.success("Category updated successfully!");
      } else {
        await createCategory(toPayload(values, "create")).unwrap();
        notify.success("Category created successfully!");
      }
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(
        error,
        editingCategory ? "Failed to update category" : "Failed to create category"
      );
      sheet.showError(message);
      notify.error(message);
    }
  };

  const submitText = editingCategory ? "Update Category" : "Create Category";
  const busyText = editingCategory ? "Updating Category..." : "Creating Category...";
  const title = (
    <div className="flex items-center gap-3">
      <div className="rounded-lg bg-brand p-2">
        <MdCategory size={24} className="text-content" />
      </div>
      <h2 className="text-xl font-semibold text-content">{editingCategory ? "Edit Category" : "Add Category"}</h2>
    </div>
  );

  return (
    <FormSheet
      form={form}
      recordKey={editingCategory?._id ?? null}
      onSubmit={handleSubmit}
      isOpen
      onClose={() => setIsCategoryModalOpen(false)}
      title={title}
      size="md"
      className="space-y-5"
      fieldStyles={FIELD_STYLES}
      footer={({ submitProps, isBusy }) => (
        <button
          {...submitProps}
          className="w-full rounded-lg mt-6 mb-4 py-3 text-lg bg-yellow-400 text-gray-900 font-bold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-yellow-500 transition-colors"
        >
          {isBusy ? busyText : submitText}
        </button>
      )}
    >
      <TextFields />
      <ColorField />
      <ActiveSwitch />
      <CategoryPreview />
    </FormSheet>
  );
};

export default CategoryModal;
