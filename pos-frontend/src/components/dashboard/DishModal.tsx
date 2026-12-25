import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
import { useWatch } from "react-hook-form";
import { saveStoreSettings } from "@/components/shared/useStoreChoices";
import {
  useCreateDishMutation,
  useGetCategoriesQuery,
  useGetDishByIdQuery,
  useSaveDishStoresMutation,
  useUpdateDishMutation,
  useUpsertDishStoreMutation,
} from "@/redux/api/endpoints/catalogEndpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import {
  CheckboxField,
  FormSheet,
  NumberField,
  SelectField,
  TextareaField,
  TextField,
  useZodForm,
} from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import type { Category } from "@/types/category";
import type { Dish } from "@/types/dish";
import { DishSizeFields } from "./DishSizeFields";
import { DishStoreFields } from "./DishStoreFields";
import { dishSchema, toDishPayload, toFormValues, toStorePayload } from "./dishSchema";
import type { DishFormInput, DishFormValues } from "./dishSchema";
import { useDishStoreChoices } from "./useDishStoreChoices";

const FIELD_STYLES: FieldStyles = {
  look: "boxed",
  label: "font-medium",
  requiredMark: "text-inherit",
  box: "border-transparent focus-within:border-transparent",
};
const CHECKBOX_CLASSES =
  "mr-3 w-4 h-4 text-yellow-400 bg-surface-raised border-gray-600 focus:ring-yellow-400";

interface OptionalLabelProps {
  text: string;
}

const OptionalLabel = ({ text }: OptionalLabelProps): ReactElement => (
  <>
    {text} <span className="text-xs">(Optional)</span>
  </>
);

interface DishModalProps {
  /** The dish to edit, or null for a new one. */
  editingDish?: Dish | null;
  onClose: () => void;
}

const DishModal = ({ editingDish = null, onClose }: DishModalProps): ReactElement => {
  const notify = useNotify();
  const { isAdmin, canManageStore } = useAuthRole();
  const editedId = editingDish?._id;
  const categoriesQuery = useGetCategoriesQuery(undefined);
  const areCategoriesLoading = Boolean(categoriesQuery.isLoading);
  // The dish of a list can hold the prices of a store, which must not be saved as the default ones.
  const catalogQuery = useGetDishByIdQuery(editedId, { skip: !editedId });
  const catalogDish = catalogQuery.data as Dish | undefined;
  const { choices, isLoading: areStoresLoading, isFailed: areStoresFailed } = useDishStoreChoices(editedId);
  const [createDish] = useCreateDishMutation();
  const [updateDish] = useUpdateDishMutation();
  const [saveDishStores] = useSaveDishStoresMutation();
  const [upsertDishStore] = useUpsertDishStoreMutation();
  // Set once a new dish is saved, so that a retry after a failure in its stores does not add it again.
  const createdIdRef = useRef<string | undefined>(undefined);

  const form = useZodForm(dishSchema, {
    values: toFormValues(catalogDish ?? editingDish, choices),
    // The dish and its stores load while the form is open.
    resetOptions: { keepDirtyValues: true },
  });
  const { control, trigger } = form;
  const { isSubmitted } = form.formState;
  const hasSizeVariants = useWatch({ control, name: "hasSizeVariants" });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const saveStores = (dishId: string, values: DishFormValues): Promise<void> =>
    saveStoreSettings({
      choices,
      isAdmin,
      toPayload: (storeId) => toStorePayload(values, storeId),
      saveAll: (overlays) => saveDishStores({ dishId, overlays }).unwrap(),
      saveActive: (settings) => upsertDishStore({ dishId, ...settings }).unwrap(),
    });

  const handleSubmit = async (values: DishFormValues, sheet: SubmittedSheet): Promise<void> => {
    const payload = toDishPayload(values);
    try {
      let dishId = editedId ?? createdIdRef.current;
      if (dishId) {
        await updateDish({ dishId, ...payload }).unwrap();
      } else {
        const created = (await createDish(payload).unwrap()) as Pick<Dish, "_id">;
        dishId = created._id;
        createdIdRef.current = dishId;
      }
      await saveStores(dishId, values);
      sheet.close();
      notify.success(editingDish ? "Dish updated successfully!" : "Dish created successfully!");
    } catch (error) {
      const message = getErrorMessage(error, editingDish ? "Failed to update dish" : "Failed to create dish");
      sheet.showError(message);
      notify.error(message);
    }
  };

  const categoryOptions = (unwrapList(categoriesQuery.data) as Category[]).map(({ _id, name }) => ({
    value: _id,
    label: name,
  }));
  const isDishMissing = Boolean(editedId) && !catalogDish;
  const submitText = editingDish ? "Update Dish" : "Add Dish";
  const busyText = editingDish ? "Updating Dish..." : "Adding Dish...";

  return (
    <FormSheet
      form={form}
      recordKey={editedId ?? null}
      onSubmit={handleSubmit}
      isOpen
      onClose={onClose}
      title={editingDish ? "Edit Dish" : "Add Dish"}
      size="xl"
      fieldStyles={FIELD_STYLES}
      className="mt-2 space-y-4"
      isSubmitDisabled={areCategoriesLoading || areStoresLoading || isDishMissing}
      footer={({ submitProps, isBusy }) => (
        <button
          {...submitProps}
          className="w-full rounded-lg mt-6 mb-4 py-3 text-lg bg-yellow-400 text-gray-900 font-bold disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isBusy ? busyText : submitText}
        </button>
      )}
    >
      {isDishMissing && catalogQuery.isError ? (
        <p role="alert" className="text-red-400 text-sm">
          {getErrorMessage(catalogQuery.error, "Failed to load the dish")}
        </p>
      ) : null}

      <TextField<DishFormInput> name="name" label="Dish Name" placeholder="Enter dish name" required />
      <SelectField<DishFormInput>
        name="category"
        label="Category"
        options={categoryOptions}
        placeholder={areCategoriesLoading ? "Loading categories..." : "Select a category"}
        disabled={areCategoriesLoading}
        required
      />
      <CheckboxField<DishFormInput>
        name="hasSizeVariants"
        label="This dish has different sizes"
        labelClassName="font-medium"
        className={CHECKBOX_CLASSES}
        onChange={() => {
          // Other prices count now.
          if (isSubmitted) void trigger();
        }}
      />

      {hasSizeVariants ? (
        <DishSizeFields />
      ) : (
        <NumberField<DishFormInput>
          name="price"
          label="Price (₫)"
          placeholder="Enter selling price"
          min="0"
          step="0.01"
          required
        />
      )}

      <TextField<DishFormInput>
        name="image"
        type="url"
        label={<OptionalLabel text="Image URL" />}
        placeholder="Enter image URL"
      />
      <TextareaField<DishFormInput>
        name="note"
        label={<OptionalLabel text="Note" />}
        placeholder="Add any notes about the dish"
      />
      <CheckboxField<DishFormInput>
        name="isAvailable"
        label="Available at all stores"
        labelClassName="font-medium"
        className={CHECKBOX_CLASSES}
      />

      {canManageStore ? (
        <DishStoreFields
          title={isAdmin ? "Prices by store" : "Price at this store"}
          choices={choices}
          isLoading={areStoresLoading}
          isFailed={areStoresFailed}
        />
      ) : null}
    </FormSheet>
  );
};

export default DishModal;
