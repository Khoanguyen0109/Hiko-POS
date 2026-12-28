import { useCallback, useEffect, useMemo, useState } from "react";
import {
  useDeleteSpendingCategoryMutation,
  useDeleteSpendingMutation,
  useDeleteVendorMutation,
  useGetSpendingAnalyticsQuery,
  useGetSpendingCategoriesQuery,
  useGetSpendingQuery,
  useGetVendorsQuery,
  useUpdateSpendingMutation,
} from "@/redux/api/endpoints";
import { unwrapList, unwrapPaginated } from "@/redux/api/queryResult";
import { SPENDING_PAYMENT_STATUS } from "@/constants/spending";
import type { SpendingPaymentStatus } from "@/constants/spending";
import { useConfirm } from "@/shared/hooks/useConfirm";
import { useEditedRecord } from "@/shared/hooks/useEditedRecord";
import { useNotify } from "@/shared/hooks/useNotify";
import { getVietnamToday } from "@/shared/lib/date";
import type { Spending, SpendingAnalytics, SpendingCategory, SpendingVendor } from "@/types/spending";

const ITEMS_PER_PAGE = 10;

export type SpendingTab = "spending" | "categories" | "vendors" | "analytics";
export type ModalMode = "create" | "edit" | "view";
type ModalType = "spending" | "category" | "vendor";

export interface SpendingLocalFilters {
  startDate: string;
  endDate: string;
  categories: string[];
  vendor: string;
  paymentStatus: string;
  search: string;
}

export interface SpendingPagination {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  limit: number;
}

interface QueryResult<Data> {
  data?: Data;
  isLoading: boolean;
  error?: { data?: unknown };
}

const emptyLocalFilters = (today: string): SpendingLocalFilters => ({
  startDate: today,
  endDate: today,
  categories: [],
  vendor: "all",
  paymentStatus: "all",
  search: "",
});

/** Drops fields that would otherwise ask the backend to filter by "all" or nothing. */
const cleanAppliedFilters = (filters: SpendingLocalFilters): Record<string, string> => ({
  startDate: filters.startDate || "",
  endDate: filters.endDate || "",
  category: filters.categories.length > 0 ? filters.categories.join(",") : "",
  vendor: filters.vendor !== "all" ? filters.vendor : "",
  paymentStatus: filters.paymentStatus !== "all" ? filters.paymentStatus : "",
});

export interface SpendingManagerData {
  activeTab: SpendingTab;
  setActiveTab: (tab: SpendingTab) => void;
  localFilters: SpendingLocalFilters;
  handleFilterChange: (key: keyof SpendingLocalFilters, value: string | string[]) => void;
  handleCategoryToggle: (categoryId: string) => void;
  applyFilters: () => void;
  page: number;
  setPage: (page: number) => void;
  pagination: SpendingPagination;
  spending: Spending[];
  spendingLoading: boolean;
  spendingError: string | undefined;
  filterSummary: { totalAmount: number; totalCount: number };
  categories: SpendingCategory[];
  vendors: SpendingVendor[];
  dashboardData: SpendingAnalytics | undefined;
  dashboardLoading: boolean;
  loading: boolean;
  selectedSpending: Spending | null;
  selectedCategory: SpendingCategory | null;
  selectedVendor: SpendingVendor | null;
  showSpendingModal: boolean;
  showCategoryModal: boolean;
  showVendorModal: boolean;
  modalMode: ModalMode;
  openModal: (mode: ModalMode, item: Spending | SpendingCategory | SpendingVendor | null, type: ModalType) => void;
  closeModals: () => void;
  handleDelete: (id: string, type: ModalType) => Promise<void>;
  handleTogglePaid: (item: Spending) => Promise<void>;
}

