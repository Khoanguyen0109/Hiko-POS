import { useState, useEffect, useMemo, useRef } from "react";
import { useSelector } from "react-redux";
import { MdSave, MdCancel, MdInventory, MdInfo, MdStore } from "react-icons/md";
import BottomSheet from "../shared/BottomSheet";
import Autocomplete from "../shared/Autocomplete";
import {
  buildStorageItemOptions,
  filterStorageItemOption,
  renderStorageItemOption,
} from "./storageItemAutocompleteUtils";
import {
  useGetStorageItemsQuery,
  useGetAllStoresQuery,
  useCreateStorageExportMutation,
  useUpdateStorageExportMutation,
} from "../../redux/api/endpoints";
import { unwrapList } from "../../redux/api/queryResult";
import RelatedStoreSelect from "./RelatedStoreSelect";
import { enqueueSnackbar } from "notistack";
import PropTypes from "prop-types";
import { EXPORT_REASON, EXPORT_REASON_LABEL } from "@/constants/storage";
import { toOptions } from "@/shared/lib/options";

const EXPORT_REASONS = toOptions(EXPORT_REASON_LABEL);

const DEFAULT_EXPORT_REASON = EXPORT_REASON.PRODUCTION;

const toDateInputValue = (value) => {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

const fromDateInputValue = (value) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0).toISOString();
};

