import type { ReactElement } from "react";
import { MdAccountBalanceWallet, MdAdd, MdAnalytics, MdBusiness, MdCategory } from "react-icons/md";
import CategoryModal from "@/components/spending/CategoryModal";
import { CategoriesSection } from "@/components/spending/CategoriesSection";
import SpendingModal from "@/components/spending/SpendingModal";
import { SpendingAnalyticsTab } from "@/components/spending/SpendingAnalyticsTab";
import { SpendingRecordsSection } from "@/components/spending/SpendingRecordsSection";
import { useSpendingManagerData } from "@/components/spending/useSpendingManagerData";
import VendorModal from "@/components/spending/VendorModal";
import { VendorsSection } from "@/components/spending/VendorsSection";
import FeaturePageHeader from "@/components/shared/FeaturePageHeader";
import HeaderActionButton from "@/components/shared/HeaderActionButton";
import LoadingState from "@/components/shared/LoadingState";
import { useAuthRole } from "@/shared/hooks/useAuthRole";

const TABS: { id: string; label: string; icon: typeof MdAccountBalanceWallet }[] = [
  { id: "spending", label: "Spending", icon: MdAccountBalanceWallet },
  { id: "categories", label: "Categories", icon: MdCategory },
  { id: "vendors", label: "Vendors", icon: MdBusiness },
  { id: "analytics", label: "Analytics", icon: MdAnalytics },
];

const SpendingManager = (): ReactElement => {
  const { canManageStore: isAdmin } = useAuthRole();
  const data = useSpendingManagerData();

  if (data.loading && data.spending.length === 0 && data.categories.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-raised">
        <LoadingState message="Loading spending management..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-raised pb-20">
      <FeaturePageHeader
        title="Spending Management"
        tabs={TABS}
        activeTab={data.activeTab}
        onTabChange={data.setActiveTab}
        actions={
          <>
            <HeaderActionButton variant="primary" icon={<MdAdd size={16} />} onClick={() => data.openModal("create", null, "spending")}>
              Expense
            </HeaderActionButton>
            <HeaderActionButton variant="secondary" icon={<MdCategory size={16} />} onClick={() => data.openModal("create", null, "category")}>
              Category
            </HeaderActionButton>
            <HeaderActionButton variant="secondary" icon={<MdBusiness size={16} />} onClick={() => data.openModal("create", null, "vendor")}>
              Vendor
            </HeaderActionButton>
          </>
        }
      />

      {data.spendingError ? (
        <div className="container mx-auto px-4 md:px-6 pt-4">
          <div className="rounded-lg bg-red-500 p-4 text-white">{data.spendingError}</div>
        </div>
      ) : null}

      <div className="container mx-auto px-4 md:px-6 py-6">
        {data.activeTab === "spending" && (
          <SpendingRecordsSection
            spending={data.spending}
            categories={data.categories}
            vendors={data.vendors}
            filters={data.localFilters}
            pagination={data.pagination}
            filterSummary={data.filterSummary}
            loading={data.spendingLoading}
            isAdmin={isAdmin}
            onFilterChange={data.handleFilterChange}
            onCategoryToggle={data.handleCategoryToggle}
            onApplyFilters={data.applyFilters}
            onPageChange={data.setPage}
            onEdit={(item) => data.openModal("edit", item, "spending")}
            onView={(item) => data.openModal("view", item, "spending")}
            onDelete={(id) => void data.handleDelete(id, "spending")}
            onTogglePaid={(item) => void data.handleTogglePaid(item)}
          />
        )}

        {data.activeTab === "categories" && (
          <CategoriesSection
            categories={data.categories}
            onEdit={(item) => data.openModal("edit", item, "category")}
            onDelete={(id) => void data.handleDelete(id, "category")}
          />
        )}

        {data.activeTab === "vendors" && (
          <VendorsSection
            vendors={data.vendors}
            onEdit={(item) => data.openModal("edit", item, "vendor")}
            onView={(item) => data.openModal("view", item, "vendor")}
            onDelete={(id) => void data.handleDelete(id, "vendor")}
          />
        )}

        {data.activeTab === "analytics" && <SpendingAnalyticsTab dashboardData={data.dashboardData} loading={data.dashboardLoading} />}
      </div>

      <SpendingModal
        isOpen={data.showSpendingModal}
        onClose={data.closeModals}
        mode={data.modalMode}
        spending={data.selectedSpending}
        categories={data.categories}
        vendors={data.vendors}
      />

      <CategoryModal isOpen={data.showCategoryModal} onClose={data.closeModals} mode={data.modalMode} category={data.selectedCategory} />

      <VendorModal isOpen={data.showVendorModal} onClose={data.closeModals} mode={data.modalMode} vendor={data.selectedVendor} />
    </div>
  );
};

export default SpendingManager;
