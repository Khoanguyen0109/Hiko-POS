import { useCallback, useEffect, useMemo, useRef } from "react";
import type { ReactElement } from "react";
import { useWatch } from "react-hook-form";
import { EXPORT_REASON, EXPORT_REASON_LABEL } from "@/constants/storage";
import {
  useCreateStorageExportMutation,
  useGetAllStoresQuery,
  useGetStorageItemsQuery,
  useUpdateStorageExportMutation,
} from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useAppSelector } from "@/redux/hooks";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { toOptions } from "@/shared/lib/options";
import { DateField, FormSheet, useZodForm } from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import type { StorageExport, StorageItem } from "@/types/storage";
import { ExportQuantityField, ItemStock } from "./ExportItemFields";
import { createExportSchema, toFormValues, toPayload } from "./exportSchema";
import type { ExportFormInput, ExportFormValues } from "./exportSchema";
import { RadioCardField } from "./RadioCardField";
import { RelatedStoreField, StorageItemField, StoreField } from "./StockMovementFields";
import { findItem, getOtherStores, getStartStoreId } from "./storageFormUtils";
import type { NamedRecord } from "./storageFormUtils";
import { useStartStoreChange } from "./useStartStoreChange";

const FIELD_STYLES: FieldStyles = { look: "boxed" };
const DATE_STYLES: FieldStyles = { control: "[color-scheme:dark]" };
const REASON_OPTIONS = toOptions(EXPORT_REASON_LABEL);
const NO_STORES: NamedRecord[] = [];

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: "create" | "edit";
  /** The export to edit. */
  exportRecord?: StorageExport | null;
  /** Lets the user choose the store of a new export. Without it, that is the active store. */
  storeOptions?: NamedRecord[] | null;
}

const ExportModal = ({
  isOpen,
  onClose,
  mode = "create",
  exportRecord = null,
  storeOptions,
}: ExportModalProps): ReactElement => {
  const notify = useNotify();
  const activeStore = useAppSelector((state) => state.store.activeStore);
  const [createStorageExport] = useCreateStorageExportMutation();
  const [updateStorageExport] = useUpdateStorageExportMutation();
  const editedExport = mode === "create" ? null : exportRecord;
  const stores = storeOptions ?? NO_STORES;
  const startStoreId = getStartStoreId(stores, activeStore?._id);

  const itemsRef = useRef<StorageItem[]>([]);
  const schema = useMemo(() => createExportSchema(() => itemsRef.current, editedExport), [editedExport]);
  const form = useZodForm(schema, {
    values: toFormValues(editedExport, startStoreId),
    // The stores can load while the form is open.
    resetOptions: { keepDirtyValues: true },
  });
  const { control, setValue, getValues, trigger } = form;
  const { isSubmitted } = form.formState;
  const [storeId, itemId, reason] = useWatch({ control, name: ["storeId", "storageItemId", "reason"] });

  // `currentData` is empty while another store loads; `data` would still offer the items of the last one.
  const itemsQuery = useGetStorageItemsQuery({ isActive: true, ...(storeId ? { storeId } : {}) }, { skip: !isOpen });
  const storesQuery = useGetAllStoresQuery(undefined, { skip: !isOpen });
  const items = useMemo(() => unwrapList(itemsQuery.currentData) as StorageItem[], [itemsQuery.currentData]);
  const item = findItem(items, itemId);

  // The limit of the quantity depends on the item, whose stock can change while the form is open.
  useEffect(() => {
    itemsRef.current = items;
    if (isSubmitted) void trigger("quantity");
  }, [items, itemId, isSubmitted, trigger]);

  const handleStoreChange = useCallback(
    (newStoreId: string): void => {
      setValue("storageItemId", "");
      if (getValues("destinationStore") === newStoreId) setValue("destinationStore", "");
    },
    [setValue, getValues]
  );
  useStartStoreChange(editedExport ? "" : startStoreId, activeStore?._id, handleStoreChange);

  const handleReasonChange = (newReason: string): void => {
    if (newReason !== EXPORT_REASON.TO_STORE) setValue("destinationStore", "");
  };

  const handleSubmit = async (values: ExportFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      if (editedExport) {
        await updateStorageExport({ id: editedExport._id, ...toPayload(values, "edit") }).unwrap();
        notify.success("Export updated successfully!");
      } else {
        await createStorageExport(toPayload(values, "create")).unwrap();
        notify.success("Export created successfully!");
      }
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, `Failed to ${mode} export`);
      sheet.showError(message);
      notify.error(message);
    }
  };

  return (
    <FormSheet
      form={form}
      recordKey={editedExport?._id ?? null}
      onSubmit={handleSubmit}
      isOpen={isOpen}
      onClose={onClose}
      title={mode === "create" ? "Create Export" : "Edit Export"}
      submitText={mode === "create" ? "Create Export" : "Update Export"}
      fieldStyles={FIELD_STYLES}
      bodyClassName="p-4 sm:p-6"
      errorClassName="border border-red-500 bg-red-500/20 text-red-400"
      submitClassName="font-semibold"
    >
      {stores.length > 0 && mode === "create" ? <StoreField stores={stores} onSelect={handleStoreChange} /> : null}

      <StorageItemField items={items}>{item ? <ItemStock item={item} /> : null}</StorageItemField>

      <ExportQuantityField item={item} record={editedExport} />

      {editedExport ? (
        <DateField<ExportFormInput>
          name="exportDate"
          label="Export date"
          required
          styles={DATE_STYLES}
        />
      ) : null}

      <RadioCardField<ExportFormInput>
        name="reason"
        label="Reason"
        groupLabel="Reason"
        required
        options={REASON_OPTIONS}
        onSelect={handleReasonChange}
      />

      {reason === EXPORT_REASON.TO_STORE ? (
        <RelatedStoreField
          name="destinationStore"
          label="Destination Store"
          stores={getOtherStores(unwrapList(storesQuery.data) as NamedRecord[], storeId || activeStore?._id)}
        />
      ) : null}
    </FormSheet>
  );
};

export default ExportModal;
