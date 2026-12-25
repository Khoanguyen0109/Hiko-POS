import { useState, useEffect, useMemo, useRef } from "react";
import { useSelector } from "react-redux";
import { MdSave, MdCancel, MdInventory, MdAttachMoney, MdBusiness, MdInfo, MdStore } from "react-icons/md";
import {
  useGetStorageItemsQuery,
  useGetActiveSuppliersQuery,
  useGetAllStoresQuery,
  useCreateStorageImportMutation,
  useUpdateStorageImportMutation,
} from "../../redux/api/endpoints";
import { unwrapList } from "../../redux/api/queryResult";
import RelatedStoreSelect from "./RelatedStoreSelect";
import PropTypes from "prop-types";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import Autocomplete from "../shared/Autocomplete";
import {
  buildStorageItemOptions,
  filterStorageItemOption,
  renderStorageItemOption,
} from "./storageItemAutocompleteUtils";
import { IMPORT_SOURCE, IMPORT_SOURCE_LABEL } from "@/constants/storage";
import { toOptions } from "@/shared/lib/options";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";

const IMPORT_SOURCES = toOptions(IMPORT_SOURCE_LABEL);

const DEFAULT_IMPORT_SOURCE = IMPORT_SOURCE.SUPPLIER;

function importPriceLimit(item, unitCost) {
  if (!item) return { hint: "", error: "" };
  const last = Number(item.lastPurchaseCost) || 0;
  const average = Number(item.averageCost) || 0;
  const caps = [];
  if (last > 0) caps.push(`2× last purchase (${last.toLocaleString("vi-VN")} VND)`);
  if (average > 0) caps.push(`2× average (${average.toLocaleString("vi-VN")} VND)`);
  if (caps.length === 0) return { hint: "", error: "" };

  let error = "";
  if (last > 0 && unitCost >= last * 2) {
    error = `Unit cost is at least double the last purchase cost (${last.toLocaleString("vi-VN")} VND).`;
  } else if (average > 0 && unitCost >= average * 2) {
    error = `Unit cost is at least double the average cost (${average.toLocaleString("vi-VN")} VND).`;
  }

  return {
    hint: `Blocked at or above ${caps.join(" or ")}.`,
    error,
  };
}

