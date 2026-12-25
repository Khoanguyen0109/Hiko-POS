import { useRef } from "react";
import type { ReactElement } from "react";
import { saveStoreSettings } from "@/components/shared/useStoreChoices";
import {
  useCreateToppingMutation,
  useSaveToppingStoresMutation,
  useUpdateToppingMutation,
  useUpsertToppingStoreMutation,
} from "@/redux/api/endpoints/catalogEndpoints";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { FormSheet, NumberField, SelectField, TextareaField, TextField, useZodForm } from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import type { Topping } from "@/types/topping";
import { newToppingSchema, toFormValues, toppingSchema, toStorePayload, toToppingPayload } from "./toppingSchema";
import type { ToppingFormInput, ToppingFormValues } from "./toppingSchema";
import { ToppingStoreFields } from "./ToppingStoreFields";
import { useToppingStoreChoices } from "./useToppingStoreChoices";

const FIELD_STYLES: FieldStyles = {
  label: "text-content font-medium mb-1",
  requiredMark: "text-inherit",
  control: "bg-surface-input px-3",
};

interface ToppingModalProps {
  /** The topping to edit, or null for a new one. */
  topping: Topping | null;
  categoryNames: readonly string[];
  onClose: () => void;
}

const ToppingModal = ({ topping, categoryNames, onClose }: ToppingModalProps): ReactElement => {
  const notify = useNotify();
  const { isAdmin, canManageStore } = useAuthRole();
  const { choices, isLoading: areStoresLoading, isFailed: areStoresFailed } = useToppingStoreChoices(topping?._id);
  const [createTopping] = useCreateToppingMutation();
  const [updateTopping] = useUpdateToppingMutation();
  const [saveToppingStores] = useSaveToppingStoresMutation();
  const [upsertToppingStore] = useUpsertToppingStoreMutation();
  // Set once a new topping is saved, so that a retry after a failure in its stores does not add it again.
  const createdIdRef = useRef<string | undefined>(undefined);

  const form = useZodForm(topping ? toppingSchema : newToppingSchema, {
    values: toFormValues(topping, choices, categoryNames[0]),
    // The categories and stores load while the form is open.
    resetOptions: { keepDirtyValues: true },
  });

  const saveStores = (toppingId: string, values: ToppingFormValues): Promise<void> =>
    saveStoreSettings({
      choices,
      isAdmin,
      toPayload: (storeId) => toStorePayload(values, storeId),
      saveAll: (overlays) => saveToppingStores({ toppingId, overlays }).unwrap(),
      saveActive: (settings) => upsertToppingStore({ toppingId, ...settings }).unwrap(),
    });

  const handleSubmit = async (values: ToppingFormValues, sheet: SubmittedSheet): Promise<void> => {
    const payload = toToppingPayload(values);
    try {
      let toppingId = topping?._id ?? createdIdRef.current;
      if (toppingId) {
        await updateTopping({ toppingId, ...payload }).unwrap();
      } else {
        const created = (await createTopping(payload).unwrap()) as Pick<Topping, "_id">;
        toppingId = created._id;
        createdIdRef.current = toppingId;
      }
      await saveStores(toppingId, values);
      notify.success(topping ? "Topping updated successfully!" : "Topping created successfully!");
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, "Operation failed");
      sheet.showError(message);
      notify.error(message);
    }
  };

  // The category of the topping can be gone from the list.
  const isListed = !topping?.category || categoryNames.includes(topping.category);
  const categories = isListed ? categoryNames : [topping.category, ...categoryNames];
  const submitText = topping ? "Update" : "Create";

  return (
    <FormSheet
      form={form}
      recordKey={topping?._id ?? null}
      onSubmit={handleSubmit}
      isOpen
      onClose={onClose}
      title={null}
      size="md"
      fieldStyles={FIELD_STYLES}
      bodyClassName="p-6"
      className="bg-surface p-6 rounded-lg w-full max-w-md space-y-4"
      isSubmitDisabled={areStoresLoading}
      footer={({ submitProps, isBusy }) => (
        <div className="flex gap-3 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-surface-input border border-line rounded-lg text-content-muted hover:bg-line transition-colors"
          >
            Cancel
          </button>
          <button
            {...submitProps}
            className="flex-1 px-4 py-2 bg-brand text-content rounded-lg font-semibold hover:bg-brand-hover transition-colors disabled:opacity-50"
          >
            {isBusy ? "Saving..." : submitText}
          </button>
        </div>
      )}
    >
      <h2 className="text-xl font-bold text-content">{topping ? "Edit Topping" : "Add New Topping"}</h2>
      <TextField<ToppingFormInput> name="name" label="Name" required />
      <TextareaField<ToppingFormInput> name="description" label="Description" rows={2} />
      <NumberField<ToppingFormInput> name="price" label="Price" min="0" step="0.01" required />
      <SelectField<ToppingFormInput>
        name="category"
        label="Category"
        options={categories.map((name) => ({ value: name, label: name }))}
        required
      />
      {canManageStore ? (
        <ToppingStoreFields
          title={isAdmin ? "Price by store" : "Price at this store"}
          choices={choices}
          isLoading={areStoresLoading}
          isFailed={areStoresFailed}
        />
      ) : null}
    </FormSheet>
  );
};

export default ToppingModal;
