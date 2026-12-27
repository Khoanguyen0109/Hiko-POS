import type { ReactElement } from "react";
import { IoMdAdd } from "react-icons/io";
import {
  MdBusiness,
  MdCalendarMonth,
  MdCompareArrows,
  MdDateRange,
  MdFileDownload,
  MdFilterList,
  MdInput,
  MdInventory,
  MdOutput,
  MdSearch,
  MdSettings,
  MdSwapHoriz,
  MdToday,
} from "react-icons/md";
import { useNavigate } from "react-router-dom";
import DateFilterBar from "@/components/shared/DateFilterBar";
import EmptyState from "@/components/shared/EmptyState";
import ErrorBanner from "@/components/shared/ErrorBanner";
import FeaturePageHeader from "@/components/shared/FeaturePageHeader";
import FilterToggleButton from "@/components/shared/FilterToggleButton";
import FullScreenLoader from "@/components/shared/FullScreenLoader";
import HeaderActionButton from "@/components/shared/HeaderActionButton";
import ExportModal from "@/components/storage/ExportModal";
import { ExportsSection } from "@/components/storage/ExportsSection";
import ImportModal from "@/components/storage/ImportModal";
import { ImportsSection } from "@/components/storage/ImportsSection";
import { StockSection } from "@/components/storage/StockSection";
import { StorageMobileFab } from "@/components/storage/StorageMobileFab";
import { TransfersSection } from "@/components/storage/TransfersSection";
import { useStorageData } from "@/components/storage/useStorageData";
import type { DateFilterOption } from "@/components/storage/useStorageData";
import { useV2Ui } from "@/hooks/useV2Ui";
import { ROUTES } from "@/constants";
import { useAuthRole } from "@/shared/hooks/useAuthRole";

const DATE_FILTER_OPTIONS: { value: DateFilterOption; label: string; icon: ReactElement }[] = [
  { value: "today", label: "Today", icon: <MdToday /> },
  { value: "week", label: "This Week", icon: <MdDateRange /> },
  { value: "month", label: "This Month", icon: <MdCalendarMonth /> },
  { value: "custom", label: "Custom", icon: <MdDateRange /> },
];

