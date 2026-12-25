import { useState, useEffect, useMemo } from "react";
import { useSelector } from "react-redux";
import { MdSave, MdCancel, MdInventory, MdCategory, MdScale, MdTrendingUp } from "react-icons/md";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import {
  useCreateStorageItemMutation,
  useUpdateStorageItemMutation,
  useGetAllStoresQuery,
  useGetMyStoresQuery,
  useGetStorageItemStoresQuery,
  usePatchStorageOverviewItemMutation,
} from "../../redux/api/endpoints";
import { unwrapList } from "../../redux/api/queryResult";
import PropTypes from "prop-types";
import { PACKAGING_UNITS } from "../../utils/recipeCost";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import {
  STORAGE_UNIT,
  STORAGE_UNIT_LABEL,
  CONTENT_UNIT,
  CONTENT_UNIT_LABEL,
} from "@/constants/storage";
import { toOptions } from "@/shared/lib/options";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";

const UNIT_OPTIONS = toOptions(STORAGE_UNIT_LABEL);
const CONTENT_UNIT_OPTIONS = toOptions(CONTENT_UNIT_LABEL);

const StorageItemModal = ({ 
  isOpen, 
  onClose, 
  mode = "create", 
  item = null, 
  onSuccess 
}) => {
  const notify = useNotify();
  const [createStorageItem] = useCreateStorageItemMutation();
  const [updateStorageItem] = useUpdateStorageItemMutation();
  const [patchStorageOverviewItem] = usePatchStorageOverviewItemMutation();
  const { activeStore } = useSelector((state) => state.store);
  const { isAdmin } = useAuthRole();
  const itemCode = mode !== "create" ? item?.code : undefined;
  const { data: allStoresResult, isLoading: allStoresLoading } = useGetAllStoresQuery(undefined, {
    skip: !isOpen || !isAdmin || mode !== "create",
  });
  const { data: myStoresResult, isLoading: myStoresLoading } = useGetMyStoresQuery(undefined, {
    skip: !isOpen || isAdmin || mode !== "create",
  });
  const { data: storeCopies, isLoading: copiesLoading } = useGetStorageItemStoresQuery(itemCode, {
    skip: !isOpen || !itemCode,
  });
  const availableStores = useMemo(() => {
    const list = unwrapList(isAdmin ? allStoresResult : myStoresResult);
    return list.filter((store) => store.isActive !== false);
  }, [allStoresResult, isAdmin, myStoresResult]);
  const storesLoading = mode === "create"
    ? (isAdmin ? allStoresLoading : myStoresLoading)
    : copiesLoading;
  const initialFormData = useMemo(() => ({
    name: "",
    code: "",
    description: "",
    category: "Ingredient",
    unit: STORAGE_UNIT.KG,
    minStock: 0,
    maxStock: 1000,
    averageCost: 0,
    lastPurchaseCost: 0,
    contentQuantity: 0,
    contentUnit: CONTENT_UNIT.ML,
    isActive: true
  }), []);

  const [formData, setFormData] = useState(initialFormData);
  const [storeRows, setStoreRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (item && mode !== "create") {
      setFormData({
        name: item.name || "",
        code: item.code || "",
        description: item.description || "",
        category: item.category || "Ingredient",
        unit: item.unit || STORAGE_UNIT.KG,
        minStock: item.minStock || 0,
        maxStock: item.maxStock || 1000,
        averageCost: item.averageCost || 0,
        lastPurchaseCost: item.lastPurchaseCost || 0,
        contentQuantity: item.contentQuantity || 0,
        contentUnit: item.contentUnit || CONTENT_UNIT.ML,
        isActive: item.isActive !== undefined ? item.isActive : true
      });
    } else if (mode === "create") {
      setFormData(initialFormData);
    }
  }, [item, mode, initialFormData]);

  useEffect(() => {
    if (!isOpen || mode !== "create" || availableStores.length === 0) return;
    setStoreRows(availableStores.map((store) => ({
      storeId: String(store._id),
      name: store.name,
      code: store.code || "",
      enabled: true,
      itemId: null,
      wasActive: false,
    })));
  }, [isOpen, mode, availableStores]);

  useEffect(() => {
    if (!isOpen || mode === "create" || !Array.isArray(storeCopies)) return;
    setStoreRows(storeCopies.map((row) => ({
      storeId: String(row.storeId),
      name: row.store?.name || "",
      code: row.store?.code || "",
      enabled: Boolean(row.exists && row.isActive),
      itemId: row.itemId || null,
      wasActive: Boolean(row.exists && row.isActive),
    })));
  }, [isOpen, mode, storeCopies]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => {
      const next = {
        ...prev,
        [name]: type === "checkbox" ? checked : (type === "number" ? parseFloat(value) || 0 : value)
      };

      if (name === "unit" && !PACKAGING_UNITS.includes(value)) {
        next.contentQuantity = 0;
        next.contentUnit = CONTENT_UNIT.ML;
      }

      return next;
    });
  };

  const isPackagingUnit = PACKAGING_UNITS.includes(formData.unit);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    // Validation
    if (!formData.name.trim()) {
      setError("Item name is required");
      setLoading(false);
      return;
    }

    if (!formData.code.trim()) {
      setError("Item code is required");
      setLoading(false);
      return;
    }

    if (formData.maxStock < formData.minStock) {
      setError("Max stock must be greater than or equal to min stock");
      setLoading(false);
      return;
    }

    if (isPackagingUnit && (!formData.contentQuantity || formData.contentQuantity <= 0)) {
      setError("Enter how much content is in each box/pack/bag (e.g. 1000 ml)");
      setLoading(false);
      return;
    }

    const enabledStoreIds = storeRows.filter((row) => row.enabled).map((row) => row.storeId);
    if (storeRows.length > 0 && enabledStoreIds.length === 0) {
      setError("Select at least one store");
      setLoading(false);
      return;
    }

    try {
      const submitData = { ...formData };
      const currentStoreId = String(activeStore?._id || "");
      const currentRow = storeRows.find((row) => row.storeId === currentStoreId);

      if (mode === "create") {
        submitData.storeIds = enabledStoreIds;
        submitData.isActive = true;
      } else if (currentRow) {
        submitData.isActive = currentRow.enabled;
      }

      if (!isPackagingUnit) {
        delete submitData.contentQuantity;
        delete submitData.contentUnit;
      }
      
      // Remove empty fields
      Object.keys(submitData).forEach(key => {
        if (submitData[key] === "" || submitData[key] === null) {
          delete submitData[key];
        }
      });

      const result = mode === "create"
        ? await createStorageItem(submitData).unwrap()
        : await updateStorageItem({ id: item._id, ...submitData }).unwrap();

      if (mode !== "create") {
        await Promise.all(storeRows.map(async (row) => {
          if (row.storeId === currentStoreId) return;
          if (row.enabled && !row.itemId) {
            await createStorageItem({
              name: submitData.name,
              code: submitData.code,
              description: submitData.description,
              category: submitData.category,
              unit: submitData.unit,
              minStock: submitData.minStock,
              maxStock: submitData.maxStock,
              contentQuantity: submitData.contentQuantity,
              contentUnit: submitData.contentUnit,
              isActive: true,
              storeIds: [row.storeId],
            }).unwrap();
            return;
          }
          if (row.itemId && row.enabled !== row.wasActive) {
            await patchStorageOverviewItem({ id: row.itemId, isActive: row.enabled }).unwrap();
          }
        }));
      }

      if (mode === "create") {
        setFormData(initialFormData);
        setError("");
        const storeCount = result?.meta?.storeCount || enabledStoreIds.length;
        notify.success(
          storeCount > 1
            ? `Storage item created in ${storeCount} stores`
            : "Storage item created successfully!"
        );
      } else {
        notify.success("Storage item updated successfully!");
      }
      onSuccess?.(result);
      onClose();
    } catch (err) {
      const errorMsg = getErrorMessage(err, `Failed to ${mode} storage item`);
      setError(errorMsg);
      notify.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const isViewMode = mode === "view";
  const titleText =
    mode === "create"
      ? "Add New Storage Item"
      : mode === "edit"
        ? "Edit Storage Item"
        : "View Storage Item";

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={titleText}
      size="xl"
      bodyClassName="p-4 sm:p-6"
    >
      {error && (
        <div className="mb-4 rounded-lg border border-red-500 bg-red-500/20 p-4 text-red-400">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-content border-b border-line pb-2 flex items-center gap-2">
              <MdInventory /> Basic Information
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-content-muted text-sm mb-2">
                  Item Name <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center rounded-lg p-3 px-4 bg-surface-raised border border-line focus-within:border-brand">
                  <MdInventory className="text-content-muted mr-2" size={18} />
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    disabled={isViewMode}
                    required
                    className="bg-transparent flex-1 text-white focus:outline-none disabled:opacity-50"
                    placeholder="Enter item name"
                  />
                </div>
              </div>

              <div>
                <label className="block text-content-muted text-sm mb-2">
                  Item Code <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center rounded-lg p-3 px-4 bg-surface-raised border border-line focus-within:border-brand">
                  <input
                    type="text"
                    name="code"
                    value={formData.code}
                    onChange={handleInputChange}
                    disabled={isViewMode}
                    required
                    className="bg-transparent flex-1 text-white focus:outline-none disabled:opacity-50 uppercase"
                    placeholder="ITEM-001"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-content-muted text-sm mb-2">
                  <MdCategory className="inline mr-1" size={16} />
                  Category
                </label>
                <div className="flex items-center rounded-lg p-3 px-4 bg-surface-raised border border-line focus-within:border-brand">
                  <input
                    type="text"
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    disabled={isViewMode}
                    className="bg-transparent flex-1 text-white focus:outline-none disabled:opacity-50"
                    placeholder="Ingredient"
                  />
                </div>
              </div>

              <div>
                <label className="block text-content-muted text-sm mb-2">
                  <MdScale className="inline mr-1" size={16} />
                  Unit <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center rounded-lg p-3 px-4 bg-surface-raised border border-line focus-within:border-brand">
                  <select
                    name="unit"
                    value={formData.unit}
                    onChange={handleInputChange}
                    disabled={isViewMode}
                    required
                    className="bg-transparent flex-1 text-white focus:outline-none disabled:opacity-50"
                  >
                    {UNIT_OPTIONS.map(({ value, label }) => (
                      <option key={value} value={value} className="bg-surface-raised">
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-content-muted text-sm mb-2">
                Description
              </label>
              <div className="rounded-lg p-3 px-4 bg-surface-raised border border-line focus-within:border-brand">
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  disabled={isViewMode}
                  rows="2"
                  className="bg-transparent flex-1 text-white focus:outline-none disabled:opacity-50 resize-none w-full"
                  placeholder="Item description"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-lg border border-line p-4">
            <p className="text-sm font-medium text-content">
              {isAdmin ? "Active by store" : "Active at your stores"}
            </p>
            <p className="text-xs text-content-muted">
              Uncheck a store to hide this item there. Checking a store that does not have it yet adds a copy with stock 0.
            </p>
            {storesLoading ? (
              <p className="text-xs text-content-muted">Loading stores...</p>
            ) : storeRows.length === 0 ? (
              <p className="text-xs text-content-muted">No active stores.</p>
            ) : (
              <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                {storeRows.map((row) => (
                  <div key={row.storeId} className="flex items-center justify-between gap-3 rounded-lg bg-surface-raised p-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-content">{row.name}</p>
                      {row.code ? <p className="text-xs text-content-muted">{row.code}</p> : null}
                    </div>
                    <label className="flex shrink-0 items-center gap-2 text-xs text-content-muted">
                      <input
                        type="checkbox"
                        checked={row.enabled}
                        disabled={isViewMode}
                        onChange={(event) => {
                          const enabled = event.target.checked;
                          setStoreRows((prev) => prev.map((entry) => (
                            entry.storeId === row.storeId ? { ...entry, enabled } : entry
                          )));
                        }}
                        className="h-4 w-4 rounded border-line bg-surface-input text-brand focus:ring-brand"
                      />
                      Active here
                    </label>
                  </div>
                ))}
              </div>
            )}
          </div>

          {isPackagingUnit && (
            <div className="space-y-4">
              <h3 className="text-lg font-medium text-content border-b border-line pb-2">
                Package content
              </h3>
              <p className="text-content-muted text-sm">
                Stock is counted in {formData.unit}, but recipes use smaller units.
                Example: import oat milk by box, 1 box = 1000 ml, recipe uses 100 ml.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-content-muted text-sm mb-2">
                    Content per {formData.unit} <span className="text-red-500">*</span>
                  </label>
                  <div className="flex items-center rounded-lg p-3 px-4 bg-surface-raised border border-line focus-within:border-brand">
                    <input
                      type="number"
                      name="contentQuantity"
                      value={formData.contentQuantity || ""}
                      onChange={handleInputChange}
                      disabled={isViewMode}
                      min="0"
                      step="0.01"
                      required={isPackagingUnit}
                      className="bg-transparent flex-1 text-white focus:outline-none disabled:opacity-50"
                      placeholder="1000"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-content-muted text-sm mb-2">
                    Content unit <span className="text-red-500">*</span>
                  </label>
                  <div className="flex items-center rounded-lg p-3 px-4 bg-surface-raised border border-line focus-within:border-brand">
                    <select
                      name="contentUnit"
                      value={formData.contentUnit}
                      onChange={handleInputChange}
                      disabled={isViewMode}
                      required={isPackagingUnit}
                      className="bg-transparent flex-1 text-white focus:outline-none disabled:opacity-50"
                    >
                      {CONTENT_UNIT_OPTIONS.map(({ value, label }) => (
                        <option key={value} value={value} className="bg-surface-raised">
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
              {formData.contentQuantity > 0 && formData.contentUnit && (
                <p className="text-brand text-sm">
                  1 {formData.unit} = {formData.contentQuantity} {formData.contentUnit}
                </p>
              )}
            </div>
          )}

          {/* Stock Levels */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-content border-b border-line pb-2 flex items-center gap-2">
              <MdTrendingUp /> Stock Levels
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-content-muted text-sm mb-2">
                  Min Stock
                </label>
                <div className="flex items-center rounded-lg p-3 px-4 bg-surface-raised border border-line focus-within:border-brand">
                  <input
                    type="number"
                    name="minStock"
                    value={formData.minStock}
                    onChange={handleInputChange}
                    disabled={isViewMode}
                    min="0"
                    step="0.01"
                    className="bg-transparent flex-1 text-white focus:outline-none disabled:opacity-50"
                    placeholder="0"
                  />
                </div>
              </div>

              <div>
                <label className="block text-content-muted text-sm mb-2">
                  Max Stock
                </label>
                <div className="flex items-center rounded-lg p-3 px-4 bg-surface-raised border border-line focus-within:border-brand">
                  <input
                    type="number"
                    name="maxStock"
                    value={formData.maxStock}
                    onChange={handleInputChange}
                    disabled={isViewMode}
                    min="0"
                    step="0.01"
                    className="bg-transparent flex-1 text-white focus:outline-none disabled:opacity-50"
                    placeholder="1000"
                  />
                </div>
              </div>

              <div>
                <label className="block text-content-muted text-sm mb-2">
                  Current Stock
                </label>
                <div className="flex items-center rounded-lg p-3 px-4 bg-surface-raised border border-line opacity-50">
                  <input
                    type="number"
                    value={item?.currentStock || 0}
                    disabled
                    className="bg-transparent flex-1 text-white focus:outline-none"
                    placeholder="0"
                  />
                </div>
                <p className="text-content-muted text-xs mt-1">Auto-updated on import/export</p>
              </div>
            </div>
          </div>

          {/* Cost Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-content border-b border-line pb-2 flex items-center gap-2">
              <MdTrendingUp /> Cost Information
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-content-muted text-sm mb-2">
                  Average Cost
                </label>
                <div className="flex items-center rounded-lg p-3 px-4 bg-surface-raised border border-line focus-within:border-brand">
                  <input
                    type="number"
                    name="averageCost"
                    value={formData.averageCost}
                    onChange={handleInputChange}
                    disabled={isViewMode}
                    min="0"
                    step="0.01"
                    className="bg-transparent flex-1 text-white focus:outline-none disabled:opacity-50"
                    placeholder="0"
                  />
                </div>
                <p className="text-content-muted text-xs mt-1">Auto-calculated on import</p>
              </div>

              <div>
                <label className="block text-content-muted text-sm mb-2">
                  Last Purchase Cost
                </label>
                <div className="flex items-center rounded-lg p-3 px-4 bg-surface-raised border border-line focus-within:border-brand">
                  <input
                    type="number"
                    name="lastPurchaseCost"
                    value={formData.lastPurchaseCost}
                    onChange={handleInputChange}
                    disabled={isViewMode}
                    min="0"
                    step="0.01"
                    className="bg-transparent flex-1 text-white focus:outline-none disabled:opacity-50"
                    placeholder="0"
                  />
                </div>
                <p className="text-content-muted text-xs mt-1">Updated on import</p>
              </div>
            </div>
          </div>

          {/* Actions */}
          {!isViewMode && (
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
                  || !formData.name.trim()
                  || !formData.code.trim()
                  || (storeRows.length > 0 && storeRows.every((row) => !row.enabled))
                }
                className="px-6 py-2 bg-brand text-content rounded-lg hover:bg-brand-hover transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed font-semibold"
              >
                <MdSave />
                {loading ? "Saving..." : mode === "create" ? "Create Item" : "Update Item"}
              </button>
            </div>
          )}
        </form>
    </BottomSheet>
  );
};

StorageItemModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  mode: PropTypes.oneOf(["create", "edit", "view"]),
  item: PropTypes.object,
  onSuccess: PropTypes.func
};

export default StorageItemModal;
