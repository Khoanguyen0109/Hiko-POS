import { useState, useCallback, useMemo, useEffect } from "react";
import PropTypes from "prop-types";
import { 
  MdAdd, 
  MdSearch, 
  MdEdit, 
  MdDelete, 
  MdVisibility,
  MdAccountBalanceWallet,
  MdCategory,
  MdBusiness,
  MdAnalytics,
  MdDateRange,
  MdPayment,
  MdReceipt,
  MdCheckCircle,
  MdRadioButtonUnchecked
} from "react-icons/md";
import {
  useGetSpendingQuery,
  useGetSpendingCategoriesQuery,
  useGetVendorsQuery,
  useGetSpendingAnalyticsQuery,
  useDeleteSpendingMutation,
  useDeleteSpendingCategoryMutation,
  useDeleteVendorMutation,
  useUpdateSpendingMutation,
} from "../redux/api/endpoints";
import { unwrapList, unwrapPaginated } from "../redux/api/queryResult";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import SpendingModal from "../components/spending/SpendingModal";
import CategoryModal from "../components/spending/CategoryModal";
import VendorModal from "../components/spending/VendorModal";
import FeaturePageHeader from "../components/shared/FeaturePageHeader";
import LoadingState from "../components/shared/LoadingState";
import EmptyState from "../components/shared/EmptyState";
import HeaderActionButton from "../components/shared/HeaderActionButton";
import { SPENDING_PAYMENT_STATUS, SPENDING_PAYMENT_STATUS_LABEL } from "@/constants/spending";
import { toOptions } from "@/shared/lib/options";
import { formatCalendarMonth, formatInstantLocal, getVietnamToday } from "@/shared/lib/date";
import { formatVND } from "@/shared/lib/money";
import { useConfirm } from "@/shared/hooks/useConfirm";
import { useEditedRecord } from "@/shared/hooks/useEditedRecord";
import { useNotify } from "@/shared/hooks/useNotify";

