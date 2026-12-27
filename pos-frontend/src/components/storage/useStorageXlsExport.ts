import { useCallback, useState } from "react";
import { useLazyGetStorageExportsQuery, useLazyGetStorageImportsQuery } from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useNotify } from "@/shared/hooks/useNotify";
import type { CalendarDay } from "@/shared/lib/date";
import { logger } from "@/utils/logger";
import { exportStorageExportsXls, exportStorageImportsXls, exportStorageStockXls } from "@/utils/storageXlsExport";
import type { StorageExportListItem, StorageImportListItem, StorageItem } from "@/types/storage";
import type { StorageTab } from "./useStorageData";

interface DateParams {
  startDate: CalendarDay;
  endDate: CalendarDay;
}

const XLS_PAGE_SIZE = 200;

interface PaginatedResult<T> {
  data?: T[];
  pagination?: { pages?: number };
}

type Trigger<T> = (params: DateParams & { page: number; limit: number }) => { unwrap: () => Promise<PaginatedResult<T>> };

const fetchAllQueryPages = async <T>(trigger: Trigger<T>, baseParams: DateParams): Promise<T[]> => {
  const all: T[] = [];
  let page = 1;
  let pages = 1;

  while (page <= pages) {
    const result = await trigger({ ...baseParams, page, limit: XLS_PAGE_SIZE }).unwrap();
    const items = unwrapList(result) as T[];
    all.push(...items);
    pages = result?.pagination?.pages || 1;
    if (items.length === 0) break;
    page += 1;
  }

  return all;
};

export interface StorageXlsExport {
  isExportingXls: boolean;
  canExportXls: boolean;
  handleExportXls: () => Promise<void>;
}

interface UseStorageXlsExportArgs {
  activeTab: StorageTab;
  dateParams: DateParams | null;
  filteredStockItems: StorageItem[];
  storeName: string;
}

/** Exports the visible stock, imports or exports to an XLS file, fetching every page first for imports and exports. */
export const useStorageXlsExport = ({ activeTab, dateParams, filteredStockItems, storeName }: UseStorageXlsExportArgs): StorageXlsExport => {
  const notify = useNotify();
  const [isExportingXls, setIsExportingXls] = useState(false);
  const [triggerGetStorageImports] = useLazyGetStorageImportsQuery();
  const [triggerGetStorageExports] = useLazyGetStorageExportsQuery();

  const canExportXls = activeTab !== "transfers" && (activeTab === "stock" || Boolean(dateParams)) && !isExportingXls;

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
        const allImports = await fetchAllQueryPages<StorageImportListItem>(triggerGetStorageImports, dateParams);
        if (allImports.length === 0) {
          notify.info("No imports to export");
          return;
        }
        exportStorageImportsXls({ imports: allImports, storeName, startDate: dateParams.startDate, endDate: dateParams.endDate });
        notify.success(`Exported ${allImports.length} imports`);
        return;
      }

      if (activeTab === "exports") {
        const allExports = await fetchAllQueryPages<StorageExportListItem>(triggerGetStorageExports, dateParams);
        if (allExports.length === 0) {
          notify.info("No exports to export");
          return;
        }
        exportStorageExportsXls({ exports: allExports, storeName, startDate: dateParams.startDate, endDate: dateParams.endDate });
        notify.success(`Exported ${allExports.length} exports`);
      }
    } catch (err) {
      logger.error("Error exporting storage XLS:", err);
      notify.error(err, "Failed to export XLS");
    } finally {
      setIsExportingXls(false);
    }
  }, [activeTab, dateParams, filteredStockItems, notify, storeName, triggerGetStorageExports, triggerGetStorageImports]);

  return { isExportingXls, canExportXls, handleExportXls };
};