const ExportModal = ({ 
  isOpen, 
  onClose, 
  mode = "create", 
  exportRecord = null, 
  onSuccess,
  storeOptions = null,
}) => {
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
  const { data: storesResult } = useGetAllStoresQuery(undefined, { skip: !isOpen });
  const storageItems = unwrapList(itemsResult);
  const allStores = unwrapList(storesResult);
  const [createStorageExport] = useCreateStorageExportMutation();
  const [updateStorageExport] = useUpdateStorageExportMutation();

  const initialFormData = useMemo(() => ({
    storageItemId: "",
    quantity: 0,
    reason: DEFAULT_EXPORT_REASON,
    destinationStore: ""
  }), []);

  const [formData, setFormData] = useState(initialFormData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Get selected item details
  const selectedItem = useMemo(() => {
    return storageItems.find(item => item._id === formData.storageItemId);
  }, [storageItems, formData.storageItemId]);

  const reservedQuantity = useMemo(() => {
    if (mode === "create" || !exportRecord) return 0;
    const recordItemId = exportRecord.storageItemId?._id || exportRecord.storageItemId;
    if (String(recordItemId) !== String(formData.storageItemId)) return 0;
    return Number(exportRecord.quantity) || 0;
  }, [mode, exportRecord, formData.storageItemId]);

  const availableStock = selectedItem ? selectedItem.currentStock + reservedQuantity : null;

  const storageItemOptions = useMemo(
    () => buildStorageItemOptions(storageItems.filter(
      (item) => item.isActive || String(item._id) === String(formData.storageItemId)
    )),
    [storageItems, formData.storageItemId]
  );

  const otherStores = useMemo(
    () => (allStores || []).filter(
      (entry) => entry.isActive !== false && entry._id !== targetStore?._id
    ),
    [allStores, targetStore]
  );

  const isToStore = formData.reason === EXPORT_REASON.TO_STORE;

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
    if (exportRecord && mode !== "create") {
      const validReason = EXPORT_REASONS.some((r) => r.value === exportRecord.reason)
        ? exportRecord.reason
        : DEFAULT_EXPORT_REASON;

      setFormData({
        storageItemId: exportRecord.storageItemId?._id || exportRecord.storageItemId || "",
        quantity: exportRecord.quantity || 0,
        reason: validReason,
        destinationStore: exportRecord.destinationStore?._id || exportRecord.destinationStore || "",
        exportDate: toDateInputValue(exportRecord.exportDate),
      });
    } else if (mode === "create") {
      setFormData(initialFormData);
    }
  }, [exportRecord, mode, initialFormData]);

  const handleStorePick = (event) => {
    const nextId = event.target.value;
    setPickedStoreId(nextId);
    setFormData((prev) => ({
      ...prev,
      storageItemId: "",
      destinationStore: String(prev.destinationStore) === String(nextId) ? "" : prev.destinationStore,
    }));
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => {
      if (name === "reason" && value !== EXPORT_REASON.TO_STORE) {
        return { ...prev, reason: value, destinationStore: "" };
      }
      return {
        ...prev,
        [name]: name === "quantity" ? (parseFloat(value) || 0) : value
      };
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

    if (canPickStore && !storeIdForRequest) {
      setError("Please select a store");
      setLoading(false);
      return;
    }

    if (formData.reason === EXPORT_REASON.TO_STORE && !formData.destinationStore) {
      setError("Please select the destination store");
      setLoading(false);
      return;
    }

    if (mode !== "create" && !formData.exportDate) {
      setError("Please choose the export date");
      setLoading(false);
      return;
    }

    if (availableStock !== null && formData.quantity > availableStock) {
      setError(`Insufficient stock. Available: ${availableStock} ${selectedItem.unit}`);
      setLoading(false);
      return;
    }

    try {
      const submitData = {
        storageItemId: formData.storageItemId,
        quantity: formData.quantity,
        reason: formData.reason,
        destinationStore: formData.reason === EXPORT_REASON.TO_STORE ? formData.destinationStore : undefined,
        ...(formData.exportDate ? { exportDate: fromDateInputValue(formData.exportDate) } : {}),
      };

      const result = mode === "create"
        ? await createStorageExport(
            storeIdForRequest ? { ...submitData, storeId: storeIdForRequest } : submitData
          ).unwrap()
        : await updateStorageExport({ id: exportRecord._id, ...submitData }).unwrap();

      if (mode === "create") {
        setFormData(initialFormData);
        setError("");
        enqueueSnackbar("Export created successfully!", { variant: "success" });
      } else {
        enqueueSnackbar("Export updated successfully!", { variant: "success" });
      }
      onSuccess?.(result);
      onClose();
    } catch (err) {
      const errorMsg = err?.data || err.message || `Failed to ${mode} export`;
      setError(errorMsg);
      enqueueSnackbar(errorMsg, { variant: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={mode === "create" ? "Create Export" : "Edit Export"}
      size="lg"
      bodyClassName="p-4 sm:p-6"
    >
      {error && (
        <div className="mb-4 rounded-lg border border-red-500 bg-red-500/20 p-4 text-red-400">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
          {canPickStore && mode === "create" ? (
            <div>
              <label className="block text-[#ababab] text-sm mb-2">
                <MdStore className="inline mr-1" size={16} />
                Store <span className="text-red-500">*</span>
              </label>
              <div className="rounded-lg p-3 px-4 bg-[#1f1f1f] border border-[#343434] focus-within:border-brand">
                <select
                  value={pickedStoreId}
                  onChange={handleStorePick}
                  required
                  className="bg-transparent w-full text-white focus:outline-none"
                >
                  {storeOptions.map((entry) => (
                    <option key={entry._id} value={entry._id} className="bg-[#1f1f1f]">
                      {entry.name}{entry.code ? ` (${entry.code})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : null}
          {/* Storage Item Selection */}
          <div>
            <label className="block text-[#ababab] text-sm mb-2">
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
              <div className="mt-2 p-3 bg-[#1a1a1a] rounded-lg border border-[#343434]">
                <div className="flex items-center gap-2 text-sm">
                  <MdInfo className="text-brand" size={16} />
                  <span className="text-[#ababab]">
                    Current stock: <span className="text-[#f5f5f5] font-semibold">
                      {selectedItem.currentStock} {selectedItem.unit}
                    </span>
                  </span>
                </div>
                {selectedItem.currentStock <= selectedItem.minStock && (
                  <div className="mt-2 text-xs text-yellow-400">
                    ⚠️ Low stock alert! Current stock is at or below minimum ({selectedItem.minStock} {selectedItem.unit})
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Quantity */}
          <div>
            <label className="block text-[#ababab] text-sm mb-2">
              Quantity <span className="text-red-500">*</span>
            </label>
            <div className="flex items-center rounded-lg p-3 px-4 bg-[#1f1f1f] border border-[#343434] focus-within:border-brand">
              <input
                type="number"
                name="quantity"
                value={formData.quantity}
                onChange={handleInputChange}
                required
                min="0"
                step="0.01"
                max={availableStock ?? undefined}
                className="bg-transparent flex-1 text-white focus:outline-none"
                placeholder="0"
              />
              {selectedItem && (
                <span className="text-[#ababab] ml-2">{selectedItem.unit}</span>
              )}
            </div>
            {selectedItem && formData.quantity > 0 && (
              <p className="text-[#ababab] text-xs mt-1">
                Remaining stock after export: {Math.max(0, (availableStock ?? 0) - formData.quantity)} {selectedItem.unit}
              </p>
            )}
          </div>

          {mode !== "create" && (
            <div>
              <label className="block text-[#ababab] text-sm mb-2">
                Export date <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center rounded-lg p-3 px-4 bg-[#1f1f1f] border border-[#343434] focus-within:border-brand">
                <input
                  type="date"
                  name="exportDate"
                  value={formData.exportDate || ""}
                  onChange={handleInputChange}
                  required
                  className="bg-transparent flex-1 text-white focus:outline-none [color-scheme:dark]"
                />
              </div>
            </div>
          )}

          {/* Reason */}
          <div>
            <label className="block text-[#ababab] text-sm mb-2">
              Reason <span className="text-red-500">*</span>
            </label>
            <div className="space-y-2" role="radiogroup" aria-label="Reason">
              {EXPORT_REASONS.map(({ value, label }) => {
                const selected = formData.reason === value;
                return (
                  <label
                    key={value}
                    className={`flex items-center gap-3 rounded-lg px-4 py-3 border cursor-pointer ${
                      selected ? "border-brand bg-[#262626]" : "border-[#343434] bg-[#1f1f1f]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="reason"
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
          </div>

          {isToStore && (
            <RelatedStoreSelect
              name="destinationStore"
              value={formData.destinationStore}
              onChange={handleInputChange}
              stores={otherStores}
              label="Destination Store"
              placeholder="No other stores"
              variant="radio"
            />
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-4 pt-6 border-t border-[#343434]">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2 bg-[#1a1a1a] text-[#f5f5f5] rounded-lg hover:bg-[#343434] transition-colors flex items-center gap-2"
            >
              <MdCancel /> Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !formData.storageItemId || !formData.quantity || (isToStore && !formData.destinationStore) || (mode !== "create" && !formData.exportDate) || (availableStock !== null && formData.quantity > availableStock)}
              className="px-6 py-2 bg-brand text-[#f5f5f5] rounded-lg hover:bg-brand-hover transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed font-semibold"
            >
              <MdSave />
              {loading ? "Saving..." : mode === "create" ? "Create Export" : "Update Export"}
            </button>
          </div>
        </form>
    </BottomSheet>
  );
};

ExportModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  mode: PropTypes.oneOf(["create", "edit"]),
  exportRecord: PropTypes.object,
  onSuccess: PropTypes.func,
  storeOptions: PropTypes.arrayOf(PropTypes.object),
};

export default ExportModal;
