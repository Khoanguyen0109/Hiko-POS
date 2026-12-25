import { useState, useCallback, memo } from "react";
import PropTypes from "prop-types";
import { IoMdAdd, IoMdMedkit, IoMdTrash } from "react-icons/io";
import { MdInventory, MdToggleOn, MdToggleOff } from "react-icons/md";
import {
  useGetStorageItemsQuery,
  useDeleteStorageItemMutation,
  useUpdateStorageItemMutation,
} from "../redux/api/endpoints";
import { unwrapList } from "../redux/api/queryResult";
import StorageItemModal from "../components/storage/StorageItemModal";
import FullScreenLoader from "../components/shared/FullScreenLoader";
import FeaturePageHeader from "../components/shared/FeaturePageHeader";
import ErrorBanner from "../components/shared/ErrorBanner";
import EmptyState from "../components/shared/EmptyState";
import HeaderActionButton from "../components/shared/HeaderActionButton";
import { useConfirm } from "@/shared/hooks/useConfirm";
import { useEditedRecord } from "@/shared/hooks/useEditedRecord";
import { useNotify } from "@/shared/hooks/useNotify";

const thClass = "px-4 py-3 text-left text-xs font-medium text-content-muted uppercase tracking-wider";
const tdClass = "px-4 py-3 text-sm text-content whitespace-nowrap";

