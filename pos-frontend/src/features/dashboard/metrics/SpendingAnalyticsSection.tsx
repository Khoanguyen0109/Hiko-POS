import type { ReactElement } from "react";
import { MdAccountBalanceWallet, MdAnalytics, MdDateRange, MdPayment, MdReceipt } from "react-icons/md";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/shared/LoadingState";
import StoreSummariesTable from "@/features/dashboard/metrics/StoreSummariesTable";
import { SPENDING_PAYMENT_STATUS } from "@/constants/spending";
import { formatCalendarMonth } from "@/shared/lib/date";
import { formatVND } from "@/shared/lib/money";
import type { SpendingAnalytics } from "@/types/spending";

interface SpendingAnalyticsSectionProps {
  dashboardData: SpendingAnalytics | undefined;
  loading: boolean;
  error?: string;
  periodLabel?: string;
}

/** The "Spending" tab of the admin dashboard. */
export const SpendingAnalyticsSection = ({
  dashboardData,
  loading,
  error,
  periodLabel = "This Month",
}: SpendingAnalyticsSectionProps): ReactElement => {
  if (loading) return <LoadingState message="Loading analytics..." />;

  if (error) {
    return <EmptyState icon={MdAnalytics} variant="rich" title="Error loading analytics" message={error} />;
  }

  if (!dashboardData) {
    return (
      <EmptyState
        icon={MdAnalytics}
        variant="rich"
        title="No analytics data available"
        message="Try creating some spending records first"
      />
    );
  }

  const { summary, spendingByCategory, spendingByVendor, monthlyTrend, paymentStatusBreakdown, storeSummaries, scope } =
    dashboardData;
  const latestMonth = monthlyTrend?.length ? monthlyTrend[monthlyTrend.length - 1] : null;

  return (
    <div className="container mx-auto px-4 md:px-6">
      <div className="space-y-4 sm:space-y-6 lg:space-y-8">
        {scope === "all" && <p className="text-sm text-content-muted">All stores · aggregated spending analytics</p>}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
          <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <MdAccountBalanceWallet className="text-xl sm:text-2xl text-brand" />
              <span className="text-content-muted text-xs sm:text-sm">{periodLabel}</span>
            </div>
            <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-content mb-1">
              {formatVND(summary?.totalAmount || 0)}
            </h3>
            <p className="text-content-muted text-xs sm:text-sm">Total Spending</p>
          </div>

          <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <MdReceipt className="text-xl sm:text-2xl text-[#10B981]" />
              <span className="text-content-muted text-xs sm:text-sm">{periodLabel}</span>
            </div>
            <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-content mb-1">{summary?.count || 0}</h3>
            <p className="text-content-muted text-xs sm:text-sm">Total Records</p>
          </div>

          <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <MdPayment className="text-xl sm:text-2xl text-[#EF4444]" />
              <span className="text-content-muted text-xs sm:text-sm">Pending</span>
            </div>
            <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-content mb-1">
              {formatVND(
                paymentStatusBreakdown?.find((item) => item._id === SPENDING_PAYMENT_STATUS.PENDING)?.totalAmount || 0
              )}
            </h3>
            <p className="text-content-muted text-xs sm:text-sm">Pending Payments</p>
          </div>

          <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <MdDateRange className="text-xl sm:text-2xl text-[#8B5CF6]" />
              <span className="text-content-muted text-xs sm:text-sm">Latest</span>
            </div>
            <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-content mb-1">
              {formatVND(latestMonth?.totalAmount || 0)}
            </h3>
            <p className="text-content-muted text-xs sm:text-sm">Latest Month</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 lg:gap-8">
          <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
            <h3 className="text-content font-semibold text-base sm:text-lg mb-3 sm:mb-4">Payment Status</h3>
            <div className="space-y-2 sm:space-y-3">
              {paymentStatusBreakdown?.map((item) => (
                <div key={item._id} className="flex items-center justify-between py-2 border-b border-line last:border-b-0">
                  <div className="flex-1 min-w-0">
                    <p className="text-content font-medium capitalize text-sm sm:text-base truncate">{item._id}</p>
                    <p className="text-content-muted text-xs sm:text-sm">{item.count} records</p>
                  </div>
                  <div className="text-right flex items-center gap-2">
                    <div>
                      <p className="text-content font-semibold text-sm sm:text-base">{formatVND(item.totalAmount)}</p>
                    </div>
                    <div
                      className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full flex-shrink-0 ${
                        item._id === SPENDING_PAYMENT_STATUS.PAID
                          ? "bg-green-500"
                          : item._id === SPENDING_PAYMENT_STATUS.PENDING
                            ? "bg-yellow-500"
                            : "bg-red-500"
                      }`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
            <h3 className="text-content font-semibold text-base sm:text-lg mb-3 sm:mb-4">Categories</h3>
            <div className="space-y-2 sm:space-y-3">
              {spendingByCategory && spendingByCategory.length > 0 ? (
                spendingByCategory.map((item) => (
                  <div key={item._id} className="flex items-center justify-between py-2 border-b border-line last:border-b-0">
                    <div className="flex-1 min-w-0 pr-2">
                      <p className="text-content font-medium text-sm sm:text-base truncate">{item.categoryName}</p>
                      <p className="text-content-muted text-xs sm:text-sm">{item.count} records</p>
                    </div>
                    <div className="text-right">
                      <p className="text-content font-semibold text-sm sm:text-base whitespace-nowrap">{formatVND(item.totalAmount)}</p>
                      <p className="text-content-muted text-xs">Avg: {formatVND(item.avgAmount)}</p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-content-muted text-center py-4 text-sm">No category data available</p>
              )}
            </div>
          </div>
        </div>

        {storeSummaries && storeSummaries.length > 0 && (
          <StoreSummariesTable
            title="Spending by Store"
            summaries={storeSummaries}
            columns={[
              { key: "totalAmount", label: "Total", format: (row: { totalAmount?: number }) => formatVND(row.totalAmount || 0) },
              { key: "count", label: "Records" },
              { key: "pendingAmount", label: "Pending", format: (row: { pendingAmount?: number }) => formatVND(row.pendingAmount || 0) },
            ]}
          />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 lg:gap-8">
          <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
            <h3 className="text-content font-semibold text-base sm:text-lg mb-3 sm:mb-4">Top Vendors</h3>
            <div className="space-y-2 sm:space-y-3">
              {spendingByVendor && spendingByVendor.length > 0 ? (
                spendingByVendor.map((item) => (
                  <div key={item._id} className="flex items-center justify-between py-2 border-b border-line last:border-b-0">
                    <div className="flex-1 min-w-0 pr-2">
                      <p className="text-content font-medium text-sm sm:text-base truncate">{item.vendorName}</p>
                      <p className="text-content-muted text-xs sm:text-sm">{item.count} records</p>
                    </div>
                    <div className="text-right">
                      <p className="text-content font-semibold text-sm sm:text-base whitespace-nowrap">{formatVND(item.totalAmount)}</p>
                      <p className="text-content-muted text-xs">Avg: {formatVND(item.avgAmount)}</p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-content-muted text-center py-4 text-sm">No vendor data available</p>
              )}
            </div>
          </div>

          <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
            <h3 className="text-content font-semibold text-base sm:text-lg mb-3 sm:mb-4">Monthly Trend</h3>
            <div className="space-y-2 sm:space-y-3">
              {monthlyTrend?.map((item, index) => (
                <div
                  key={item._id ? `${item._id.year}-${item._id.month}` : index}
                  className="flex items-center justify-between py-2 border-b border-line last:border-b-0"
                >
                  <div className="flex-1 min-w-0 pr-2">
                    <p className="text-content font-medium text-sm sm:text-base">
                      {item._id
                        ? formatCalendarMonth(item._id.year, item._id.month, window.innerWidth < 640 ? "short" : "long")
                        : "Unknown"}
                    </p>
                    <p className="text-content-muted text-xs sm:text-sm">{item.count} records</p>
                  </div>
                  <div className="text-right">
                    <p className="text-content font-semibold text-sm sm:text-base whitespace-nowrap">{formatVND(item.totalAmount)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
