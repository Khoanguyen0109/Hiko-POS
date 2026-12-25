import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
import { FormProvider, useWatch } from "react-hook-form";
import { MdAdd, MdCheck, MdClose } from "react-icons/md";
import { useCreateToppingCategoryMutation, useUpdateToppingCategoryMutation } from "@/redux/api/endpoints/catalogEndpoints";
import { useNotify } from "@/shared/hooks/useNotify";
import { TextField, useZodForm } from "@/shared/ui/form";
import type { FieldStyles } from "@/shared/ui/form";
import type { ToppingCategory } from "@/types/topping";
import { NAME_MAX_LENGTH, toppingCategorySchema, toPayload } from "./toppingCategorySchema";
import type { ToppingCategoryFormInput, ToppingCategoryFormValues } from "./toppingCategorySchema";

const ADD_STYLES: FieldStyles = { field: "min-w-0 flex-1", control: "bg-surface-input px-3" };
const RENAME_STYLES: FieldStyles = { field: "min-w-0 flex-1", control: "bg-surface-raised px-2 py-1" };

export const AddToppingCategoryForm = (): ReactElement => {
  const notify = useNotify();
  const [createCategory, { isLoading }] = useCreateToppingCategoryMutation();
  const form = useZodForm(toppingCategorySchema, { defaultValues: { name: "" } });
  const name = useWatch({ control: form.control, name: "name" });

  const handleCreate = async (values: ToppingCategoryFormValues): Promise<void> => {
    try {
      await createCategory(toPayload(values)).unwrap();
      form.reset();
      notify.success("Topping category created");
    } catch (error) {
      notify.error(error, "Failed to create category");
    }
  };

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(handleCreate)} noValidate className="mb-4 flex gap-2">
        <TextField<ToppingCategoryFormInput>
          name="name"
          aria-label="New category name"
          maxLength={NAME_MAX_LENGTH}
          placeholder="New category name"
          styles={ADD_STYLES}
        />
        <button
          type="submit"
          disabled={isLoading || name.trim() === ""}
          className="flex items-center gap-1 px-3 py-2 bg-brand text-content rounded-lg font-semibold hover:bg-brand-hover transition-colors disabled:opacity-50"
        >
          <MdAdd size={18} />
          Add
        </button>
      </form>
    </FormProvider>
  );
};

interface RenameToppingCategoryFormProps {
  category: ToppingCategory;
  /** Called on cancel, and after saving if the form is still there. */
  onClose: () => void;
}

/** Takes the place of the category's name and buttons in its row. */
export const RenameToppingCategoryForm = ({ category, onClose }: RenameToppingCategoryFormProps): ReactElement => {
  const notify = useNotify();
  const [updateCategory, { isLoading }] = useUpdateToppingCategoryMutation();
  // A refetch of the list brings in a new name, but does not replace what is being typed.
  const form = useZodForm(toppingCategorySchema, {
    values: { name: category.name },
    resetOptions: { keepDirtyValues: true },
  });
  const isMountedRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleRename = async (values: ToppingCategoryFormValues): Promise<void> => {
    try {
      await updateCategory({ categoryId: category._id, ...toPayload(values) }).unwrap();
      // After a cancel, the row may have been opened again, or another one.
      if (isMountedRef.current) onClose();
      notify.success("Topping category updated");
    } catch (error) {
      notify.error(error, "Failed to update category");
    }
  };

  return (
    <FormProvider {...form}>
      <form
        onSubmit={form.handleSubmit(handleRename)}
        noValidate
        className="flex min-w-0 flex-1 items-center gap-2"
      >
        <TextField<ToppingCategoryFormInput>
          name="name"
          aria-label={`New name for ${category.name}`}
          maxLength={NAME_MAX_LENGTH}
          autoFocus
          styles={RENAME_STYLES}
        />
        <button
          type="submit"
          disabled={isLoading}
          className="text-green-400 hover:text-green-300 disabled:opacity-50"
          title="Save"
        >
          <MdCheck size={18} />
        </button>
        <button type="button" onClick={onClose} className="text-content-muted hover:text-content" title="Cancel">
          <MdClose size={18} />
        </button>
      </form>
    </FormProvider>
  );
};
