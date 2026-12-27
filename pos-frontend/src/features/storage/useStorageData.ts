import { useCallback, useEffect, useMemo, useState } from "react";
import { skipToken } from "@reduxjs/toolkit/query/react";
import {
  useCancelStorageExportMutation,
  useCancelStorageImportMutation,
  useGetStorageExportsQuery,
  useGetStorageImportsQuery,
  useGetStorageItemsQuery,
} from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useAppSelector } from "@/redux/hooks";
import { EXPORT_REASON, IMPORT_SOURCE } from "@/constants/storage";
import { useConfirm } from "@/shared/hooks/useConfirm";
import { useEditedRecord } from "@/shared/hooks/useEditedRecord";
import { useNotify } from "@/shared/hooks/useNotify";
import { formatCalendarDay, getDateRangeByPeriod } from "@/shared/lib/date";
import type { CalendarDay } from "@/shared/lib/date";
import { logger } from "@/utils/logger";
import type { StorageExportListItem, StorageImportListItem, StorageItem } from "@/types/storage";
import type { TransferRow } from "./TransfersSection";
import { useStorageXlsExport } from "./useStorageXlsExport";

export type StorageTab = "stock" | "imports" | "exports" | "transfers";
export type DateFilterOption = "today" | "week" | "month" | "custom";

interface DateParams {
  startDate: CalendarDay;
  endDate: CalendarDay;
}

interface QueryError {
  data?: unknown;
}

export interface StorageData {
  activeTab: StorageTab;
  handleTabChange: (tab: StorageTab) => void;
  isImportModalOpen: boolean;
  isExportModalOpen: boolean;
  editingImport: StorageImportListItem | null;
  editingExport: StorageExportListItem | null;
  closeImportModal: () => void;
  closeExportModal: () => void;
  handleCreateImport: () => void;
  handleCreateExport: () => void;
  handleEditExport: (record: StorageExportListItem) => void;
  dateFilter: DateFilterOption;
  customDateRange: { startDate: string; endDate: string };
  showDateFilter: boolean;
  setShowDateFilter: (value: boolean | ((current: boolean) => boolean)) => void;
  handleDateFilterChange: (value: string) => void;
  handleCustomDateChange: (field: string, value: string) => void;
  dateParams: DateParams | null;
  activeDateLabel: string;
  storageItems: StorageItem[];
  storageItemsLoading: boolean;
  storageItemsError?: QueryError;
  filteredStockItems: StorageItem[];
  stockSearchInput: string;
  setStockSearchInput: (value: string) => void;
  debouncedStockSearch: string;
  imports: StorageImportListItem[];
  importsLoading: boolean;
  importsError?: QueryError;
  exports: StorageExportListItem[];
  exportsLoading: boolean;
  exportsError?: QueryError;
  transferRows: TransferRow[];
  transfersLoading: boolean;
  transfersError?: QueryError;
  handleCancelImport: (id: string) => Promise<void>;
  handleCancelExport: (id: string) => Promise<void>;
  storeName: string;
  isExportingXls: boolean;
  canExportXls: boolean;
  handleExportXls: () => Promise<void>;
}

