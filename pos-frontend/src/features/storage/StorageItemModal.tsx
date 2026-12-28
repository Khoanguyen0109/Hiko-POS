import { useMemo } from "react";
import type { ReactElement } from "react";
import {
  useCreateStorageItemMutation,
  usePatchStorageOverviewItemMutation,
  useUpdateStorageItemMutation,
} from "@/redux/api/endpoints";
import { useAppSelector } from "@/redux/hooks";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { FormSheet, useZodForm } from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import type { StorageItem } from "@/types/storage";
import { BasicFields, CostFields, PackageFields, StockFields } from "./StorageItemFields";
import { createStorageItemSchema, isChosen, toCopyPayload, toFormValues, toPayload } from "./storageItemSchema";
import type { StorageItemFormValues } from "./storageItemSchema";
import { StoreChoicesField } from "./StoreChoicesField";
import { useStoreRows } from "./useStoreRows";

const FIELD_STYLES: FieldStyles = { look: "boxed" };

const TITLES = {
  create: "Add New Storage Item",
  edit: "Edit Storage Item",
  view: "View Storage Item",
};

interface StorageItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: "create" | "edit" | "view";
  /** The item to edit or view. */
  item?: StorageItem | null;
}

const StorageItemModal = ({ isOpen, onClose, mode = "create", item = null }: StorageItemModalProps): ReactElement => {
  const notify = useNotify();
  const { isAdmin } = useAuthRole();
  const activeStoreId = useAppSelector((state) => state.store.activeStore?._id);
  const [createStorageItem] = useCreateStorageItemMutation();
  const [updateStorageItem] = useUpdateStorageItemMutation();
  const [patchStorageOverviewItem] = usePatchStorageOverviewItemMutation();
  const shownItem = mode === "create" ? null : item;
  const { rows, isLoading } = useStoreRows(shownItem, isOpen);
  const schema = useMemo(() => createStorageItemSchema(shownItem, rows), [shownItem, rows]);
  const form = useZodForm(schema, {
    values: toFormValues(shownItem),
    resetOptions: { keepDirtyValues: true },
  });

  const createItem = async (values: StorageItemFormValues): Promise<void> => {
    const storeIds = rows.filter((row) => isChosen(row, values.storeChoices)).map(({ storeId }) => storeId);
    await createStorageItem({ ...toPayload(values, null), isActive: true, storeIds }).unwrap();
    notify.success(
      storeIds.length > 1
        ? `Storage item created in ${storeIds.length} stores`
        : "Storage item created successfully!"
    );
  };

  /** Saves the item of this store first, and then adds, activates or deactivates it in the others. */
  const updateItem = async (editedItem: StorageItem, values: StorageItemFormValues): Promise<void> => {
    const ownRow = rows.find(({ storeId }) => storeId === activeStoreId);
    const isActive = ownRow ? isChosen(ownRow, values.storeChoices) : editedItem.isActive;
    await updateStorageItem({ id: editedItem._id, ...toPayload(values, editedItem), isActive }).unwrap();
    await Promise.all(
      rows.map(async (row) => {
        const isWanted = isChosen(row, values.storeChoices);
        if (row === ownRow || isWanted === row.isActive) return;
        if (row.itemId) {
          await patchStorageOverviewItem({ id: row.itemId, isActive: isWanted }).unwrap();
        } else {
          await createStorageItem(toCopyPayload(values, row.storeId)).unwrap();
        }
      })
    );
    notify.success("Storage item updated successfully!");
  };

  const handleSubmit = async (values: StorageItemFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      await (shownItem ? updateItem(shownItem, values) : createItem(values));
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, `Failed to ${mode} storage item`);
      sheet.showError(message);
      notify.error(message);
    }
  };

  return (
    <FormSheet
      form={form}
      recordKey={shownItem?._id ?? null}
      onSubmit={handleSubmit}
      isOpen={isOpen}
      onClose={onClose}
      title={TITLES[mode]}
      submitText={mode === "create" ? "Create Item" : "Update Item"}
      // A save without the stores would leave out the copies.
      isSubmitDisabled={isLoading}
      readOnly={mode === "view"}
      size="xl"
      fieldStyles={FIELD_STYLES}
      errorClassName="border border-red-500 bg-red-500/20 text-red-400"
      submitClassName="font-semibold"
    >
      <BasicFields />
      <StoreChoicesField
        rows={rows}
        isLoading={isLoading}
        title={isAdmin ? "Active by store" : "Active at your stores"}
      />
      <PackageFields />
      <StockFields currentStock={shownItem?.currentStock ?? 0} />
      <CostFields />
    </FormSheet>
  );
};

export default StorageItemModal;