/** All the requests, filters and modal state of the Spending Management page. */
export const useSpendingManagerData = (): SpendingManagerData => {
  const notify = useNotify();
  const confirm = useConfirm();

  const [activeTab, setActiveTab] = useState<SpendingTab>("spending");
  const today = getVietnamToday();
  const [page, setPage] = useState(1);

  const [localFilters, setLocalFilters] = useState<SpendingLocalFilters>(() => emptyLocalFilters(today));
  const [appliedFilters, setAppliedFilters] = useState<Record<string, string>>(() =>
    cleanAppliedFilters(emptyLocalFilters(today))
  );

  const [showSpendingModal, setShowSpendingModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showVendorModal, setShowVendorModal] = useState(false);
  const [modalMode, setModalMode] = useState<ModalMode>("create");

  const spendingParams = useMemo(
    () => ({ page, limit: ITEMS_PER_PAGE, ...appliedFilters }),
    [page, appliedFilters]
  );

  const {
    data: spendingResult,
    isLoading: spendingLoading,
    error: spendingQueryError,
  } = useGetSpendingQuery(spendingParams, { skip: activeTab !== "spending" }) as QueryResult<{
    summary?: { totalAmount?: number };
  }>;
  const { items: spending, pagination: rawPagination } = unwrapPaginated(spendingResult) as {
    items: Spending[];
    pagination: Partial<SpendingPagination> | null;
  };
  const { data: categoriesResult, isLoading: categoriesLoading } = useGetSpendingCategoriesQuery(undefined) as QueryResult<unknown>;
  const { data: vendorsResult, isLoading: vendorsLoading } = useGetVendorsQuery(undefined) as QueryResult<unknown>;
  const { data: dashboardData, isLoading: dashboardLoading } = useGetSpendingAnalyticsQuery(
    { period: "month" },
    { skip: activeTab !== "analytics" }
  ) as QueryResult<SpendingAnalytics>;

  const categories = unwrapList(categoriesResult) as SpendingCategory[];
  const vendors = unwrapList(vendorsResult) as SpendingVendor[];
  const [selectedSpending, setSelectedSpending] = useEditedRecord(spending);
  const [selectedCategory, setSelectedCategory] = useEditedRecord(categories);
  const [selectedVendor, setSelectedVendor] = useEditedRecord(vendors);
  const [deleteSpending] = useDeleteSpendingMutation();
  const [deleteSpendingCategory] = useDeleteSpendingCategoryMutation();
  const [deleteVendor] = useDeleteVendorMutation();
  const [updateSpending] = useUpdateSpendingMutation();

  const pagination: SpendingPagination = {
    currentPage: rawPagination?.currentPage ?? page,
    totalPages: rawPagination?.totalPages ?? 1,
    totalCount: rawPagination?.totalCount ?? 0,
    limit: rawPagination?.limit ?? ITEMS_PER_PAGE,
  };
  const filterSummary = {
    totalAmount: spendingResult?.summary?.totalAmount ?? 0,
    totalCount: pagination.totalCount,
  };
  const loading = spendingLoading || categoriesLoading || vendorsLoading;
  const spendingError =
    typeof spendingQueryError?.data === "string" ? spendingQueryError.data : spendingQueryError ? "Failed to load spending" : undefined;

  useEffect(() => {
    document.title = "POS | Spending Management";
  }, []);

  const handleFilterChange = useCallback((key: keyof SpendingLocalFilters, value: string | string[]) => {
    setLocalFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleCategoryToggle = useCallback((categoryId: string) => {
    setLocalFilters((prev) => {
      const isSelected = prev.categories.includes(categoryId);
      return {
        ...prev,
        categories: isSelected ? prev.categories.filter((id) => id !== categoryId) : [...prev.categories, categoryId],
      };
    });
  }, []);

  const applyFilters = useCallback(() => {
    setAppliedFilters(cleanAppliedFilters(localFilters));
    setPage(1);
  }, [localFilters]);

  const handleDelete = async (id: string, type: ModalType): Promise<void> => {
    const confirmMessage =
      type === "category"
        ? "Delete this category? All spending records in this category will also be deleted."
        : "Are you sure you want to delete this item?";
    const confirmed = await confirm({ title: `Delete ${type}`, message: confirmMessage, confirmText: "Delete", tone: "danger" });
    if (!confirmed) return;

    try {
      if (type === "spending") await deleteSpending(id).unwrap();
      else if (type === "category") await deleteSpendingCategory(id).unwrap();
      else if (type === "vendor") await deleteVendor(id).unwrap();
      notify.success("Deleted successfully");
    } catch (err: unknown) {
      notify.error(err, `Failed to delete ${type}`);
    }
  };

  const handleTogglePaid = async (item: Spending): Promise<void> => {
    try {
      const newStatus: SpendingPaymentStatus =
        item.paymentStatus === SPENDING_PAYMENT_STATUS.PAID ? SPENDING_PAYMENT_STATUS.PENDING : SPENDING_PAYMENT_STATUS.PAID;
      await updateSpending({
        spendingId: item._id,
        paymentStatus: newStatus,
        paymentDate: newStatus === SPENDING_PAYMENT_STATUS.PAID ? new Date().toISOString() : item.paymentDate,
      }).unwrap();
      notify.success("Payment status updated");
    } catch (err: unknown) {
      notify.error(err, "Failed to update payment status");
    }
  };

  const openModal = (mode: ModalMode, item: Spending | SpendingCategory | SpendingVendor | null, type: ModalType): void => {
    setModalMode(mode);
    if (type === "spending") {
      setSelectedSpending(item as Spending | null);
      setShowSpendingModal(true);
    } else if (type === "category") {
      setSelectedCategory(item as SpendingCategory | null);
      setShowCategoryModal(true);
    } else if (type === "vendor") {
      setSelectedVendor(item as SpendingVendor | null);
      setShowVendorModal(true);
    }
  };

  const closeModals = (): void => {
    setShowSpendingModal(false);
    setShowCategoryModal(false);
    setShowVendorModal(false);
    setSelectedSpending(null);
    setSelectedCategory(null);
    setSelectedVendor(null);
    setModalMode("create");
  };

  return {
    activeTab,
    setActiveTab,
    localFilters,
    handleFilterChange,
    handleCategoryToggle,
    applyFilters,
    page,
    setPage,
    pagination,
    spending,
    spendingLoading,
    spendingError,
    filterSummary,
    categories,
    vendors,
    dashboardData,
    dashboardLoading,
    loading,
    selectedSpending,
    selectedCategory,
    selectedVendor,
    showSpendingModal,
    showCategoryModal,
    showVendorModal,
    modalMode,
    openModal,
    closeModals,
    handleDelete,
    handleTogglePaid,
  };
};