/** State and requests behind the storage page: stock, imports, exports and transfers. The XLS export has its own hook. */
export const useStorageData = (): StorageData => {
  const notify = useNotify();
  const confirm = useConfirm();
  const activeStore = useAppSelector((state) => state.store.activeStore);

  const [activeTab, setActiveTab] = useState<StorageTab>("stock");
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [editingImport, setEditingImport] = useState<StorageImportListItem | null>(null);
  const [dateFilter, setDateFilter] = useState<DateFilterOption>("week");
  const [customDateRange, setCustomDateRange] = useState({ startDate: "", endDate: "" });
  const [showDateFilter, setShowDateFilter] = useState(true);
  const [stockSearchInput, setStockSearchInput] = useState("");
  const [debouncedStockSearch, setDebouncedStockSearch] = useState("");

  const dateParams = useMemo((): DateParams | null => {
    if (dateFilter === "custom") {
      if (!customDateRange.startDate || !customDateRange.endDate) return null;
      return { startDate: customDateRange.startDate, endDate: customDateRange.endDate };
    }

    const periodMap: Record<string, string> = { today: "today", week: "thisWeek", month: "thisMonth" };
    const { start, end } = getDateRangeByPeriod(periodMap[dateFilter] || "today");
    return { startDate: start, endDate: end };
  }, [dateFilter, customDateRange]);

  const activeDateLabel = useMemo(() => {
    if (!dateParams) return "Select dates";
    if (dateParams.startDate === dateParams.endDate) return formatCalendarDay(dateParams.startDate, "numeric");
    return `${formatCalendarDay(dateParams.startDate, "numeric")} – ${formatCalendarDay(dateParams.endDate, "numeric")}`;
  }, [dateParams]);

  const { data: itemsResult, isLoading: storageItemsLoading, error: storageItemsError } = useGetStorageItemsQuery({ isActive: true }) as {
    data?: unknown;
    isLoading: boolean;
    error?: QueryError;
  };
  const storageItems = unwrapList(itemsResult) as StorageItem[];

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

  const { data: importsResult, isLoading: importsLoading, error: importsError } = useGetStorageImportsQuery(importQueryArg) as {
    data?: unknown;
    isLoading: boolean;
    error?: QueryError;
  };
  const { data: exportsResult, isLoading: exportsLoading, error: exportsError } = useGetStorageExportsQuery(exportQueryArg) as {
    data?: unknown;
    isLoading: boolean;
    error?: QueryError;
  };
  const imports = unwrapList(importsResult) as StorageImportListItem[];
  const exports = unwrapList(exportsResult) as StorageExportListItem[];
  const [editingExport, setEditingExport] = useEditedRecord(exports);
  const [cancelStorageImport] = useCancelStorageImportMutation();
  const [cancelStorageExport] = useCancelStorageExportMutation();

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

  const transferRows = useMemo((): TransferRow[] => {
    const incoming: TransferRow[] = imports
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

    const outgoing: TransferRow[] = exports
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

    return [...incoming, ...outgoing].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [imports, exports, activeStore]);

  const transfersLoading = importsLoading || exportsLoading;
  const transfersError = importsError || exportsError;

  const handleCreateImport = useCallback(() => {
    setEditingImport(null);
    setIsImportModalOpen(true);
  }, []);
  const handleCreateExport = useCallback(() => {
    setEditingExport(null);
    setIsExportModalOpen(true);
  }, [setEditingExport]);
  const handleEditExport = useCallback(
    (record: StorageExportListItem) => {
      setEditingExport(record);
      setIsExportModalOpen(true);
    },
    [setEditingExport]
  );

  const handleTabChange = useCallback((tab: StorageTab) => {
    setActiveTab(tab);
    if (tab === "imports" || tab === "exports" || tab === "transfers") setShowDateFilter(true);
  }, []);

  const handleDateFilterChange = useCallback((value: string) => {
    setDateFilter(value as DateFilterOption);
    if (value !== "custom") setCustomDateRange({ startDate: "", endDate: "" });
  }, []);

  const handleCustomDateChange = useCallback((field: string, value: string) => {
    setCustomDateRange((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleCancelImport = useCallback(
    async (id: string) => {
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
    },
    [cancelStorageImport, confirm, notify]
  );

  const handleCancelExport = useCallback(
    async (id: string) => {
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
    },
    [cancelStorageExport, confirm, notify]
  );

  const storeName = activeStore?.name || "store";
  const xlsExport = useStorageXlsExport({ activeTab, dateParams, filteredStockItems, storeName });

  return {
    activeTab,
    handleTabChange,
    isImportModalOpen,
    isExportModalOpen,
    editingImport,
    editingExport,
    closeImportModal: () => {
      setIsImportModalOpen(false);
      setEditingImport(null);
    },
    closeExportModal: () => {
      setIsExportModalOpen(false);
      setEditingExport(null);
    },
    handleCreateImport,
    handleCreateExport,
    handleEditExport,
    dateFilter,
    customDateRange,
    showDateFilter,
    setShowDateFilter,
    handleDateFilterChange,
    handleCustomDateChange,
    dateParams,
    activeDateLabel,
    storageItems,
    storageItemsLoading,
    storageItemsError,
    filteredStockItems,
    stockSearchInput,
    setStockSearchInput,
    debouncedStockSearch,
    imports,
    importsLoading,
    importsError,
    exports,
    exportsLoading,
    exportsError,
    transferRows,
    transfersLoading,
    transfersError,
    handleCancelImport,
    handleCancelExport,
    storeName,
    ...xlsExport,
  };
};
