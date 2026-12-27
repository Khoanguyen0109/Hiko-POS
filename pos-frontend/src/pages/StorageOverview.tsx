import type { ReactElement } from "react";
import { MdInput, MdOutput } from "react-icons/md";
import { ComparisonSection } from "@/components/storage/ComparisonSection";
import ExportModal from "@/components/storage/ExportModal";
import ImportModal from "@/components/storage/ImportModal";
import StoreItemSheet from "@/components/storage/StoreItemSheet";
import { TransferMismatchesSection } from "@/components/storage/TransferMismatchesSection";
import { useStorageOverviewData } from "@/components/storage/useStorageOverviewData";
import FeaturePageHeader from "@/components/shared/FeaturePageHeader";

const StorageOverview = (): ReactElement => {
  const data = useStorageOverviewData();

  const tabs = [
    { id: "comparison", label: "All stores" },
    { id: "mismatches", label: data.problemCount ? `Transfer gaps (${data.problemCount})` : "Transfer gaps" },
  ];

  return (
    <div className="min-h-screen bg-surface">
      <FeaturePageHeader title="Storage overview" tabs={tabs} activeTab={data.tab} onTabChange={(id) => data.setTab(id as "comparison" | "mismatches")} />

      {data.tab === "comparison" ? (
        <ComparisonSection
          stores={data.stores}
          filtered={data.filtered}
          search={data.search}
          onSearchChange={data.setSearch}
          category={data.category}
          onCategoryChange={data.setCategory}
          categories={data.categories}
          lowOnly={data.lowOnly}
          onLowOnlyToggle={() => data.setLowOnly((current) => !current)}
          loading={data.overviewLoading}
          error={data.overviewError}
          onSelectCell={data.setSelection}
        />
      ) : (
        <TransferMismatchesSection
          from={data.from}
          onFromChange={data.setFrom}
          to={data.to}
          onToChange={data.setTo}
          rangeInvalid={data.rangeInvalid}
          loading={data.mismatchLoading}
          error={data.mismatchError}
          mismatches={data.mismatches}
        />
      )}

      <StoreItemSheet
        selection={data.selection && { ...data.selection, cell: data.currentCell ?? data.selection.cell }}
        onClose={() => data.setSelection(null)}
      />

      <div className="fixed bottom-24 right-4 z-30 flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={() => data.setImportOpen(true)}
          className="flex min-h-[48px] items-center gap-2 rounded-full border border-line bg-surface-input px-4 py-2 text-sm font-semibold text-content shadow-lg"
        >
          <MdInput size={18} />
          Import
        </button>
        <button
          type="button"
          onClick={() => data.setExportOpen(true)}
          className="flex min-h-[48px] items-center gap-2 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-content shadow-lg"
        >
          <MdOutput size={18} />
          Export
        </button>
      </div>

      <ImportModal isOpen={data.importOpen} onClose={() => data.setImportOpen(false)} mode="create" storeOptions={data.stores} />
      <ExportModal isOpen={data.exportOpen} onClose={() => data.setExportOpen(false)} mode="create" storeOptions={data.stores} />
    </div>
  );
};

export default StorageOverview;