const ImportModal = ({ 
  isOpen, 
  onClose, 
  mode = "create", 
  importRecord = null, 
  onSuccess,
  storeOptions = null,
}) => {
  const notify = useNotify();
  const { activeStore } = useSelector((state) => state.store);
  const canPickStore = Array.isArray(storeOptions) && storeOptions.length > 0;
  const [pickedStoreId, setPickedStoreId] = useState("");
  const wasOpen = useRef(false);
  const targetStore = canPickStore
    ? storeOptions.find((entry) => String(entry._id) === String(pickedStoreId)) || null
    : activeStore;
  const storeIdForRequest = canPickStore ? targetStore?._id : undefined;
  const { data: itemsResult } = useGetStorageItemsQuery(
    { isActive: true, ...(storeIdForRequest ? { storeId: storeIdForRequest } : {}) },
    { skip: !isOpen || (canPickStore && !storeIdForRequest) }
  );
  const { data: suppliersResult } = useGetActiveSuppliersQuery(storeIdForRequest, { skip: !isOpen });
  const { data: storesResult } = useGetAllStoresQuery(undefined, { skip: !isOpen });
  const storageItems = unwrapList(itemsResult);
  const activeSuppliers = unwrapList(suppliersResult);
  const allStores = unwrapList(storesResult);
  const [createStorageImport] = useCreateStorageImportMutation();
  const [updateStorageImport] = useUpdateStorageImportMutation();

  const initialFormData = useMemo(() => ({
    storageItemId: "",
    quantity: 0,
    unitCost: 0,
    source: DEFAULT_IMPORT_SOURCE,
    sourceStore: "",
    supplierId: "",
    supplierInvoice: ""
  }), []);

  const [formData, setFormData] = useState(initialFormData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Calculate total cost
  const totalCost = useMemo(() => {
    return (formData.quantity || 0) * (formData.unitCost || 0);
  }, [formData.quantity, formData.unitCost]);

  // Get selected item details
  const selectedItem = useMemo(() => {
    return storageItems.find(item => item._id === formData.storageItemId);
  }, [storageItems, formData.storageItemId]);

  // Get selected supplier details
  const selectedSupplier = useMemo(() => {
    return activeSuppliers.find(supplier => supplier._id === formData.supplierId);
  }, [activeSuppliers, formData.supplierId]);

  const storageItemOptions = useMemo(
    () => buildStorageItemOptions(storageItems.filter((item) => item.isActive)),
    [storageItems]
  );

  const otherStores = useMemo(
    () => (allStores || []).filter(
      (entry) => entry.isActive !== false && entry._id !== targetStore?._id
    ),
    [allStores, targetStore]
  );

  useEffect(() => {
    if (!isOpen) {
      wasOpen.current = false;
      return;
    }
    if (wasOpen.current || !canPickStore) return;
    wasOpen.current = true;
    const preferred = storeOptions.find((entry) => String(entry._id) === String(activeStore?._id));
    setPickedStoreId(String((preferred || storeOptions[0])._id));
  }, [isOpen, canPickStore, storeOptions, activeStore]);

  useEffect(() => {
    if (importRecord && mode !== "create") {
      setFormData({
        storageItemId: importRecord.storageItemId?._id || importRecord.storageItemId || "",
        quantity: importRecord.quantity || 0,
        unitCost: importRecord.unitCost || 0,
        source: IMPORT_SOURCES.some((s) => s.value === importRecord.source)
          ? importRecord.source
          : DEFAULT_IMPORT_SOURCE,
        sourceStore: importRecord.sourceStore?._id || importRecord.sourceStore || "",
        supplierId: importRecord.supplierId?._id || importRecord.supplierId || "",
        supplierInvoice: importRecord.supplierInvoice || ""
      });
    } else if (mode === "create") {
      setFormData(initialFormData);
    }
  }, [importRecord, mode, initialFormData]);

  const isFromStore = formData.source === IMPORT_SOURCE.FROM_STORE;
  const priceLimit = useMemo(() => {
    if (isFromStore) return { hint: "", error: "" };
    return importPriceLimit(selectedItem, formData.unitCost);
  }, [isFromStore, selectedItem, formData.unitCost]);

  const handleStorePick = (event) => {
    const nextId = event.target.value;
    setPickedStoreId(nextId);
    setFormData((prev) => ({
      ...prev,
      storageItemId: "",
      supplierId: "",
      sourceStore: String(prev.sourceStore) === String(nextId) ? "" : prev.sourceStore,
    }));
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const nextValue = name === "quantity" || name === "unitCost"
        ? (parseFloat(value) || 0)
        : value;

      if (name === "source" && value === IMPORT_SOURCE.FROM_STORE) {
        return {
          ...prev,
          source: value,
          supplierId: "",
          supplierInvoice: "",
          unitCost: 0,
        };
      }

      if (name === "source" && value !== IMPORT_SOURCE.FROM_STORE) {
        return { ...prev, source: value, sourceStore: "" };
      }

      return { ...prev, [name]: nextValue };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    // Validation
    if (!formData.storageItemId) {
      setError("Please select a storage item");
      setLoading(false);
      return;
    }

    if (!formData.quantity || formData.quantity <= 0) {
      setError("Quantity must be greater than 0");
      setLoading(false);
      return;
    }

    if (!isFromStore && (formData.unitCost === undefined || formData.unitCost === null || formData.unitCost < 0)) {
      setError("Unit cost must be a non-negative number");
      setLoading(false);
      return;
    }

    if (!isFromStore && priceLimit.error) {
      setError(priceLimit.error);
      setLoading(false);
      return;
    }

    if (canPickStore && !storeIdForRequest) {
      setError("Please select a store");
      setLoading(false);
      return;
    }

    if (isFromStore && !formData.sourceStore) {
      setError("Please select the source store");
      setLoading(false);
      return;
    }

    try {
      const submitData = {
        storageItemId: formData.storageItemId,
        quantity: formData.quantity,
        ...(isFromStore ? {} : { unitCost: formData.unitCost }),
        source: formData.source,
        sourceStore: isFromStore ? formData.sourceStore : undefined,
        supplierId: isFromStore ? undefined : (formData.supplierId || undefined),
        supplierInvoice: isFromStore ? undefined : (formData.supplierInvoice || undefined)
      };

      const result = mode === "create"
        ? await createStorageImport(
            storeIdForRequest ? { ...submitData, storeId: storeIdForRequest } : submitData
          ).unwrap()
        : await updateStorageImport({ id: importRecord._id, ...submitData }).unwrap();

      if (mode === "create") {
        setFormData(initialFormData);
        setError("");
        notify.success("Import created successfully!");
      } else {
        notify.success("Import updated successfully!");
      }
      onSuccess?.(result);
      onClose();
    } catch (err) {
      const errorMsg = getErrorMessage(err, `Failed to ${mode} import`);
      setError(errorMsg);
      notify.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={mode === "create" ? "Create Import" : "Edit Import"}
      size="lg"
    >
      {error && (
        <div className="mx-6 mt-4 rounded-lg border border-red-500 bg-red-500/20 p-4 text-red-400">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6 p-6">
          {canPickStore && mode === "create" ? (
            <div>
              <label className="block text-content-muted text-sm mb-2">
                <MdStore className="inline mr-1" size={16} />
                Store <span className="text-red-500">*</span>
              </label>
              <div className="rounded-lg p-3 px-4 bg-surface-raised border border-line focus-within:border-brand">
                <select
                  value={pickedStoreId}
                  onChange={handleStorePick}
                  required
                  className="bg-transparent w-full text-white focus:outline-none"
                >
                  {storeOptions.map((entry) => (
                    <option key={entry._id} value={entry._id} className="bg-surface-raised">
                      {entry.name}{entry.code ? ` (${entry.code})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : null}
          {/* Storage Item Selection */}
          <div>
            <label className="block text-content-muted text-sm mb-2">
              <MdInventory className="inline mr-1" size={16} />
              Storage Item <span className="text-red-500">*</span>
            </label>
            <Autocomplete
              name="storageItemId"
              value={formData.storageItemId}
              onChange={handleInputChange}
              options={storageItemOptions}
              placeholder="Search storage item by name or code..."
              filterOption={filterStorageItemOption}
              renderOption={renderStorageItemOption}
              required
              noOptionsText="No storage items found"
            />
            {selectedItem && (
              <p className="text-content-muted text-xs mt-1">
                Current stock: {selectedItem.currentStock} {selectedItem.unit} | 
                Average cost: {selectedItem.averageCost?.toLocaleString('vi-VN')} VND
                {selectedItem.lastPurchaseCost
                  ? ` | Last purchase: ${selectedItem.lastPurchaseCost.toLocaleString("vi-VN")} VND`
                  : ""}
              </p>
            )}
          </div>

          {/* Source */}
          <div>
            <label className="block text-content-muted text-sm mb-2">
              Source <span className="text-red-500">*</span>
            </label>
            <div className="space-y-2" role="radiogroup" aria-label="Source">
              {IMPORT_SOURCES.map(({ value, label }) => {
                const selected = formData.source === value;
                return (
                  <label
                    key={value}
                    className={`flex items-center gap-3 rounded-lg px-4 py-3 border cursor-pointer ${
                      selected ? "border-brand bg-surface-input" : "border-line bg-surface-raised"
                    }`}
                  >
                    <input
                      type="radio"
                      name="source"
                      value={value}
                      checked={selected}
                      onChange={handleInputChange}
                      className="h-4 w-4 accent-[var(--color-primary)]"
                    />
                    <span className="text-sm text-white">{label}</span>
                  </label>
                );
              })}
            </div>
            {isFromStore && (
              <div className="mt-2 flex items-start gap-2 text-xs text-content-muted">
                <MdInfo className="mt-0.5 shrink-0 text-brand" size={14} />
                <span>
                  Internal transfer from another store. No expense will be created.
                  Stock is valued at this item&apos;s average cost.
                </span>
              </div>
            )}
          </div>

          {isFromStore && (
            <RelatedStoreSelect
              name="sourceStore"
              value={formData.sourceStore}
              onChange={handleInputChange}
              stores={otherStores}
              label="From Store"
              placeholder="No other stores"
              variant="radio"
            />
          )}

          {/* Quantity and Unit Cost */}
          <div className={`grid grid-cols-1 gap-4 ${isFromStore ? "" : "md:grid-cols-2"}`}>
            <div>
              <label className="block text-content-muted text-sm mb-2">
                Quantity <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center rounded-lg p-3 px-4 bg-surface-raised border border-line focus-within:border-brand">
                <input
                  type="number"
                  name="quantity"
                  value={formData.quantity}
                  onChange={handleInputChange}
                  required
                  min="0"
                  step="0.01"
                  className="bg-transparent flex-1 text-white focus:outline-none"
                  placeholder="0"
                />
                {selectedItem && (
                  <span className="text-content-muted ml-2">{selectedItem.unit}</span>
                )}
              </div>
            </div>

            {!isFromStore && (
              <div>
                <label className="block text-content-muted text-sm mb-2">
                  Unit Cost (VND) <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center rounded-lg p-3 px-4 bg-surface-raised border border-line focus-within:border-brand">
                  <MdAttachMoney className="text-content-muted mr-2" size={18} />
                  <input
                    type="number"
                    name="unitCost"
                    value={formData.unitCost}
                    onChange={handleInputChange}
                    required
                    min="0"
                    step="0.01"
                    className="bg-transparent flex-1 text-white focus:outline-none"
                    placeholder="0"
                  />
                </div>
                {priceLimit.hint ? (
                  <p className={`text-xs mt-1 ${priceLimit.error ? "text-red-400" : "text-content-muted"}`}>
                    {priceLimit.error || priceLimit.hint}
                  </p>
                ) : null}
              </div>
            )}
          </div>

          {!isFromStore && (
          <div className="bg-surface rounded-lg p-4 border border-line">
            <div className="flex items-center justify-between">
              <span className="text-content-muted font-medium">Total Cost:</span>
              <span className="text-brand text-xl font-bold">
                {totalCost.toLocaleString('vi-VN')} VND
              </span>
            </div>
            <p className="text-content-muted text-xs mt-1">
              Auto-calculated: {formData.quantity || 0} × {formData.unitCost || 0}
            </p>
          </div>
          )}

          {/* Supplier Selection */}
          {!isFromStore && (
          <>
          <div>
            <label className="block text-content-muted text-sm mb-2">
              <MdBusiness className="inline mr-1" size={16} />
              Supplier <span className="text-xs text-content-muted">(Optional)</span>
            </label>
            <div className="space-y-2" role="radiogroup" aria-label="Supplier">
              {[{ _id: "", name: "None" }, ...activeSuppliers].map((supplier) => {
                const selected = String(formData.supplierId) === String(supplier._id);
                return (
                  <label
                    key={supplier._id || "none"}
                    className={`flex items-center gap-3 rounded-lg px-4 py-3 border cursor-pointer ${
                      selected ? "border-brand bg-surface-input" : "border-line bg-surface-raised"
                    }`}
                  >
                    <input
                      type="radio"
                      name="supplierId"
                      value={supplier._id}
                      checked={selected}
                      onChange={handleInputChange}
                      className="h-4 w-4 accent-[var(--color-primary)]"
                    />
                    <span className="text-sm text-white">
                      {supplier.name}{supplier.code ? ` (${supplier.code})` : ""}
                    </span>
                  </label>
                );
              })}
            </div>
            {selectedSupplier && (
              <p className="text-content-muted text-xs mt-1">
                {selectedSupplier.email && `Email: ${selectedSupplier.email} | `}
                {selectedSupplier.phone && `Phone: ${selectedSupplier.phone}`}
              </p>
            )}
          </div>

          {/* Supplier Invoice */}
          <div>
            <label className="block text-content-muted text-sm mb-2">
              Supplier Invoice Number
            </label>
            <div className="flex items-center rounded-lg p-3 px-4 bg-surface-raised border border-line focus-within:border-brand">
              <input
                type="text"
                name="supplierInvoice"
                value={formData.supplierInvoice}
                onChange={handleInputChange}
                className="bg-transparent flex-1 text-white focus:outline-none"
                placeholder="Invoice number (optional)"
              />
            </div>
          </div>
          </>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-4 pt-6 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2 bg-surface text-content rounded-lg hover:bg-line transition-colors flex items-center gap-2"
            >
              <MdCancel /> Cancel
            </button>
            <button
              type="submit"
              disabled={
                loading
                || !formData.storageItemId
                || !formData.quantity
                || (!isFromStore && !formData.unitCost)
                || (!isFromStore && Boolean(priceLimit.error))
                || (isFromStore && !formData.sourceStore)
              }
              className="px-6 py-2 bg-brand text-content rounded-lg hover:bg-brand-hover transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed font-semibold"
            >
              <MdSave />
              {loading ? "Saving..." : mode === "create" ? "Create Import" : "Update Import"}
            </button>
          </div>
        </form>
    </BottomSheet>
  );
};

ImportModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  mode: PropTypes.oneOf(["create", "edit"]),
  importRecord: PropTypes.object,
  onSuccess: PropTypes.func,
  storeOptions: PropTypes.arrayOf(PropTypes.object),
};

export default ImportModal;
