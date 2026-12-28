import { useCallback, useEffect, useMemo, useRef } from "react";
import type { ReactElement } from "react";
import { useWatch } from "react-hook-form";
import { MdInfo } from "react-icons/md";
import { IMPORT_SOURCE, IMPORT_SOURCE_LABEL } from "@/constants/storage";
import {
  useCreateStorageImportMutation,
  useGetActiveSuppliersQuery,
  useGetAllStoresQuery,
  useGetStorageItemsQuery,
  useUpdateStorageImportMutation,
} from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useAppSelector } from "@/redux/hooks";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { toOptions } from "@/shared/lib/options";
import { FormSheet, NumberField, useZodForm } from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import type { StorageImport, StorageItem, Supplier } from "@/types/storage";
import { ImportTotal, SupplierFields, UnitCostField } from "./ImportCostFields";
import { createImportSchema, toFormValues, toPayload } from "./importSchema";
import type { ImportFormInput, ImportFormValues } from "./importSchema";
import { RadioCardField } from "./RadioCardField";
import { RelatedStoreField, StorageItemField, StoreField } from "./StockMovementFields";
import { findItem, getOtherStores, getStartStoreId } from "./storageFormUtils";
import type { NamedRecord } from "./storageFormUtils";
import { useStartStoreChange } from "./useStartStoreChange";

const FIELD_STYLES: FieldStyles = { look: "boxed" };
const SOURCE_OPTIONS = toOptions(IMPORT_SOURCE_LABEL);
const NO_STORES: NamedRecord[] = [];

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: "create" | "edit";
  /** The import to edit. */
  importRecord?: StorageImport | null;
  /** Lets the user choose the store of a new import. Without it, that is the active store. */
  storeOptions?: NamedRecord[] | null;
}

const ImportModal = ({
  isOpen,
  onClose,
  mode = "create",
  importRecord = null,
  storeOptions,
}: ImportModalProps): ReactElement => {
  const notify = useNotify();
  const activeStore = useAppSelector((state) => state.store.activeStore);
  const [createStorageImport] = useCreateStorageImportMutation();
  const [updateStorageImport] = useUpdateStorageImportMutation();
  const editedImport = mode === "create" ? null : importRecord;
  const stores = storeOptions ?? NO_STORES;
  const startStoreId = getStartStoreId(stores, activeStore?._id);

  const itemsRef = useRef<StorageItem[]>([]);
  const schema = useMemo(() => createImportSchema(() => itemsRef.current, editedImport), [editedImport]);
  const form = useZodForm(schema, {
    values: toFormValues(editedImport, startStoreId),
    // The stores can load while the form is open.
    resetOptions: { keepDirtyValues: true },
  });
  const { control, setValue, getValues, trigger, clearErrors } = form;
  const { isSubmitted } = form.formState;
  const [storeId, itemId, source] = useWatch({ control, name: ["storeId", "storageItemId", "source"] });
  const isFromStore = source === IMPORT_SOURCE.FROM_STORE;

  // `currentData` is empty while another store loads; `data` would still offer the items of the last one.
  const itemsQuery = useGetStorageItemsQuery(
    { isActive: true, ...(storeId ? { storeId } : {}) },
    { skip: !isOpen }
  );
  const suppliersQuery = useGetActiveSuppliersQuery(storeId || undefined, { skip: !isOpen });
  const storesQuery = useGetAllStoresQuery(undefined, { skip: !isOpen });
  const items = useMemo(() => unwrapList(itemsQuery.currentData) as StorageItem[], [itemsQuery.currentData]);
  const item = findItem(items, itemId);

  // The limit of the cost depends on the item, whose costs can change while the form is open.
  useEffect(() => {
    itemsRef.current = items;
    if (isSubmitted) void trigger("unitCost");
  }, [items, itemId, isSubmitted, trigger]);

  const handleStoreChange = useCallback(
    (newStoreId: string): void => {
      setValue("storageItemId", "");
      setValue("supplierId", "");
      if (getValues("sourceStore") === newStoreId) setValue("sourceStore", "");
    },
    [setValue, getValues]
  );
  useStartStoreChange(editedImport ? "" : startStoreId, activeStore?._id, handleStoreChange);

  const handleSourceChange = (newSource: string): void => {
    clearErrors(["unitCost", "sourceStore"]);
    if (newSource === IMPORT_SOURCE.FROM_STORE) {
      setValue("supplierId", "");
      setValue("supplierInvoice", "");
      setValue("unitCost", "");
    } else {
      setValue("sourceStore", "");
    }
  };

  const handleSubmit = async (values: ImportFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      if (editedImport) {
        await updateStorageImport({ id: editedImport._id, ...toPayload(values, "edit") }).unwrap();
        notify.success("Import updated successfully!");
      } else {
        await createStorageImport(toPayload(values, "create")).unwrap();
        notify.success("Import created successfully!");
      }
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, `Failed to ${mode} import`);
      sheet.showError(message);
      notify.error(message);
    }
  };

  return (
    <FormSheet
      form={form}
      recordKey={editedImport?._id ?? null}
      onSubmit={handleSubmit}
      isOpen={isOpen}
      onClose={onClose}
      title={mode === "create" ? "Create Import" : "Edit Import"}
      submitText={mode === "create" ? "Create Import" : "Update Import"}
      fieldStyles={FIELD_STYLES}
      bodyClassName=""
      className="p-6"
      errorClassName="mx-6 mt-4 mb-0 border border-red-500 bg-red-500/20 text-red-400"
      submitClassName="font-semibold"
    >
      {stores.length > 0 && mode === "create" ? <StoreField stores={stores} onSelect={handleStoreChange} /> : null}

      <StorageItemField items={items}>
        {item ? (
          <p className="text-content-muted text-xs mt-1">
            Current stock: {item.currentStock} {item.unit} | Average cost:{" "}
            {item.averageCost?.toLocaleString("vi-VN")} VND
            {item.lastPurchaseCost ? ` | Last purchase: ${item.lastPurchaseCost.toLocaleString("vi-VN")} VND` : ""}
          </p>
        ) : null}
      </StorageItemField>

      <div>
        <RadioCardField<ImportFormInput>
          name="source"
          label="Source"
          groupLabel="Source"
          required
          options={SOURCE_OPTIONS}
          onSelect={handleSourceChange}
        />
        {isFromStore ? (
          <div className="mt-2 flex items-start gap-2 text-xs text-content-muted">
            <MdInfo className="mt-0.5 shrink-0 text-brand" size={14} />
            <span>
              Internal transfer from another store. No expense will be created. Stock is valued at this item&apos;s
              average cost.
            </span>
          </div>
        ) : null}
      </div>

      {isFromStore ? (
        <RelatedStoreField
          name="sourceStore"
          label="From Store"
          stores={getOtherStores(unwrapList(storesQuery.data) as NamedRecord[], storeId || activeStore?._id)}
        />
      ) : null}

      <div className={`grid grid-cols-1 gap-4 ${isFromStore ? "" : "md:grid-cols-2"}`}>
        <NumberField<ImportFormInput>
          name="quantity"
          label="Quantity"
          required
          min="0"
          step="0.01"
          placeholder="0"
          end={item ? <span className="text-content-muted ml-2">{item.unit}</span> : null}
        />
        {isFromStore ? null : <UnitCostField item={item} />}
      </div>

      {isFromStore ? null : (
        <>
          <ImportTotal />
          <SupplierFields suppliers={unwrapList(suppliersQuery.currentData) as Supplier[]} />
        </>
      )}
    </FormSheet>
  );
};

export default ImportModal;