const FilterGroup = memo(({ options, value, onChange }) => (
  <div className="flex gap-1.5">
    {options.map((opt) => (
      <button
        key={opt.value}
        onClick={() => onChange(opt.value)}
        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
          value === opt.value
            ? "bg-brand text-content"
            : "bg-surface-raised text-content-muted border border-line hover:bg-surface-input"
        }`}
      >
        {opt.label}
      </button>
    ))}
  </div>
));
FilterGroup.displayName = "FilterGroup";
FilterGroup.propTypes = {
  options: PropTypes.arrayOf(PropTypes.shape({ value: PropTypes.string, label: PropTypes.string })).isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
};

const STOCK_OPTIONS = [
  { value: "all", label: "All Stock" },
  { value: "low", label: "Low Stock" },
  { value: "out", label: "Out of Stock" },
];

const STATUS_OPTIONS = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

const StorageItems = () => {
  const notify = useNotify();
  const confirm = useConfirm();
  const { data: itemsResult, isLoading: loading, error } = useGetStorageItemsQuery({ isActive: "all" });
  const storageItems = unwrapList(itemsResult);
  const [deleteStorageItem] = useDeleteStorageItemMutation();
  const [updateStorageItem] = useUpdateStorageItemMutation();

  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useEditedRecord(storageItems);
  const [filterStock, setFilterStock] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const handleAddItem = useCallback(() => {
    setEditingItem(null);
    setIsItemModalOpen(true);
  }, [setEditingItem]);

  const handleEditItem = useCallback((item) => {
    setEditingItem(item);
    setIsItemModalOpen(true);
  }, [setEditingItem]);

  const handleDeleteItem = useCallback(async (item) => {
    const confirmed = await confirm({
      title: "Delete storage item",
      message: `Are you sure you want to delete "${item.name}"? This action cannot be undone.`,
      confirmText: "Delete",
      tone: "danger",
    });
    if (!confirmed) return;
    try {
      await deleteStorageItem(item._id).unwrap();
      notify.success("Storage item deleted successfully!");
    } catch (err) {
      notify.error(err, "Failed to delete storage item");
    }
  }, [confirm, deleteStorageItem, notify]);

  const handleToggleStatus = useCallback(async (item) => {
    try {
      const result = await updateStorageItem({ id: item._id, isActive: !item.isActive }).unwrap();
      notify.success(`Item ${result.isActive ? "activated" : "deactivated"}!`);
    } catch (err) {
      notify.error(err, "Failed to update status");
    }
  }, [notify, updateStorageItem]);

  const handleCloseModal = useCallback(() => {
    setIsItemModalOpen(false);
    setEditingItem(null);
  }, [setEditingItem]);

  const filteredItems = storageItems.filter((item) => {
    if (filterStatus === "active" && !item.isActive) return false;
    if (filterStatus === "inactive" && item.isActive) return false;
    const q = searchQuery.toLowerCase();
    if (q && !item.name.toLowerCase().includes(q) && !(item.code || "").toLowerCase().includes(q)) return false;
    if (filterStock === "low" && item.currentStock > item.minStock) return false;
    if (filterStock === "out" && item.currentStock !== 0) return false;
    return true;
  });

  if (loading && storageItems.length === 0) return <FullScreenLoader />;

  return (
    <div className="min-h-screen bg-surface pb-20 overflow-x-hidden">
      <FeaturePageHeader
        title="Storage Items"
        subtitle="Manage your storage inventory items"
        actions={
          <HeaderActionButton
            variant="primary"
            icon={<IoMdAdd size={18} />}
            onClick={handleAddItem}
          >
            Add Item
          </HeaderActionButton>
        }
      />

      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6">
        {/* Filters */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            type="text"
            placeholder="Search by name or code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 px-4 py-2 bg-surface-raised border border-line rounded-lg text-content text-sm focus:outline-none focus:border-brand"
          />
          <FilterGroup options={STATUS_OPTIONS} value={filterStatus} onChange={setFilterStatus} />
          <FilterGroup options={STOCK_OPTIONS} value={filterStock} onChange={setFilterStock} />
        </div>

        {error ? <ErrorBanner message={error?.data || "Failed to load storage items"} /> : null}

        {/* Items Table */}
        {filteredItems.length === 0 ? (
          <EmptyState
            icon={MdInventory}
            message={
              searchQuery
                ? "No items match your search"
                : filterStatus === "inactive"
                ? "No inactive storage items"
                : filterStatus === "active"
                ? "No active storage items"
                : "No storage items found"
            }
            action={
              !searchQuery
                ? { label: "Add Your First Item", onClick: handleAddItem }
                : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[520px]">
              <thead className="bg-surface-input">
                <tr>
                  <th className={`${thClass} sticky left-0 bg-surface-input z-[1]`}>Item</th>
                  <th className={thClass}>Avg Cost</th>
                  <th className={`${thClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredItems.map((item) => {
                  const isLow = item.isActive && item.currentStock <= item.minStock;
                  const isOut = item.isActive && item.currentStock === 0;
                  const rowBg = !item.isActive
                    ? "bg-surface-input hover:bg-[#2e2e2e] border-l-4 border-l-[#555555] opacity-70"
                    : isOut
                    ? "bg-[#3b2222] hover:bg-[#4a2a2a] border-l-4 border-l-red-500"
                    : isLow
                    ? "bg-[#3b3520] hover:bg-[#4a4228] border-l-4 border-l-yellow-400"
                    : "bg-surface-raised hover:bg-surface-input";
                  const stickyBg = !item.isActive
                    ? "bg-surface-input"
                    : isOut
                    ? "bg-[#3b2222]"
                    : isLow
                    ? "bg-[#3b3520]"
                    : "bg-surface-raised";
                  return (
                    <tr key={item._id} className={`${rowBg} transition-colors`}>
                      <td className={`${tdClass} sticky left-0 ${stickyBg} z-[1] shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)]`}>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-brand-20 flex items-center justify-center flex-shrink-0">
                            <MdInventory size={16} className="text-brand" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-medium">{item.name}</p>
                              {!item.isActive ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-red-900/30 text-red-400 border border-red-800">
                                  Inactive
                                </span>
                              ) : null}
                            </div>
                            <p className="text-xs text-content-muted">{item.code}</p>
                          </div>
                        </div>
                      </td>
                      <td className={tdClass}>
                        {(item.averageCost ?? 0).toLocaleString("vi-VN")}
                        <span className="ml-1 text-content-muted text-xs">
                          VND{item.unit ? `/${item.unit}` : ""}
                        </span>
                      </td>
                      <td className={`${tdClass} text-right`}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleToggleStatus(item)}
                            className={`p-1.5 rounded transition-colors ${
                              item.isActive
                                ? "text-green-400 hover:bg-green-900/30"
                                : "text-red-400 hover:bg-red-900/30"
                            }`}
                            title={item.isActive ? "Deactivate" : "Activate"}
                          >
                            {item.isActive ? <MdToggleOn size={18} /> : <MdToggleOff size={18} />}
                          </button>
                          <button
                            onClick={() => handleEditItem(item)}
                            className="p-1.5 rounded text-blue-400 hover:bg-blue-900/30 transition-colors"
                            title="Edit"
                          >
                            <IoMdMedkit size={16} />
                          </button>
                          <button
                            onClick={() => handleDeleteItem(item)}
                            className="p-1.5 rounded text-red-400 hover:bg-red-900/30 transition-colors"
                            title="Delete"
                          >
                            <IoMdTrash size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <StorageItemModal
          isOpen={isItemModalOpen}
          onClose={handleCloseModal}
          mode={editingItem ? "edit" : "create"}
          item={editingItem}
        />
      </div>
    </div>
  );
};

export default StorageItems;
