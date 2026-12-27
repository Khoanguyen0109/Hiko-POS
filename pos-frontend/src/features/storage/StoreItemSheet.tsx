import { useState } from "react";
import type { ReactElement } from "react";
import { useCreateStorageItemMutation, usePatchStorageOverviewItemMutation } from "@/redux/api/endpoints";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import { CheckboxField, FormSheet, NumberField, useZodForm } from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import type { StorageOverviewCell, StorageOverviewRow, StorageOverviewStore } from "@/types/storage";
import { storeItemSchema, toFormValues, toPayload } from "./storeItemSchema";
import type { StoreItemFormInput, StoreItemFormValues } from "./storeItemSchema";

const FIELD_STYLES: FieldStyles = { control: "bg-surface-raised px-3" };

interface StoreItemProps {
  row: StorageOverviewRow;
  store: StorageOverviewStore;
  onClose: () => void;
}

const ItemDescription = ({ row, store }: Pick<StoreItemProps, "row" | "store">): ReactElement => (
  <p className="text-sm text-content-muted">
    {store.name}
    {store.code ? ` (${store.code})` : ""} · {row.code} · {row.unit}
  </p>
);

const EditStoreItemSheet = ({
  row,
  store,
  cell,
  onClose,
}: StoreItemProps & { cell: StorageOverviewCell }): ReactElement => {
  const notify = useNotify();
  const [patchItem] = usePatchStorageOverviewItemMutation();
  const form = useZodForm(storeItemSchema, {
    values: toFormValues(cell),
    resetOptions: { keepDirtyValues: true },
  });
  const { isSubmitted } = form.formState;

  const handleSubmit = async (values: StoreItemFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      await patchItem({ id: cell.itemId, ...toPayload(values) }).unwrap();
      notify.success("Item updated for this store");
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, "Failed to update item");
      sheet.showError(message);
      notify.error(message);
    }
  };

  return (
    <FormSheet
      form={form}
      recordKey={`store-item-${cell.itemId}`}
      onSubmit={handleSubmit}
      isOpen
      onClose={onClose}
      title={`Edit ${row.name || "item"}`}
      size="md"
      fieldStyles={FIELD_STYLES}
      bodyClassName="p-6"
      className="space-y-4"
    >
      <ItemDescription row={row} store={store} />
      <p className="text-sm text-content">
        On hand: {cell.currentStock.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} {cell.unit || row.unit}
      </p>
      <NumberField<StoreItemFormInput>
        name="minStock"
        label="Min stock"
        min="0"
        step="0.01"
        onChange={() => {
          // The error of the maximum depends on both.
          if (isSubmitted) void form.trigger("maxStock");
        }}
      />
      <NumberField<StoreItemFormInput> name="maxStock" label="Max stock" min="0" step="0.01" />
      <CheckboxField<StoreItemFormInput> name="isActive" label="Active at this store" labelClassName="text-content" />
    </FormSheet>
  );
};

const AddStoreItemSheet = ({ row, store, onClose }: StoreItemProps): ReactElement => {
  const notify = useNotify();
  const [createItem] = useCreateStorageItemMutation();
  const [isSaving, setIsSaving] = useState(false);

  const addToStore = async (): Promise<void> => {
    setIsSaving(true);
    try {
      await createItem({
        name: row.name,
        code: row.code,
        category: row.category || "Ingredient",
        unit: row.unit,
        description: row.description || undefined,
        ...(row.contentQuantity && row.contentUnit
          ? { contentQuantity: row.contentQuantity, contentUnit: row.contentUnit }
          : {}),
        minStock: row.minStock ?? 0,
        maxStock: row.maxStock ?? 1000,
        storeIds: [store._id],
      }).unwrap();
      notify.success(`${row.name} added to ${store.name}`);
      onClose();
    } catch (error) {
      notify.error(error, "Failed to add item to this store");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <BottomSheet isOpen onClose={onClose} title={`Add ${row.name || "item"}`} size="md">
      <div className="space-y-4 p-6">
        <ItemDescription row={row} store={store} />
        <p className="text-sm text-content-muted">
          This store has no copy of this item. Adding it starts stock at 0 and copies the name, code, and unit.
        </p>
        <button
          type="button"
          onClick={() => void addToStore()}
          disabled={isSaving}
          className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-content disabled:opacity-50"
        >
          {isSaving ? "Adding..." : "Add to this store"}
        </button>
      </div>
    </BottomSheet>
  );
};

interface StoreItemSheetProps {
  /** The item and store that were picked in the overview. `cell` is null when the store lacks the item. */
  selection: { row: StorageOverviewRow; store: StorageOverviewStore; cell: StorageOverviewCell | null } | null;
  onClose: () => void;
}

/** Changes the limits of an item in one store, or adds the item to that store. */
const StoreItemSheet = ({ selection, onClose }: StoreItemSheetProps): ReactElement | null => {
  if (!selection) return null;
  const { row, store, cell } = selection;
  return cell ? (
    <EditStoreItemSheet key={cell.itemId} row={row} store={store} cell={cell} onClose={onClose} />
  ) : (
    <AddStoreItemSheet row={row} store={store} onClose={onClose} />
  );
};

export default StoreItemSheet;
