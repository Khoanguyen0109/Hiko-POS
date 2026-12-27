import type { ReactElement } from "react";
import { MdAccountBalanceWallet, MdCheckCircle, MdDelete, MdEdit, MdRadioButtonUnchecked, MdSearch, MdVisibility } from "react-icons/md";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/shared/LoadingState";
import { SPENDING_PAYMENT_STATUS, SPENDING_PAYMENT_STATUS_LABEL } from "@/constants/spending";
import { toOptions } from "@/shared/lib/options";
import { formatInstantLocal } from "@/shared/lib/date";
import { formatVND } from "@/shared/lib/money";
import type { Spending, SpendingCategory, SpendingVendor } from "@/types/spending";
import type { SpendingLocalFilters, SpendingPagination } from "./useSpendingManagerData";

const statusColor = (status: Spending["paymentStatus"]): string => {
  switch (status) {
    case SPENDING_PAYMENT_STATUS.PAID:
      return "bg-green-500";
    case SPENDING_PAYMENT_STATUS.PENDING:
      return "bg-yellow-500";
    case SPENDING_PAYMENT_STATUS.OVERDUE:
      return "bg-red-500";
    case SPENDING_PAYMENT_STATUS.CANCELLED:
      return "bg-gray-500";
    default:
      return "bg-gray-500";
  }
};

interface SpendingRecordsSectionProps {
  spending: Spending[];
  categories: SpendingCategory[];
  vendors: SpendingVendor[];
  filters: SpendingLocalFilters;
  pagination: SpendingPagination;
  filterSummary: { totalAmount: number; totalCount: number };
  loading: boolean;
  isAdmin: boolean;
  onFilterChange: (key: keyof SpendingLocalFilters, value: string | string[]) => void;
  onCategoryToggle: (categoryId: string) => void;
  onApplyFilters: () => void;
  onPageChange: (page: number) => void;
  onEdit: (item: Spending) => void;
  onView: (item: Spending) => void;
  onDelete: (id: string) => void;
  onTogglePaid: (item: Spending) => void;
}