const SpendingManager = () => {
  const notify = useNotify();
  const confirm = useConfirm();
  const { canManageStore: isAdmin } = useAuthRole();

  const [activeTab, setActiveTab] = useState("spending");
  const today = getVietnamToday();
  const [page, setPage] = useState(1);
  const itemsPerPage = 10;

  const [localFilters, setLocalFilters] = useState({
    startDate: today,
    endDate: today,
    categories: [],
    vendor: "all",
    paymentStatus: "all",
    search: ""
  });
  const [appliedFilters, setAppliedFilters] = useState({
    startDate: today,
    endDate: today,
    category: null,
    vendor: null,
    paymentStatus: null,
  });

  const [showSpendingModal, setShowSpendingModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showVendorModal, setShowVendorModal] = useState(false);
  const [modalMode, setModalMode] = useState("create"); // create, edit, view

  const spendingParams = useMemo(() => {
    const params = {
      page,
      limit: itemsPerPage,
      ...appliedFilters,
    };
    Object.keys(params).forEach((key) => {
      const value = params[key];
      if (
        value === "" ||
        value === "all" ||
        value === null ||
        value === undefined ||
        (Array.isArray(value) && value.length === 0)
      ) {
        delete params[key];
      }
    });
    return params;
  }, [page, appliedFilters]);

  const { data: spendingResult, isLoading: spendingLoading, error } =
    useGetSpendingQuery(spendingParams, { skip: activeTab !== "spending" });
  const { items: spending, pagination: spendingPagination } = unwrapPaginated(spendingResult);
  const { data: categoriesResult, isLoading: categoriesLoading } = useGetSpendingCategoriesQuery();
  const { data: vendorsResult, isLoading: vendorsLoading } = useGetVendorsQuery();
  const { data: dashboardData, isLoading: dashboardLoading } = useGetSpendingAnalyticsQuery(
    { period: "month" },
    { skip: activeTab !== "analytics" }
  );
  const categories = unwrapList(categoriesResult);
  const vendors = unwrapList(vendorsResult);
  const [selectedSpending, setSelectedSpending] = useEditedRecord(spending);
  const [selectedCategory, setSelectedCategory] = useEditedRecord(categories);
  const [selectedVendor, setSelectedVendor] = useEditedRecord(vendors);
  const [deleteSpending] = useDeleteSpendingMutation();
  const [deleteSpendingCategory] = useDeleteSpendingCategoryMutation();
  const [deleteVendor] = useDeleteVendorMutation();
  const [updateSpending] = useUpdateSpendingMutation();

  const pagination = {
    currentPage: spendingPagination?.currentPage ?? page,
    totalPages: spendingPagination?.totalPages ?? 1,
    totalCount: spendingPagination?.totalCount ?? spendingPagination?.totalItems ?? 0,
    limit: spendingPagination?.limit ?? itemsPerPage,
  };
  const filterSummary = {
    totalAmount: spendingResult?.summary?.totalAmount ?? 0,
    totalCount: pagination.totalCount,
  };
  const loading = spendingLoading || categoriesLoading || vendorsLoading;

  useEffect(() => {
    document.title = "POS | Spending Management";
  }, []);

  const handleFilterChange = (key, value) => {
    setLocalFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleCategoryToggle = (categoryId) => {
    setLocalFilters((prev) => {
      const isSelected = prev.categories.includes(categoryId);
      return {
        ...prev,
        categories: isSelected
          ? prev.categories.filter((id) => id !== categoryId)
          : [...prev.categories, categoryId],
      };
    });
  };

  const applyFilters = useCallback(() => {
    setAppliedFilters({
      startDate: localFilters.startDate || null,
      endDate: localFilters.endDate || null,
      category: localFilters.categories.length > 0 ? localFilters.categories.join(",") : null,
      vendor: localFilters.vendor !== "all" ? localFilters.vendor : null,
      paymentStatus: localFilters.paymentStatus !== "all" ? localFilters.paymentStatus : null
    });
    setPage(1);
  }, [localFilters]);

  const handleDelete = async (id, type = "spending") => {
    const confirmMessage =
      type === "category"
        ? "Delete this category? All spending records in this category will also be deleted."
        : "Are you sure you want to delete this item?";
    const confirmed = await confirm({
      title: `Delete ${type}`,
      message: confirmMessage,
      confirmText: "Delete",
      tone: "danger",
    });
    if (!confirmed) return;

    try {
      if (type === "spending") {
        await deleteSpending(id).unwrap();
      } else if (type === "category") {
        await deleteSpendingCategory(id).unwrap();
      } else if (type === "vendor") {
        await deleteVendor(id).unwrap();
      }
      notify.success("Deleted successfully");
    } catch (err) {
      notify.error(err, `Failed to delete ${type}`);
    }
  };

  const handleTogglePaid = async (spending) => {
    try {
      const newStatus = spending.paymentStatus === SPENDING_PAYMENT_STATUS.PAID ? SPENDING_PAYMENT_STATUS.PENDING : SPENDING_PAYMENT_STATUS.PAID;
      await updateSpending({
        spendingId: spending._id,
        paymentStatus: newStatus,
        paymentDate: newStatus === SPENDING_PAYMENT_STATUS.PAID ? new Date().toISOString() : spending.paymentDate
      }).unwrap();
      notify.success("Payment status updated");
    } catch (err) {
      notify.error(err, "Failed to update payment status");
    }
  };

  const openModal = (mode, item = null, type = "spending") => {
    setModalMode(mode);
    if (type === "spending") {
      setSelectedSpending(item);
      setShowSpendingModal(true);
    } else if (type === "category") {
      setSelectedCategory(item);
      setShowCategoryModal(true);
    } else if (type === "vendor") {
      setSelectedVendor(item);
      setShowVendorModal(true);
    }
  };

  const closeModals = () => {
    setShowSpendingModal(false);
    setShowCategoryModal(false);
    setShowVendorModal(false);
    setSelectedSpending(null);
    setSelectedCategory(null);
    setSelectedVendor(null);
    setModalMode("create");
  };

  const getStatusColor = (status) => {
    switch (status) {
      case SPENDING_PAYMENT_STATUS.PAID: return "bg-green-500";
      case SPENDING_PAYMENT_STATUS.PENDING: return "bg-yellow-500";
      case SPENDING_PAYMENT_STATUS.OVERDUE: return "bg-red-500";
      case SPENDING_PAYMENT_STATUS.CANCELLED: return "bg-gray-500";
      default: return "bg-gray-500";
    }
  };

  const tabs = [
    { id: "spending", label: "Spending", icon: MdAccountBalanceWallet },
    { id: "categories", label: "Categories", icon: MdCategory },
    { id: "vendors", label: "Vendors", icon: MdBusiness },
    { id: "analytics", label: "Analytics", icon: MdAnalytics },
  ];

  if (loading && !spending.length && !categories.length) {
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
        subtitle="Track expenses, manage vendors, and analyze spending patterns"
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        actions={
          <>
            <HeaderActionButton
              variant="primary"
              icon={<MdAdd size={16} />}
              onClick={() => openModal("create", null, "spending")}
            >
              Expense
            </HeaderActionButton>
            <HeaderActionButton
              variant="secondary"
              icon={<MdCategory size={16} />}
              onClick={() => openModal("create", null, "category")}
            >
              Category
            </HeaderActionButton>
            <HeaderActionButton
              variant="secondary"
              icon={<MdBusiness size={16} />}
              onClick={() => openModal("create", null, "vendor")}
            >
              Vendor
            </HeaderActionButton>
          </>
        }
      />

      {error ? (
        <div className="container mx-auto px-4 md:px-6 pt-4">
          <div className="rounded-lg bg-red-500 p-4 text-white">{error?.data || "Failed to load spending"}</div>
        </div>
      ) : null}

      <div className="container mx-auto px-4 md:px-6 py-6">
        {activeTab === "spending" && (
          <SpendingRecords
            spending={spending}
            categories={categories}
            vendors={vendors}
            filters={localFilters}
            pagination={pagination}
            filterSummary={filterSummary}
            loading={spendingLoading}
            isAdmin={isAdmin}
            onFilterChange={handleFilterChange}
            onCategoryToggle={handleCategoryToggle}
            onApplyFilters={applyFilters}
            onPageChange={setPage}
            onEdit={(item) => openModal("edit", item, "spending")}
            onView={(item) => openModal("view", item, "spending")}
            onDelete={(id) => handleDelete(id, "spending")}
            onTogglePaid={handleTogglePaid}
            getStatusColor={getStatusColor}
          />
        )}

        {activeTab === "categories" && (
          <CategoriesTab
            categories={categories}
            onEdit={(item) => openModal("edit", item, "category")}
            onDelete={(id) => handleDelete(id, "category")}
          />
        )}

        {activeTab === "vendors" && (
          <VendorsTab
            vendors={vendors}
            onEdit={(item) => openModal("edit", item, "vendor")}
            onView={(item) => openModal("view", item, "vendor")}
            onDelete={(id) => handleDelete(id, "vendor")}
          />
        )}

        {activeTab === "analytics" && (
          <AnalyticsTab
            dashboardData={dashboardData}
            loading={dashboardLoading}
          />
        )}
      </div>

      {/* Modals */}
      <SpendingModal
        isOpen={showSpendingModal}
        onClose={closeModals}
        mode={modalMode}
        spending={selectedSpending}
        categories={categories}
        vendors={vendors}
      />

      <CategoryModal
        isOpen={showCategoryModal}
        onClose={closeModals}
        mode={modalMode}
        category={selectedCategory}
      />

      <VendorModal
        isOpen={showVendorModal}
        onClose={closeModals}
        mode={modalMode}
        vendor={selectedVendor}
      />
    </div>
  );
};

// Spending Records Tab Component
const SpendingRecords = ({ 
  spending, 
  categories, 
  vendors, 
  filters, 
  pagination,
  filterSummary,
  loading,
  isAdmin,
  onFilterChange,
  onCategoryToggle,
  onApplyFilters, 
  onPageChange, 
  onEdit, 
  onView, 
  onDelete,
  onTogglePaid,
  getStatusColor 
}) => {
  return (
    <div className="space-y-6">
      {/* Filters - Admin Only */}
      {isAdmin && (
        <div className="bg-surface-input rounded-lg p-4 border border-line">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-content-muted text-sm mb-2">Search</label>
            <div className="relative">
              <MdSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-content-muted" />
              <input
                type="text"
                placeholder="Search expenses..."
                value={filters.search}
                onChange={(e) => onFilterChange("search", e.target.value)}
                className="w-full bg-surface text-content border border-line rounded-lg pl-10 pr-4 py-2 focus:outline-none focus:border-brand"
              />
            </div>
          </div>

          <div className="md:col-span-2 lg:col-span-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <label className="block text-content-muted text-sm">Categories</label>
              {filters.categories.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onFilterChange("categories", [])}
                  className="text-xs text-brand hover:text-brand-hover transition-colors"
                >
                  Clear all
                </button>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2 max-h-28 overflow-y-auto rounded-lg border border-line bg-surface p-3">
              {categories.length === 0 ? (
                <span className="text-sm text-content-subtle">No categories available</span>
              ) : (
                categories.map((cat) => {
                  const isSelected = filters.categories.includes(cat._id);
                  return (
                    <button
                      key={cat._id}
                      type="button"
                      onClick={() => onCategoryToggle(cat._id)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        isSelected
                          ? "border-brand bg-brand/20 text-brand"
                          : "border-line text-content-muted hover:border-[#555555] hover:text-content"
                      }`}
                    >
                      <span
                        className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle"
                        style={{ backgroundColor: cat.color || "#6B7280" }}
                      />
                      {cat.name}
                    </button>
                  );
                })
              )}
            </div>
            {filters.categories.length > 0 ? (
              <p className="mt-1 text-xs text-content-subtle">
                {filters.categories.length} categor{filters.categories.length === 1 ? "y" : "ies"} selected
              </p>
            ) : (
              <p className="mt-1 text-xs text-content-subtle">All categories</p>
            )}
          </div>

          <div>
            <label className="block text-content-muted text-sm mb-2">Vendor</label>
            <select
              value={filters.vendor}
              onChange={(e) => onFilterChange("vendor", e.target.value)}
              className="w-full bg-surface text-content border border-line rounded-lg px-4 py-2 focus:outline-none focus:border-brand"
            >
              <option value="all">All Vendors</option>
              {vendors.map((vendor) => (
                <option key={vendor._id} value={vendor._id}>{vendor.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-content-muted text-sm mb-2">Payment Status</label>
            <select
              value={filters.paymentStatus}
              onChange={(e) => onFilterChange("paymentStatus", e.target.value)}
              className="w-full bg-surface text-content border border-line rounded-lg px-4 py-2 focus:outline-none focus:border-brand"
            >
              <option value="all">All Status</option>
              {toOptions(SPENDING_PAYMENT_STATUS_LABEL).map(({ value, label }) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
          <div>
            <label className="block text-content-muted text-sm mb-2">Start Date</label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => onFilterChange("startDate", e.target.value)}
              className="w-full bg-surface text-content border border-line rounded-lg px-4 py-2 focus:outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="block text-content-muted text-sm mb-2">End Date</label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => onFilterChange("endDate", e.target.value)}
              className="w-full bg-surface text-content border border-line rounded-lg px-4 py-2 focus:outline-none focus:border-brand"
            />
          </div>
        </div>
        
        <div className="mt-4 flex justify-end">
          <button
            onClick={onApplyFilters}
            className="bg-brand hover:bg-brand-hover text-content px-6 py-2 rounded-lg font-semibold transition-colors"
          >
            Apply Filters
          </button>
        </div>
        </div>
      )}

      {!loading && filterSummary.totalCount > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-surface-input px-4 py-3">
          <div>
            <p className="text-xs text-content-muted">Filtered total</p>
            <p className="text-xl font-bold text-brand">{formatVND(filterSummary.totalAmount)}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-content-muted">Records</p>
            <p className="text-lg font-semibold text-content">{filterSummary.totalCount}</p>
          </div>
        </div>
      ) : null}

      {/* Spending List */}
      <div className="bg-surface-input rounded-lg border border-line overflow-hidden">
        {loading ? (
          <LoadingState message="Loading spending records..." size="sm" />
        ) : spending.length === 0 ? (
          <EmptyState
            icon={MdAccountBalanceWallet}
            variant="rich"
            title="No spending records found"
            message="Add your first expense to get started"
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full">
                <thead className="bg-surface">
                  <tr>
                    <th className="text-left p-4 text-content font-semibold">Title</th>
                    <th className="text-left p-4 text-content font-semibold">Amount</th>
                    <th className="text-left p-4 text-content font-semibold">Category</th>
                    <th className="text-left p-4 text-content font-semibold">Vendor</th>
                    <th className="text-left p-4 text-content font-semibold">Payment Date</th>
                    <th className="text-left p-4 text-content font-semibold">Status</th>
                    <th className="text-left p-4 text-content font-semibold">Created By</th>
                    <th className="text-left p-4 text-content font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {spending.map((item) => (
                    <tr key={item._id} className="border-t border-line hover:bg-surface-hover">
                      <td className="p-4">
                        <div>
                          <p className="text-content font-medium">{item.title}</p>
                        </div>
                      </td>
                      <td className="p-4">
                        <p className="text-content font-semibold">{formatVND(item.amount)}</p>
                      </td>
                      <td className="p-4">
                        {item.category && (
                          <span
                            className="px-2 py-1 rounded text-xs font-medium text-white"
                            style={{ backgroundColor: item.category.color || '#6B7280' }}
                          >
                            {item.category.name}
                          </span>
                        )}
                      </td>
                      <td className="p-4">
                        <p className="text-content">{item.vendor?.name || item.vendorName || '-'}</p>
                      </td>
                      <td className="p-4">
                        <p className="text-content">
                          {item.paymentDate ? formatInstantLocal(item.paymentDate, "date") : 'Not set'}
                        </p>
                      </td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded text-xs font-medium text-white ${getStatusColor(item.paymentStatus)}`}>
                          {item.paymentStatus.charAt(0).toUpperCase() + item.paymentStatus.slice(1)}
                        </span>
                      </td>
                      <td className="p-4">
                        <div>
                          <p className="text-content">{item.createdBy?.name || 'N/A'}</p>
                          {item.createdBy?.role && (
                            <p className="text-content-muted text-xs">{item.createdBy.role}</p>
                          )}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => onTogglePaid(item)}
                            className={`transition-colors ${
                              item.paymentStatus === SPENDING_PAYMENT_STATUS.PAID 
                                ? "text-green-500 hover:text-green-600" 
                                : "text-content-muted hover:text-green-500"
                            }`}
                            title={item.paymentStatus === SPENDING_PAYMENT_STATUS.PAID ? "Mark as Unpaid" : "Mark as Paid"}
                          >
                            {item.paymentStatus === SPENDING_PAYMENT_STATUS.PAID ? <MdCheckCircle size={20} /> : <MdRadioButtonUnchecked size={20} />}
                          </button>
                          <button
                            onClick={() => onView(item)}
                            className="text-content-muted hover:text-brand transition-colors"
                            title="View"
                          >
                            <MdVisibility />
                          </button>
                          <button
                            onClick={() => onEdit(item)}
                            className="text-content-muted hover:text-brand transition-colors"
                            title="Edit"
                          >
                            <MdEdit />
                          </button>
                          <button
                            onClick={() => onDelete(item._id)}
                            className="text-content-muted hover:text-red-500 transition-colors"
                            title="Delete"
                          >
                            <MdDelete />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="lg:hidden space-y-4 p-4">
              {spending.map((item) => (
                <div key={item._id} className="bg-surface rounded-lg p-4 border border-line">
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex-1">
                      <h3 className="text-content font-semibold">{item.title}</h3>
                    </div>
                    <span className={`px-2 py-1 rounded text-xs font-medium text-white ${getStatusColor(item.paymentStatus)}`}>
                      {item.paymentStatus.charAt(0).toUpperCase() + item.paymentStatus.slice(1)}
                    </span>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 mb-3">
                    <div>
                      <p className="text-content-muted text-xs">Amount</p>
                      <p className="text-content font-semibold">{formatVND(item.amount)}</p>
                    </div>
                    <div>
                      <p className="text-content-muted text-xs">Payment Date</p>
                      <p className="text-content">
                        {item.paymentDate ? formatInstantLocal(item.paymentDate, "date") : 'Not set'}
                      </p>
                    </div>
                    <div>
                      <p className="text-content-muted text-xs">Created By</p>
                      <p className="text-content">{item.createdBy?.name || 'N/A'}</p>
                      {item.createdBy?.role && (
                        <p className="text-content-muted text-xs">{item.createdBy.role}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      {item.category && (
                        <span
                          className="px-2 py-1 rounded text-xs font-medium text-white"
                          style={{ backgroundColor: item.category.color || '#6B7280' }}
                        >
                          {item.category.name}
                        </span>
                      )}
                      {item.vendor?.name && (
                        <span className="text-content-muted text-xs">{item.vendor.name}</span>
                      )}
                    </div>
                    
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onTogglePaid(item)}
                        className={`transition-colors p-1 ${
                          item.paymentStatus === SPENDING_PAYMENT_STATUS.PAID 
                            ? "text-green-500 hover:text-green-600" 
                            : "text-content-muted hover:text-green-500"
                        }`}
                        title={item.paymentStatus === SPENDING_PAYMENT_STATUS.PAID ? "Mark as Unpaid" : "Mark as Paid"}
                      >
                        {item.paymentStatus === SPENDING_PAYMENT_STATUS.PAID ? <MdCheckCircle size={20} /> : <MdRadioButtonUnchecked size={20} />}
                      </button>
                      <button
                        onClick={() => onView(item)}
                        className="text-content-muted hover:text-brand transition-colors p-1"
                      >
                        <MdVisibility />
                      </button>
                      <button
                        onClick={() => onEdit(item)}
                        className="text-content-muted hover:text-brand transition-colors p-1"
                      >
                        <MdEdit />
                      </button>
                      <button
                        onClick={() => onDelete(item._id)}
                        className="text-content-muted hover:text-red-500 transition-colors p-1"
                      >
                        <MdDelete />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="p-4 border-t border-line flex justify-between items-center">
                <p className="text-content-muted text-sm">
                  Showing {((pagination.currentPage - 1) * pagination.limit) + 1} to {Math.min(pagination.currentPage * pagination.limit, pagination.totalCount)} of {pagination.totalCount} records
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onPageChange(pagination.currentPage - 1)}
                    disabled={pagination.currentPage === 1}
                    className="px-3 py-1 bg-surface text-content rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-line"
                  >
                    Previous
                  </button>
                  <span className="text-content-muted text-sm">
                    Page {pagination.currentPage} of {pagination.totalPages}
                  </span>
                  <button
                    onClick={() => onPageChange(pagination.currentPage + 1)}
                    disabled={pagination.currentPage === pagination.totalPages}
                    className="px-3 py-1 bg-surface text-content rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-line"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

SpendingRecords.propTypes = {
  spending: PropTypes.array.isRequired,
  categories: PropTypes.array.isRequired,
  vendors: PropTypes.array.isRequired,
  filters: PropTypes.object.isRequired,
  pagination: PropTypes.object.isRequired,
  filterSummary: PropTypes.shape({
    totalAmount: PropTypes.number,
    totalCount: PropTypes.number,
  }).isRequired,
  loading: PropTypes.bool.isRequired,
  isAdmin: PropTypes.bool.isRequired,
  onFilterChange: PropTypes.func.isRequired,
  onCategoryToggle: PropTypes.func.isRequired,
  onApplyFilters: PropTypes.func.isRequired,
  onPageChange: PropTypes.func.isRequired,
  onEdit: PropTypes.func.isRequired,
  onView: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  onTogglePaid: PropTypes.func.isRequired,
  getStatusColor: PropTypes.func.isRequired
};

// Categories Tab Component
const CategoriesTab = ({ categories, onEdit, onDelete }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {categories.map((category) => (
        <div key={category._id} className="bg-surface-input rounded-lg p-6 border border-line">
          <div className="flex items-center justify-between mb-4">
            <div
              className="w-4 h-4 rounded-full"
              style={{ backgroundColor: category.color }}
            ></div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onEdit(category)}
                className="text-content-muted hover:text-brand transition-colors"
              >
                <MdEdit />
              </button>
              <button
                onClick={() => onDelete(category._id)}
                className="text-content-muted hover:text-red-500 transition-colors"
              >
                <MdDelete />
              </button>
            </div>
          </div>
          <h3 className="text-content font-semibold text-lg mb-2">{category.name}</h3>
          {category.description && (
            <p className="text-content-muted text-sm">{category.description}</p>
          )}
          <div className="mt-4 flex items-center justify-between">
            <span className={`px-2 py-1 rounded text-xs font-medium ${
              category.isActive ? 'bg-green-500 text-white' : 'bg-gray-500 text-white'
            }`}>
              {category.isActive ? 'Active' : 'Inactive'}
            </span>
            <span className="text-content-muted text-xs">
              Created {formatInstantLocal(category.createdAt, "date")}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
};

CategoriesTab.propTypes = {
  categories: PropTypes.array.isRequired,
  onEdit: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired
};

// Vendors Tab Component
const VendorsTab = ({ vendors, onEdit, onView, onDelete }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {vendors.map((vendor) => (
        <div key={vendor._id} className="bg-surface-input rounded-lg p-6 border border-line">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-content font-semibold text-lg">{vendor.name}</h3>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onView(vendor)}
                className="text-content-muted hover:text-brand transition-colors"
              >
                <MdVisibility />
              </button>
              <button
                onClick={() => onEdit(vendor)}
                className="text-content-muted hover:text-brand transition-colors"
              >
                <MdEdit />
              </button>
              <button
                onClick={() => onDelete(vendor._id)}
                className="text-content-muted hover:text-red-500 transition-colors"
              >
                <MdDelete />
              </button>
            </div>
          </div>
          
          {vendor.phone && (
            <p className="text-content-muted text-sm mb-2">
              <strong>Phone:</strong> {vendor.phone}
            </p>
          )}

          <div className="mt-4 flex items-center justify-end">
            <span className={`px-2 py-1 rounded text-xs font-medium ${
              vendor.isActive ? 'bg-green-500 text-white' : 'bg-gray-500 text-white'
            }`}>
              {vendor.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
};

VendorsTab.propTypes = {
  vendors: PropTypes.array.isRequired,
  onEdit: PropTypes.func.isRequired,
  onView: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired
};

// Analytics Tab Component
const AnalyticsTab = ({ dashboardData, loading }) => {
  if (loading) {
    return <LoadingState message="Loading analytics..." />;
  }

  if (!dashboardData) {
    return (
      <div className="text-center py-12">
        <MdAnalytics className="mx-auto text-6xl text-content-muted mb-4" />
        <p className="text-content-muted text-lg">No analytics data available</p>
      </div>
    );
  }

  const { summary, spendingByCategory, spendingByVendor, monthlyTrend, paymentStatusBreakdown } = dashboardData;

  return (
    <div className="space-y-8">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-surface-input rounded-lg p-6 border border-line">
          <div className="flex items-center justify-between mb-4">
            <MdAccountBalanceWallet className="text-2xl text-brand" />
            <span className="text-content-muted text-sm">This Month</span>
          </div>
          <h3 className="text-2xl font-bold text-content mb-1">
            {formatVND(summary?.totalAmount || 0)}
          </h3>
          <p className="text-content-muted text-sm">Total Spending</p>
        </div>

        <div className="bg-surface-input rounded-lg p-6 border border-line">
          <div className="flex items-center justify-between mb-4">
            <MdReceipt className="text-2xl text-[#10B981]" />
            <span className="text-content-muted text-sm">Records</span>
          </div>
          <h3 className="text-2xl font-bold text-content mb-1">
            {summary?.count || 0}
          </h3>
          <p className="text-content-muted text-sm">Total Records</p>
        </div>

        <div className="bg-surface-input rounded-lg p-6 border border-line">
          <div className="flex items-center justify-between mb-4">
            <MdPayment className="text-2xl text-[#EF4444]" />
            <span className="text-content-muted text-sm">Pending</span>
          </div>
          <h3 className="text-2xl font-bold text-content mb-1">
            {formatVND(paymentStatusBreakdown?.find(item => item._id === SPENDING_PAYMENT_STATUS.PENDING)?.totalAmount || 0)}
          </h3>
          <p className="text-content-muted text-sm">Pending Payments</p>
        </div>

        <div className="bg-surface-input rounded-lg p-6 border border-line">
          <div className="flex items-center justify-between mb-4">
            <MdDateRange className="text-2xl text-[#8B5CF6]" />
            <span className="text-content-muted text-sm">Average</span>
          </div>
          <h3 className="text-2xl font-bold text-content mb-1">
            {formatVND(summary?.avgAmount || 0)}
          </h3>
          <p className="text-content-muted text-sm">Avg per Record</p>
        </div>
      </div>

      {/* Payment Status & Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-surface-input rounded-lg p-6 border border-line">
          <h3 className="text-content font-semibold text-lg mb-4">Payment Status</h3>
          <div className="space-y-3">
            {paymentStatusBreakdown?.map((item) => (
              <div key={item._id} className="flex items-center justify-between py-2 border-b border-line last:border-b-0">
                <div>
                  <p className="text-content font-medium capitalize">{item._id}</p>
                  <p className="text-content-muted text-sm">{item.count} records</p>
                </div>
                <div className="text-right">
                  <p className="text-content font-semibold">{formatVND(item.totalAmount)}</p>
                  <div className={`w-3 h-3 rounded-full inline-block ml-2 ${
                    item._id === SPENDING_PAYMENT_STATUS.PAID ? 'bg-green-500' : 
                    item._id === SPENDING_PAYMENT_STATUS.PENDING ? 'bg-yellow-500' : 'bg-red-500'
                  }`}></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-surface-input rounded-lg p-6 border border-line">
          <h3 className="text-content font-semibold text-lg mb-4">Monthly Trend</h3>
          <div className="space-y-3">
            {monthlyTrend?.map((item) => (
              <div key={`${item._id.year}-${item._id.month}`} className="flex items-center justify-between py-2 border-b border-line last:border-b-0">
                <div>
                  <p className="text-content font-medium">
                    {formatCalendarMonth(item._id.year, item._id.month, "long")}
                  </p>
                  <p className="text-content-muted text-sm">{item.count} records</p>
                </div>
                <div className="text-right">
                  <p className="text-content font-semibold">{formatVND(item.totalAmount)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Categories & Vendors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-surface-input rounded-lg p-6 border border-line">
          <h3 className="text-content font-semibold text-lg mb-4">Top Categories</h3>
          <div className="space-y-3">
            {spendingByCategory?.slice(0, 5).map((item) => (
              <div key={item._id} className="flex items-center justify-between py-2 border-b border-line last:border-b-0">
                <div>
                  <p className="text-content font-medium">{item.categoryName}</p>
                  <p className="text-content-muted text-sm">{item.count} records</p>
                </div>
                <div className="text-right">
                  <p className="text-content font-semibold">{formatVND(item.totalAmount)}</p>
                  <p className="text-content-muted text-xs">Avg: {formatVND(item.avgAmount)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-surface-input rounded-lg p-6 border border-line">
          <h3 className="text-content font-semibold text-lg mb-4">Top Vendors</h3>
          <div className="space-y-3">
            {spendingByVendor?.length > 0 ? spendingByVendor.map((item) => (
              <div key={item._id} className="flex items-center justify-between py-2 border-b border-line last:border-b-0">
                <div>
                  <p className="text-content font-medium">{item.vendorName}</p>
                  <p className="text-content-muted text-sm">{item.count} records</p>
                </div>
                <div className="text-right">
                  <p className="text-content font-semibold">{formatVND(item.totalAmount)}</p>
                  <p className="text-content-muted text-xs">Avg: {formatVND(item.avgAmount)}</p>
                </div>
              </div>
            )) : (
              <p className="text-content-muted text-center py-4">No vendor data available</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

AnalyticsTab.propTypes = {
  dashboardData: PropTypes.object,
  loading: PropTypes.bool.isRequired
};

export default SpendingManager;
