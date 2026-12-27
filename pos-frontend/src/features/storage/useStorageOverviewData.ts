import { useMemo, useState } from "react";
import { useGetStorageOverviewQuery, useGetTransferMismatchesQuery } from "@/redux/api/endpoints";
import { getDateRangeByPeriod, getVietnamToday } from "@/shared/lib/date";
import type { CalendarDay } from "@/shared/lib/date";
import type {
  StorageOverviewCell,
  StorageOverviewItem,
  StorageOverviewStore,
  StorageTransferMismatches,
} from "@/types/storage";

export type StorageOverviewTab = "comparison" | "mismatches";

export interface StorageOverviewSelection {
  row: StorageOverviewItem;
  store: StorageOverviewStore;
  cell: StorageOverviewCell | null;
}

interface QueryError {
  data?: unknown;
}

export interface StorageOverviewData {
  tab: StorageOverviewTab;
  setTab: (tab: StorageOverviewTab) => void;
  search: string;
  setSearch: (value: string) => void;
  category: string;
  setCategory: (value: string) => void;
  lowOnly: boolean;
  setLowOnly: (value: boolean | ((current: boolean) => boolean)) => void;
  selection: StorageOverviewSelection | null;
  setSelection: (selection: StorageOverviewSelection | null) => void;
  from: CalendarDay;
  setFrom: (value: CalendarDay) => void;
  to: CalendarDay;
  setTo: (value: CalendarDay) => void;
  importOpen: boolean;
  setImportOpen: (value: boolean) => void;
  exportOpen: boolean;
  setExportOpen: (value: boolean) => void;
  rangeInvalid: boolean;
  stores: StorageOverviewStore[];
  items: StorageOverviewItem[];
  categories: string[];
  filtered: StorageOverviewItem[];
  /** The selected cell, kept in step with a refetch that changed it. */
  currentCell: StorageOverviewCell | null;
  overviewLoading: boolean;
  overviewError?: QueryError;
  mismatches?: StorageTransferMismatches;
  mismatchLoading: boolean;
  mismatchError?: QueryError;
  problemCount: number;
}

const defaultFromDate = (): CalendarDay => getDateRangeByPeriod("last30days").start;

/** State and requests behind the storage overview page: the comparison table and the transfer gaps tab. */
export const useStorageOverviewData = (): StorageOverviewData => {
  const [tab, setTab] = useState<StorageOverviewTab>("comparison");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [lowOnly, setLowOnly] = useState(false);
  const [selection, setSelection] = useState<StorageOverviewSelection | null>(null);
  const [from, setFrom] = useState<CalendarDay>(defaultFromDate);
  const [to, setTo] = useState<CalendarDay>(getVietnamToday);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const rangeInvalid = from > to;
  const { data: overview, isLoading: overviewLoading, error: overviewError } = useGetStorageOverviewQuery(undefined) as {
    data?: { stores: StorageOverviewStore[]; items: StorageOverviewItem[] };
    isLoading: boolean;
    error?: QueryError;
  };
  const {
    data: mismatches,
    isLoading: mismatchLoading,
    error: mismatchError,
  } = useGetTransferMismatchesQuery({ from, to }, { skip: rangeInvalid || tab !== "mismatches" }) as {
    data?: StorageTransferMismatches;
    isLoading: boolean;
    error?: QueryError;
  };

  const stores = useMemo(() => overview?.stores ?? [], [overview]);
  const items = useMemo(() => overview?.items ?? [], [overview]);
  const categories = useMemo(() => {
    const names = new Set(items.map((row) => row.category).filter((name): name is string => Boolean(name)));
    return [...names].sort((left, right) => left.localeCompare(right));
  }, [items]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((row) => {
      if (lowOnly && row.lowStoreCount < 1) return false;
      if (category !== "all" && row.category !== category) return false;
      if (!query) return true;
      return row.name.toLowerCase().includes(query) || row.code.toLowerCase().includes(query);
    });
  }, [items, search, category, lowOnly]);

  // An open form also gets what a refetch brings; the row can change its name, the copy keeps its id.
  const selectedId = selection?.cell?.itemId;
  const currentCell = selectedId
    ? (items.map((row) => row.stores[selection.store._id]).find((cell) => cell?.itemId === selectedId) ?? null)
    : null;

  const problemCount =
    (mismatches?.notReceived?.length || 0) +
    (mismatches?.importWithoutExport?.length || 0) +
    (mismatches?.quantityDiffers?.length || 0);

  return {
    tab,
    setTab,
    search,
    setSearch,
    category,
    setCategory,
    lowOnly,
    setLowOnly,
    selection,
    setSelection,
    from,
    setFrom,
    to,
    setTo,
    importOpen,
    setImportOpen,
    exportOpen,
    setExportOpen,
    rangeInvalid,
    stores,
    items,
    categories,
    filtered,
    currentCell,
    overviewLoading,
    overviewError,
    mismatches,
    mismatchLoading,
    mismatchError,
    problemCount,
  };
};
