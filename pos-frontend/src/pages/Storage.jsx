import { useState, useEffect, useMemo, memo, useCallback } from "react";
import { useSelector } from "react-redux";
import { skipToken } from "@reduxjs/toolkit/query/react";
import PropTypes from "prop-types";
import { IoMdAdd } from "react-icons/io";
import { MdInput, MdOutput, MdSettings, MdBusiness, MdInventory, MdToday, MdDateRange, MdCalendarMonth, MdFilterList, MdSearch, MdSwapHoriz, MdFileDownload, MdCompareArrows } from "react-icons/md";
import {
  useGetStorageItemsQuery,
  useGetStorageImportsQuery,
  useGetStorageExportsQuery,
  useLazyGetStorageImportsQuery,
  useLazyGetStorageExportsQuery,
  useCancelStorageImportMutation,
  useCancelStorageExportMutation,
} from "../redux/api/endpoints";
import { unwrapList } from "../redux/api/queryResult";
import ImportModal from "../components/storage/ImportModal";
import ExportModal from "../components/storage/ExportModal";
import DateFilterBar from "../components/shared/DateFilterBar";
import FullScreenLoader from "../components/shared/FullScreenLoader";
import FeaturePageHeader from "../components/shared/FeaturePageHeader";
import LoadingState from "../components/shared/LoadingState";
import EmptyState from "../components/shared/EmptyState";
import ErrorBanner from "../components/shared/ErrorBanner";
import HeaderActionButton from "../components/shared/HeaderActionButton";
import FilterToggleButton from "../components/shared/FilterToggleButton";
import RecordStatusBadge from "../components/shared/RecordStatusBadge";
import { useNavigate } from "react-router-dom";
import StorageStockCard from "../components/v2/StorageStockCard";
import { useV2Ui } from "../hooks/useV2Ui";
import { getStoredUser } from "../utils/auth";
import { ROUTES } from "../constants";
import { canManageStore } from "@/constants/roles";
import { logger } from "../utils/logger";
import {
  exportStorageExportsXls,
  exportStorageImportsXls,
  exportStorageStockXls,
} from "../utils/storageXlsExport";
import {
  IMPORT_SOURCE,
  IMPORT_SOURCE_LABEL,
  EXPORT_REASON,
  EXPORT_REASON_LABEL,
  STORAGE_RECORD_STATUS,
} from "@/constants/storage";
import { cn } from "@/shared/lib/cn";
import { formatCalendarDay, formatInstant, getDateRangeByPeriod } from "@/shared/lib/date";
import { useConfirm } from "@/shared/hooks/useConfirm";
import { useNotify } from "@/shared/hooks/useNotify";

const XLS_PAGE_SIZE = 200;

const fetchAllQueryPages = async (trigger, baseParams) => {
  const all = [];
  let page = 1;
  let pages = 1;

  while (page <= pages) {
    const result = await trigger({
      ...baseParams,
      page,
      limit: XLS_PAGE_SIZE,
    }).unwrap();
    const items = unwrapList(result);
    all.push(...items);
    pages = result?.pagination?.pages || 1;
    if (items.length === 0) break;
    page += 1;
  }

  return all;
};

const thClass = "px-4 py-3 text-left text-xs font-medium text-content-muted uppercase tracking-wider";
const tdClass = "px-4 py-3 text-sm text-content whitespace-nowrap";

const EditButton = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="px-3 py-1 text-xs bg-surface-input text-content hover:bg-line border border-line rounded transition-colors"
  >
    Edit
  </button>
);
EditButton.propTypes = { onClick: PropTypes.func.isRequired };

const CancelButton = ({ onClick }) => (
  <button
    onClick={onClick}
    className="px-3 py-1 text-xs bg-red-900/30 text-red-400 hover:bg-red-900/50 border border-red-800 rounded transition-colors"
  >
    Cancel
  </button>
);
CancelButton.propTypes = { onClick: PropTypes.func.isRequired };