const Storage = (): ReactElement => {
  const navigate = useNavigate();
  const { v2UiEnabled } = useV2Ui();
  const { canManageStore } = useAuthRole();
  const data = useStorageData();

  if (data.storageItemsLoading && data.storageItems.length === 0 && data.activeTab === "stock") return <FullScreenLoader />;
  if (data.importsLoading && data.imports.length === 0 && data.activeTab === "imports") return <FullScreenLoader />;
  if (data.exportsLoading && data.exports.length === 0 && data.activeTab === "exports") return <FullScreenLoader />;
  if (data.transfersLoading && data.transferRows.length === 0 && data.activeTab === "transfers") return <FullScreenLoader />;

  return (
    <div className="min-h-screen bg-surface pb-20 overflow-x-hidden">
      <FeaturePageHeader
        title="Storage Management"
        tabs={[
          { id: "stock", label: "Stock", icon: MdInventory },
          { id: "imports", label: "Imports", icon: MdInput },
          { id: "exports", label: "Exports", icon: MdOutput },
          { id: "transfers", label: "Transfers", icon: MdSwapHoriz },
        ]}
        activeTab={data.activeTab}
        onTabChange={data.handleTabChange}
        actions={
          <>
            {data.activeTab !== "stock" ? (
              <FilterToggleButton
                active={data.showDateFilter}
                onClick={() => data.setShowDateFilter((prev) => !prev)}
                icon={<MdFilterList size={16} />}
                label="Date"
                hideLabelOnMobile
              />
            ) : null}
            {data.activeTab !== "transfers" ? (
              <HeaderActionButton
                variant="secondary"
                icon={<MdFileDownload size={16} />}
                onClick={() => void data.handleExportXls()}
                disabled={!data.canExportXls}
                className="disabled:cursor-not-allowed disabled:opacity-50"
              >
                {data.isExportingXls ? "Exporting..." : "Export XLS"}
              </HeaderActionButton>
            ) : null}
            {canManageStore ? (
              <>
                <HeaderActionButton variant="secondary" icon={<MdSettings size={16} />} onClick={() => navigate("/storage/items")}>
                  Items
                </HeaderActionButton>
                <HeaderActionButton variant="secondary" icon={<MdBusiness size={16} />} onClick={() => navigate("/storage/suppliers")}>
                  Suppliers
                </HeaderActionButton>
                <HeaderActionButton variant="secondary" icon={<MdCompareArrows size={16} />} onClick={() => navigate(ROUTES.STORAGE_OVERVIEW)}>
                  Overview
                </HeaderActionButton>
              </>
            ) : null}
            {data.activeTab === "imports" || data.activeTab === "exports" ? (
              <HeaderActionButton
                variant="primary"
                icon={<IoMdAdd size={18} />}
                onClick={data.activeTab === "imports" ? data.handleCreateImport : data.handleCreateExport}
              >
                New {data.activeTab === "imports" ? "Import" : "Export"}
              </HeaderActionButton>
            ) : null}
          </>
        }
      >
        {data.activeTab === "stock" ? (
          <div className="relative max-w-md">
            <MdSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-content-muted" size={20} />
            <input
              type="search"
              placeholder="Search stock by name or code..."
              value={data.stockSearchInput}
              onChange={(e) => data.setStockSearchInput(e.target.value)}
              className="w-full rounded-lg border border-line bg-surface-input py-2 pl-10 pr-4 text-content placeholder-content-muted transition-colors focus:border-brand focus:outline-none"
              aria-label="Search stock by name or code"
            />
          </div>
        ) : null}
        {data.activeTab !== "stock" && data.showDateFilter ? (
          <div className="flex flex-col gap-2">
            <p className="text-xs text-content-muted">
              Showing {data.activeTab === "imports" ? "imports" : data.activeTab === "exports" ? "exports" : "transfers"} for{" "}
              <span className="font-medium text-content">{data.activeDateLabel}</span>
            </p>
            <DateFilterBar
              compact
              title=""
              description=""
              dateFilter={data.dateFilter}
              customDateRange={data.customDateRange}
              dateFilterOptions={DATE_FILTER_OPTIONS}
              onFilterChange={data.handleDateFilterChange}
              onCustomDateChange={data.handleCustomDateChange}
            />
          </div>
        ) : null}
      </FeaturePageHeader>

      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6">
        {data.storageItemsError && data.activeTab === "stock" && <ErrorBanner message={String(data.storageItemsError?.data || "Failed to load stock")} />}
        {data.importsError && data.activeTab === "imports" && <ErrorBanner message={String(data.importsError?.data || "Failed to load imports")} />}
        {data.exportsError && data.activeTab === "exports" && <ErrorBanner message={String(data.exportsError?.data || "Failed to load exports")} />}
        {data.transfersError && data.activeTab === "transfers" && <ErrorBanner message={String(data.transfersError?.data || "Failed to load transfers")} />}

        {data.activeTab === "stock" && (
          <StockSection v2UiEnabled={v2UiEnabled} items={data.filteredStockItems} loading={data.storageItemsLoading} searchQuery={data.debouncedStockSearch} />
        )}
        {data.activeTab === "imports" && data.dateParams && <ImportsSection imports={data.imports} loading={data.importsLoading} onCancel={(id) => void data.handleCancelImport(id)} />}
        {data.activeTab === "imports" && !data.dateParams && <EmptyState icon={MdInput} message="Select both start and end dates to view imports" />}
        {data.activeTab === "exports" && data.dateParams && (
          <ExportsSection exports={data.exports} loading={data.exportsLoading} onCancel={(id) => void data.handleCancelExport(id)} onEdit={data.handleEditExport} />
        )}
        {data.activeTab === "exports" && !data.dateParams && <EmptyState icon={MdOutput} message="Select both start and end dates to view exports" />}
        {data.activeTab === "transfers" && data.dateParams && <TransfersSection rows={data.transferRows} loading={data.transfersLoading} />}
        {data.activeTab === "transfers" && !data.dateParams && <EmptyState icon={MdSwapHoriz} message="Select both start and end dates to view transfers" />}

        {v2UiEnabled && data.activeTab !== "transfers" ? (
          <StorageMobileFab activeTab={data.activeTab} onImport={data.handleCreateImport} onExport={data.handleCreateExport} />
        ) : null}

        <ImportModal isOpen={data.isImportModalOpen} onClose={data.closeImportModal} mode={data.editingImport ? "edit" : "create"} importRecord={data.editingImport} />
        <ExportModal isOpen={data.isExportModalOpen} onClose={data.closeExportModal} mode={data.editingExport ? "edit" : "create"} exportRecord={data.editingExport} />
      </div>
    </div>
  );
};

export default Storage;