/** The "Spending" tab: filters (admin only), the list of expenses, and pagination. */
export const SpendingRecordsSection = ({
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
}: SpendingRecordsSectionProps): ReactElement => (
  <div className="space-y-6">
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
                      <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ backgroundColor: cat.color || "#6B7280" }} />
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
                <option key={vendor._id} value={vendor._id}>
                  {vendor.name}
                </option>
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
                <option key={value} value={value}>
                  {label}
                </option>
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
          <button onClick={onApplyFilters} className="bg-brand hover:bg-brand-hover text-content px-6 py-2 rounded-lg font-semibold transition-colors">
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

    <div className="bg-surface-input rounded-lg border border-line overflow-hidden">
      {loading ? (
        <LoadingState message="Loading spending records..." size="sm" />
      ) : spending.length === 0 ? (
        <EmptyState icon={MdAccountBalanceWallet} variant="rich" title="No spending records found" message="Add your first expense to get started" />
      ) : (
        <>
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
                      <p className="text-content font-medium">{item.title}</p>
                    </td>
                    <td className="p-4">
                      <p className="text-content font-semibold">{formatVND(item.amount)}</p>
                    </td>
                    <td className="p-4">
                      {item.category && (
                        <span className="px-2 py-1 rounded text-xs font-medium text-white" style={{ backgroundColor: item.category.color || "#6B7280" }}>
                          {item.category.name}
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      <p className="text-content">{item.vendor?.name ?? item.vendorName ?? "-"}</p>
                    </td>
                    <td className="p-4">
                      <p className="text-content">{item.paymentDate ? formatInstantLocal(item.paymentDate, "date") : "Not set"}</p>
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded text-xs font-medium text-white ${statusColor(item.paymentStatus)}`}>
                        {item.paymentStatus.charAt(0).toUpperCase() + item.paymentStatus.slice(1)}
                      </span>
                    </td>
                    <td className="p-4">
                      <ByLine createdBy={item.createdBy} />
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onTogglePaid(item)}
                          className={`transition-colors ${
                            item.paymentStatus === SPENDING_PAYMENT_STATUS.PAID ? "text-green-500 hover:text-green-600" : "text-content-muted hover:text-green-500"
                          }`}
                          title={item.paymentStatus === SPENDING_PAYMENT_STATUS.PAID ? "Mark as Unpaid" : "Mark as Paid"}
                        >
                          {item.paymentStatus === SPENDING_PAYMENT_STATUS.PAID ? <MdCheckCircle size={20} /> : <MdRadioButtonUnchecked size={20} />}
                        </button>
                        <button onClick={() => onView(item)} className="text-content-muted hover:text-brand transition-colors" title="View">
                          <MdVisibility />
                        </button>
                        <button onClick={() => onEdit(item)} className="text-content-muted hover:text-brand transition-colors" title="Edit">
                          <MdEdit />
                        </button>
                        <button onClick={() => onDelete(item._id)} className="text-content-muted hover:text-red-500 transition-colors" title="Delete">
                          <MdDelete />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:hidden space-y-4 p-4">
            {spending.map((item) => (
              <div key={item._id} className="bg-surface rounded-lg p-4 border border-line">
                <div className="flex justify-between items-start mb-3">
                  <div className="flex-1">
                    <h3 className="text-content font-semibold">{item.title}</h3>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs font-medium text-white ${statusColor(item.paymentStatus)}`}>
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
                    <p className="text-content">{item.paymentDate ? formatInstantLocal(item.paymentDate, "date") : "Not set"}</p>
                  </div>
                  <div>
                    <p className="text-content-muted text-xs">Created By</p>
                    <ByLine createdBy={item.createdBy} />
                  </div>
                </div>

                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    {item.category && (
                      <span className="px-2 py-1 rounded text-xs font-medium text-white" style={{ backgroundColor: item.category.color || "#6B7280" }}>
                        {item.category.name}
                      </span>
                    )}
                    {item.vendor?.name && <span className="text-content-muted text-xs">{item.vendor.name}</span>}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onTogglePaid(item)}
                      className={`transition-colors p-1 ${
                        item.paymentStatus === SPENDING_PAYMENT_STATUS.PAID ? "text-green-500 hover:text-green-600" : "text-content-muted hover:text-green-500"
                      }`}
                      title={item.paymentStatus === SPENDING_PAYMENT_STATUS.PAID ? "Mark as Unpaid" : "Mark as Paid"}
                    >
                      {item.paymentStatus === SPENDING_PAYMENT_STATUS.PAID ? <MdCheckCircle size={20} /> : <MdRadioButtonUnchecked size={20} />}
                    </button>
                    <button onClick={() => onView(item)} className="text-content-muted hover:text-brand transition-colors p-1">
                      <MdVisibility />
                    </button>
                    <button onClick={() => onEdit(item)} className="text-content-muted hover:text-brand transition-colors p-1">
                      <MdEdit />
                    </button>
                    <button onClick={() => onDelete(item._id)} className="text-content-muted hover:text-red-500 transition-colors p-1">
                      <MdDelete />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="p-4 border-t border-line flex justify-between items-center">
              <p className="text-content-muted text-sm">
                Showing {(pagination.currentPage - 1) * pagination.limit + 1} to{" "}
                {Math.min(pagination.currentPage * pagination.limit, pagination.totalCount)} of {pagination.totalCount} records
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

const ByLine = ({ createdBy }: { createdBy?: Spending["createdBy"] }): ReactElement => (
  <div>
    <p className="text-content">{createdBy?.name ?? "N/A"}</p>
    {createdBy?.role && <p className="text-content-muted text-xs">{createdBy.role}</p>}
  </div>
);