const ImportList = memo(({ imports, loading, onCancel }) => {
  if (loading) return <LoadingState message="Loading imports..." />;
  if (imports.length === 0) return <EmptyState icon={MdInput} message="No imports found" />;

  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[820px]">
        <thead className="bg-surface-input">
          <tr>
            <th className={`${thClass} sticky left-0 bg-surface-input z-[1]`}>Item</th>
            <th className={thClass}>Qty</th>
            <th className={thClass}>Unit Cost</th>
            <th className={thClass}>Total</th>
            <th className={thClass}>Source</th>
            <th className={thClass}>Supplier</th>
            <th className={thClass}>Imported By</th>
            <th className={thClass}>Date</th>
            <th className={thClass}>Status</th>
            <th className={`${thClass} text-right`}>Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {imports.map((r) => (
            <tr key={r._id} className="bg-surface-raised hover:bg-surface-input transition-colors">
              <td className={`${tdClass} sticky left-0 bg-surface-raised z-[1] shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)]`}>
                <span className="font-medium">{r.storageItemId?.name || "N/A"}</span>
              </td>
              <td className={tdClass}>{r.quantity} {r.unit}</td>
              <td className={tdClass}>{r.unitCost?.toLocaleString("vi-VN")}</td>
              <td className={cn(tdClass, "text-brand font-semibold")}>{r.totalCost?.toLocaleString("vi-VN")}</td>
              <td className={tdClass}>{IMPORT_SOURCE_LABEL[r.source] || r.source || "Supplier"}</td>
              <td className={tdClass}>{r.supplierName || "—"}</td>
              <td className={tdClass}>{r.importedBy?.userName || r.importedBy?.userId?.name || "N/A"}</td>
              <td className={tdClass}>{formatInstant(r.importDate, "numeric")}</td>
              <td className={tdClass}><RecordStatusBadge status={r.status} /></td>
              <td className={`${tdClass} text-right`}>
                {r.status !== STORAGE_RECORD_STATUS.CANCELLED && <CancelButton onClick={() => onCancel(r._id)} />}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
ImportList.displayName = "ImportList";
ImportList.propTypes = {
  imports: PropTypes.arrayOf(PropTypes.object).isRequired,
  loading: PropTypes.bool.isRequired,
  onCancel: PropTypes.func.isRequired,
};

const ExportList = memo(({ exports, loading, onCancel, onEdit }) => {
  if (loading) return <LoadingState message="Loading exports..." />;
  if (exports.length === 0) return <EmptyState icon={MdOutput} message="No exports found" />;

  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[700px]">
        <thead className="bg-surface-input">
          <tr>
            <th className={`${thClass} sticky left-0 bg-surface-input z-[1]`}>Item</th>
            <th className={thClass}>Qty</th>
            <th className={thClass}>Reason</th>
            <th className={thClass}>Exported By</th>
            <th className={thClass}>Date</th>
            <th className={thClass}>Status</th>
            <th className={`${thClass} text-right`}>Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {exports.map((r) => (
            <tr key={r._id} className="bg-surface-raised hover:bg-surface-input transition-colors">
              <td className={`${tdClass} sticky left-0 bg-surface-raised z-[1] shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)]`}>
                <span className="font-medium">{r.storageItemId?.name || "N/A"}</span>
              </td>
              <td className={tdClass}>{r.quantity} {r.unit}</td>
              <td className={tdClass}>{EXPORT_REASON_LABEL[r.reason] || r.reason || "N/A"}</td>
              <td className={tdClass}>{r.exportedBy?.userName || "N/A"}</td>
              <td className={tdClass}>{formatInstant(r.exportDate, "numeric")}</td>
              <td className={tdClass}><RecordStatusBadge status={r.status} /></td>
              <td className={`${tdClass} text-right`}>
                {r.status !== STORAGE_RECORD_STATUS.CANCELLED && (
                  <div className="flex justify-end gap-2">
                    <EditButton onClick={() => onEdit(r)} />
                    <CancelButton onClick={() => onCancel(r._id)} />
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
ExportList.displayName = "ExportList";
ExportList.propTypes = {
  exports: PropTypes.arrayOf(PropTypes.object).isRequired,
  loading: PropTypes.bool.isRequired,
  onCancel: PropTypes.func.isRequired,
  onEdit: PropTypes.func.isRequired,
};

const TransferList = memo(({ rows, loading }) => {
  if (loading) return <LoadingState message="Loading transfers..." />;
  if (rows.length === 0) return <EmptyState icon={MdSwapHoriz} message="No store-to-store transfers found" />;

  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[760px]">
        <thead className="bg-surface-input">
          <tr>
            <th className={`${thClass} sticky left-0 bg-surface-input z-[1]`}>Item</th>
            <th className={thClass}>Direction</th>
            <th className={thClass}>Qty</th>
            <th className={thClass}>From</th>
            <th className={thClass}>To</th>
            <th className={thClass}>By</th>
            <th className={thClass}>Date</th>
            <th className={thClass}>Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.id} className="bg-surface-raised hover:bg-surface-input transition-colors">
              <td className={`${tdClass} sticky left-0 bg-surface-raised z-[1] shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)]`}>
                <span className="font-medium">{r.itemName}</span>
              </td>
              <td className={tdClass}>
                <span className={r.direction === "out" ? "text-orange-400" : "text-green-400"}>
                  {r.direction === "out" ? "Out" : "In"}
                </span>
              </td>
              <td className={tdClass}>{r.quantity} {r.unit}</td>
              <td className={tdClass}>{r.fromStore}</td>
              <td className={tdClass}>{r.toStore}</td>
              <td className={tdClass}>{r.by}</td>
              <td className={tdClass}>{formatInstant(r.date, "numeric")}</td>
              <td className={tdClass}><RecordStatusBadge status={r.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
TransferList.displayName = "TransferList";
TransferList.propTypes = {
  rows: PropTypes.arrayOf(PropTypes.object).isRequired,
  loading: PropTypes.bool.isRequired,
};

const StockList = memo(({ items, loading, searchQuery = "" }) => {
  if (loading) return <LoadingState message="Loading stock..." />;

  const activeItems = items.filter((item) => item.isActive);
  if (activeItems.length === 0) {
    return (
      <EmptyState
        icon={MdInventory}
        message={searchQuery.trim() ? "No items match your search" : "No items in storage"}
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[420px]">
        <thead className="bg-surface-input">
          <tr>
            <th className={`${thClass} sticky left-0 bg-surface-input z-[1]`}>Item</th>
            <th className={thClass}>Current Stock</th>
            <th className={thClass}>Avg Cost</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {activeItems.map((item) => {
            const isOut = item.currentStock === 0;
            const isLow = !isOut && item.currentStock <= item.minStock;
            return (
              <tr
                key={item._id}
                className={`transition-colors ${
                  isOut
                    ? "bg-red-950/20 hover:bg-red-950/30"
                    : isLow
                    ? "bg-yellow-950/15 hover:bg-yellow-950/25"
                    : "bg-surface-raised hover:bg-surface-input"
                }`}
              >
                <td className={`${tdClass} sticky left-0 z-[1] shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)] ${
                  isOut ? "bg-red-950/20" : isLow ? "bg-yellow-950/15" : "bg-surface-raised"
                }`}>
                  <span className="font-medium">{item.name}</span>
                </td>
                <td className={tdClass}>
                  <span className={`font-bold ${isOut ? "text-red-400" : isLow ? "text-yellow-400" : "text-green-400"}`}>
                    {item.currentStock}
                  </span>
                  {item.unit ? (
                    <span className="ml-1 text-content-muted">{item.unit}</span>
                  ) : null}
                </td>
                <td className={tdClass}>
                  {(item.averageCost ?? 0).toLocaleString("vi-VN")}
                  <span className="ml-1 text-content-muted text-xs">
                    VND{item.unit ? `/${item.unit}` : ""}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
});
StockList.displayName = "StockList";
StockList.propTypes = {
  items: PropTypes.arrayOf(PropTypes.object).isRequired,
  loading: PropTypes.bool.isRequired,
  searchQuery: PropTypes.string,
};

const StockCardList = memo(({ items, loading, searchQuery = "" }) => {
  if (loading) return <LoadingState message="Loading stock..." />;

  const activeItems = items.filter((item) => item.isActive);
  if (activeItems.length === 0) {
    return (
      <EmptyState
        icon={MdInventory}
        message={searchQuery.trim() ? "No items match your search" : "No items in storage"}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {activeItems.map((item) => (
        <StorageStockCard key={item._id} item={item} />
      ))}
    </div>
  );
});
StockCardList.displayName = "StockCardList";
StockCardList.propTypes = {
  items: PropTypes.arrayOf(PropTypes.object).isRequired,
  loading: PropTypes.bool.isRequired,
  searchQuery: PropTypes.string,
};

const StorageMobileFab = ({ activeTab, onImport, onExport }) => (
  <div
    className="fixed bottom-24 right-4 z-30 flex flex-col items-end gap-2 md:hidden"
    style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
  >
    {activeTab === "stock" ? (
      <>
        <button
          type="button"
          onClick={onImport}
          className="flex min-h-[48px] items-center gap-2 rounded-full bg-surface-input px-4 py-2 text-sm font-semibold text-content shadow-lg border border-line"
        >
          <MdInput size={18} />
          Import
        </button>
        <button
          type="button"
          onClick={onExport}
          className="flex min-h-[48px] items-center gap-2 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-content shadow-lg"
        >
          <MdOutput size={18} />
          Export
        </button>
      </>
    ) : (
      <button
        type="button"
        onClick={activeTab === "imports" ? onImport : onExport}
        className="flex min-h-[48px] items-center gap-2 rounded-full bg-brand px-5 py-3 text-sm font-semibold text-content shadow-lg"
      >
        <IoMdAdd size={20} />
        New {activeTab === "imports" ? "Import" : "Export"}
      </button>
    )}
  </div>
);
StorageMobileFab.propTypes = {
  activeTab: PropTypes.string.isRequired,
  onImport: PropTypes.func.isRequired,
  onExport: PropTypes.func.isRequired,
};

const Storage = () => {
  const notify = useNotify();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const { v2UiEnabled } = useV2Ui();
  const user = getStoredUser();
  const isAdmin = canManageStore(user?.role);
  const { activeStore } = useSelector((state) => state.store);

  const [activeTab, setActiveTab] = useState("stock");
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [editingImport, setEditingImport] = useState(null);
  const [editingExport, setEditingExport] = useState(null);
  const [dateFilter, setDateFilter] = useState("week");
  const [customDateRange, setCustomDateRange] = useState({ startDate: "", endDate: "" });
  const [showDateFilter, setShowDateFilter] = useState(true);
  const [stockSearchInput, setStockSearchInput] = useState("");
  const [debouncedStockSearch, setDebouncedStockSearch] = useState("");
  const [isExportingXls, setIsExportingXls] = useState(false);

  const dateFilterOptions = useMemo(() => [
    { value: "today", label: "Today", icon: <MdToday /> },
    { value: "week", label: "This Week", icon: <MdDateRange /> },
    { value: "month", label: "This Month", icon: <MdCalendarMonth /> },
    { value: "custom", label: "Custom", icon: <MdDateRange /> },
  ], []);

  const dateParams = useMemo(() => {
    if (dateFilter === "custom") {
      if (!customDateRange.startDate || !customDateRange.endDate) return null;
      return {
        startDate: customDateRange.startDate,
        endDate: customDateRange.endDate,
      };
    }

    const periodMap = {
      today: "today",
      week: "thisWeek",
      month: "thisMonth",
    };
    const { start, end } = getDateRangeByPeriod(periodMap[dateFilter] || "today");
    return { startDate: start, endDate: end };
  }, [dateFilter, customDateRange]);

  const activeDateLabel = useMemo(() => {
    if (!dateParams) return "Select dates";
    if (dateParams.startDate === dateParams.endDate) {
      return formatCalendarDay(dateParams.startDate, "numeric");
    }
    return `${formatCalendarDay(dateParams.startDate, "numeric")} – ${formatCalendarDay(dateParams.endDate, "numeric")}`;
  }, [dateParams]);

  const { data: itemsResult, isLoading: storageItemsLoading, error: storageItemsError } =
    useGetStorageItemsQuery({ isActive: true });
  const storageItems = unwrapList(itemsResult);

  const importQueryArg = !dateParams
    ? skipToken
    : activeTab === "imports"
      ? dateParams
      : activeTab === "transfers"
        ? { ...dateParams, source: IMPORT_SOURCE.FROM_STORE, limit: 200 }
        : skipToken;
  const exportQueryArg = !dateParams
    ? skipToken
    : activeTab === "exports"
      ? dateParams
      : activeTab === "transfers"
        ? { ...dateParams, reason: EXPORT_REASON.TO_STORE, limit: 200 }
        : skipToken;

  const { data: importsResult, isLoading: importsLoading, error: importsError } =
    useGetStorageImportsQuery(importQueryArg);
  const { data: exportsResult, isLoading: exportsLoading, error: exportsError } =
    useGetStorageExportsQuery(exportQueryArg);
  const imports = unwrapList(importsResult);
  const exports = unwrapList(exportsResult);
  const [cancelStorageImport] = useCancelStorageImportMutation();
  const [cancelStorageExport] = useCancelStorageExportMutation();
  const [triggerGetStorageImports] = useLazyGetStorageImportsQuery();
  const [triggerGetStorageExports] = useLazyGetStorageExportsQuery();

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedStockSearch(stockSearchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [stockSearchInput]);

  const filteredStockItems = useMemo(() => {
    const query = debouncedStockSearch.toLowerCase();
    if (!query) return storageItems;
    return storageItems.filter((item) => {
      const name = (item.name || "").toLowerCase();
      const code = (item.code || "").toLowerCase();
      return name.includes(query) || code.includes(query);
    });
  }, [storageItems, debouncedStockSearch]);

  const transferRows = useMemo(() => {
    const incoming = imports
      .filter((r) => r.source === IMPORT_SOURCE.FROM_STORE)
      .map((r) => ({
        id: `in-${r._id}`,
        direction: "in",
        itemName: r.storageItemId?.name || "N/A",
        quantity: r.quantity,
        unit: r.unit,
        fromStore: r.sourceStoreName || "—",
        toStore: activeStore?.name || "This store",
        date: r.importDate,
        by: r.importedBy?.userName || "N/A",
        status: r.status,
      }));

    const outgoing = exports
      .filter((r) => r.reason === EXPORT_REASON.TO_STORE)
      .map((r) => ({
        id: `out-${r._id}`,
        direction: "out",
        itemName: r.storageItemId?.name || "N/A",
        quantity: r.quantity,
        unit: r.unit,
        fromStore: activeStore?.name || "This store",
        toStore: r.destinationStoreName || "—",
        date: r.exportDate,
        by: r.exportedBy?.userName || "N/A",
        status: r.status,
      }));

    return [...incoming, ...outgoing].sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [imports, exports, activeStore]);

  const transfersLoading = importsLoading || exportsLoading;
  const transfersError = importsError || exportsError;

  const handleCreateImport = useCallback(() => { setEditingImport(null); setIsImportModalOpen(true); }, []);
  const handleCreateExport = useCallback(() => { setEditingExport(null); setIsExportModalOpen(true); }, []);
  const handleEditExport = useCallback((record) => { setEditingExport(record); setIsExportModalOpen(true); }, []);

  const handleTabChange = useCallback((tab) => {
    setActiveTab(tab);
    if (tab === "imports" || tab === "exports" || tab === "transfers") setShowDateFilter(true);
  }, []);

  const handleDateFilterChange = useCallback((value) => {
    setDateFilter(value);
    if (value !== "custom") setCustomDateRange({ startDate: "", endDate: "" });
  }, []);

  const handleCustomDateChange = useCallback((field, value) => {
    setCustomDateRange((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleCancelImport = useCallback(async (id) => {
    const confirmed = await confirm({
      title: "Cancel import",
      message: "Are you sure you want to cancel this import?",
      confirmText: "Cancel import",
      cancelText: "Keep import",
      tone: "danger",
    });
    if (!confirmed) return;
    try {
      await cancelStorageImport(id).unwrap();
      notify.success("Import cancelled successfully!");
    } catch (err) {
      logger.error("Error cancelling import:", err);
      notify.error(err, "Failed to cancel import");
    }
  }, [cancelStorageImport, confirm, notify]);

  const handleCancelExport = useCallback(async (id) => {
    const confirmed = await confirm({
      title: "Cancel export",
      message: "Are you sure you want to cancel this export?",
      confirmText: "Cancel export",
      cancelText: "Keep export",
      tone: "danger",
    });
    if (!confirmed) return;
    try {
      await cancelStorageExport(id).unwrap();
      notify.success("Export cancelled successfully!");
    } catch (err) {
      logger.error("Error cancelling export:", err);
      notify.error(err, "Failed to cancel export");
    }
  }, [cancelStorageExport, confirm, notify]);

  const handleModalSuccess = useCallback(() => {}, []);

  const storeName = activeStore?.name || "store";
  const canExportXls = activeTab !== "transfers"
    && (activeTab === "stock" || Boolean(dateParams))
    && !isExportingXls;

  const handleExportXls = useCallback(async () => {
    if (activeTab === "transfers") return;

    try {
      setIsExportingXls(true);

      if (activeTab === "stock") {
        const items = filteredStockItems.filter((item) => item.isActive);
        if (items.length === 0) {
          notify.info("No stock items to export");
          return;
        }
        exportStorageStockXls({ items, storeName });
        notify.success(`Exported ${items.length} stock items`);
        return;
      }

      if (!dateParams) {
        notify.info("Select both start and end dates to export");
        return;
      }

      if (activeTab === "imports") {
        const allImports = await fetchAllQueryPages(triggerGetStorageImports, dateParams);
        if (allImports.length === 0) {
          notify.info("No imports to export");
          return;
        }
        exportStorageImportsXls({
          imports: allImports,
          storeName,
          startDate: dateParams.startDate,
          endDate: dateParams.endDate,
        });
        notify.success(`Exported ${allImports.length} imports`);
        return;
      }

      if (activeTab === "exports") {
        const allExports = await fetchAllQueryPages(triggerGetStorageExports, dateParams);
        if (allExports.length === 0) {
          notify.info("No exports to export");
          return;
        }
        exportStorageExportsXls({
          exports: allExports,
          storeName,
          startDate: dateParams.startDate,
          endDate: dateParams.endDate,
        });
        notify.success(`Exported ${allExports.length} exports`);
      }
    } catch (err) {
      logger.error("Error exporting storage XLS:", err);
      notify.error(err, "Failed to export XLS");
    } finally {
      setIsExportingXls(false);
    }
  }, [
    activeTab,
    dateParams,
    filteredStockItems,
    notify,
    storeName,
    triggerGetStorageExports,
    triggerGetStorageImports,
  ]);

  if (storageItemsLoading && storageItems.length === 0 && activeTab === "stock") return <FullScreenLoader />;
  if (importsLoading && imports.length === 0 && activeTab === "imports") return <FullScreenLoader />;
  if (exportsLoading && exports.length === 0 && activeTab === "exports") return <FullScreenLoader />;
  if (transfersLoading && transferRows.length === 0 && activeTab === "transfers") return <FullScreenLoader />;

  return (
    <div className="min-h-screen bg-surface pb-20 overflow-x-hidden">
      <FeaturePageHeader
        title="Storage Management"
        subtitle="Manage imports and exports"
        tabs={[
          { id: "stock", label: "Stock", icon: MdInventory },
          { id: "imports", label: "Imports", icon: MdInput },
          { id: "exports", label: "Exports", icon: MdOutput },
          { id: "transfers", label: "Transfers", icon: MdSwapHoriz },
        ]}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        actions={
          <>
            {activeTab !== "stock" ? (
              <FilterToggleButton
                active={showDateFilter}
                onClick={() => setShowDateFilter((prev) => !prev)}
                icon={<MdFilterList size={16} />}
                label="Date"
                hideLabelOnMobile
              />
            ) : null}
            {activeTab !== "transfers" ? (
              <HeaderActionButton
                variant="secondary"
                icon={<MdFileDownload size={16} />}
                onClick={handleExportXls}
                disabled={!canExportXls}
                className="disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isExportingXls ? "Exporting..." : "Export XLS"}
              </HeaderActionButton>
            ) : null}
            {isAdmin ? (
              <>
                <HeaderActionButton
                  variant="secondary"
                  icon={<MdSettings size={16} />}
                  onClick={() => navigate("/storage/items")}
                >
                  Items
                </HeaderActionButton>
                <HeaderActionButton
                  variant="secondary"
                  icon={<MdBusiness size={16} />}
                  onClick={() => navigate("/storage/suppliers")}
                >
                  Suppliers
                </HeaderActionButton>
                <HeaderActionButton
                  variant="secondary"
                  icon={<MdCompareArrows size={16} />}
                  onClick={() => navigate(ROUTES.STORAGE_OVERVIEW)}
                >
                  Overview
                </HeaderActionButton>
              </>
            ) : null}
            {activeTab === "imports" || activeTab === "exports" ? (
              <HeaderActionButton
                variant="primary"
                icon={<IoMdAdd size={18} />}
                onClick={activeTab === "imports" ? handleCreateImport : handleCreateExport}
              >
                New {activeTab === "imports" ? "Import" : "Export"}
              </HeaderActionButton>
            ) : null}
          </>
        }
      >
        {activeTab === "stock" ? (
          <div className="relative max-w-md">
            <MdSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-content-muted" size={20} />
            <input
              type="search"
              placeholder="Search stock by name or code..."
              value={stockSearchInput}
              onChange={(e) => setStockSearchInput(e.target.value)}
              className="w-full rounded-lg border border-line bg-surface-input py-2 pl-10 pr-4 text-content placeholder-content-muted transition-colors focus:border-brand focus:outline-none"
              aria-label="Search stock by name or code"
            />
          </div>
        ) : null}
        {activeTab !== "stock" && showDateFilter ? (
          <div className="flex flex-col gap-2">
            <p className="text-xs text-content-muted">
              Showing {activeTab === "imports" ? "imports" : activeTab === "exports" ? "exports" : "transfers"} for{" "}
              <span className="font-medium text-content">{activeDateLabel}</span>
            </p>
            <DateFilterBar
              compact
              title=""
              description=""
              dateFilter={dateFilter}
              customDateRange={customDateRange}
              dateFilterOptions={dateFilterOptions}
              onFilterChange={handleDateFilterChange}
              onCustomDateChange={handleCustomDateChange}
            />
          </div>
        ) : null}
      </FeaturePageHeader>

      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6">

        {storageItemsError && activeTab === "stock" && <ErrorBanner message={storageItemsError?.data || "Failed to load stock"} />}
        {importsError && activeTab === "imports" && <ErrorBanner message={importsError?.data || "Failed to load imports"} />}
        {exportsError && activeTab === "exports" && <ErrorBanner message={exportsError?.data || "Failed to load exports"} />}
        {transfersError && activeTab === "transfers" && <ErrorBanner message={transfersError?.data || "Failed to load transfers"} />}

        {activeTab === "stock" && v2UiEnabled ? (
          <>
            <div className="md:hidden">
              <StockCardList
                items={filteredStockItems}
                loading={storageItemsLoading}
                searchQuery={debouncedStockSearch}
              />
            </div>
            <div className="hidden md:block">
              <StockList
                items={filteredStockItems}
                loading={storageItemsLoading}
                searchQuery={debouncedStockSearch}
              />
            </div>
          </>
        ) : null}
        {activeTab === "stock" && !v2UiEnabled ? (
          <StockList
            items={filteredStockItems}
            loading={storageItemsLoading}
            searchQuery={debouncedStockSearch}
          />
        ) : null}
        {activeTab === "imports" && dateParams && (
          <ImportList imports={imports} loading={importsLoading} onCancel={handleCancelImport} />
        )}
        {activeTab === "imports" && !dateParams && (
          <EmptyState icon={MdInput} message="Select both start and end dates to view imports" />
        )}
        {activeTab === "exports" && dateParams && (
          <ExportList exports={exports} loading={exportsLoading} onCancel={handleCancelExport} onEdit={handleEditExport} />
        )}
        {activeTab === "exports" && !dateParams && (
          <EmptyState icon={MdOutput} message="Select both start and end dates to view exports" />
        )}
        {activeTab === "transfers" && dateParams && (
          <TransferList rows={transferRows} loading={transfersLoading} />
        )}
        {activeTab === "transfers" && !dateParams && (
          <EmptyState icon={MdSwapHoriz} message="Select both start and end dates to view transfers" />
        )}

        {v2UiEnabled && activeTab !== "transfers" ? (
          <StorageMobileFab
            activeTab={activeTab}
            onImport={handleCreateImport}
            onExport={handleCreateExport}
          />
        ) : null}

        <ImportModal
          isOpen={isImportModalOpen}
          onClose={() => { setIsImportModalOpen(false); setEditingImport(null); }}
          mode={editingImport ? "edit" : "create"}
          importRecord={editingImport}
          onSuccess={handleModalSuccess}
        />
        <ExportModal
          isOpen={isExportModalOpen}
          onClose={() => { setIsExportModalOpen(false); setEditingExport(null); }}
          mode={editingExport ? "edit" : "create"}
          exportRecord={editingExport}
          onSuccess={handleModalSuccess}
        />
      </div>
    </div>
  );
};

export default Storage;
