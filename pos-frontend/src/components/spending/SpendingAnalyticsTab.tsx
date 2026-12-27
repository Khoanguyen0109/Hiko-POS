import type { ReactElement } from "react";
import { MdAccountBalanceWallet, MdAnalytics, MdDateRange, MdPayment, MdReceipt } from "react-icons/md";
import LoadingState from "@/components/shared/LoadingState";
import { SPENDING_PAYMENT_STATUS } from "@/constants/spending";
import { formatCalendarMonth } from "@/shared/lib/date";
import { formatVND } from "@/shared/lib/money";
import type { SpendingAnalytics } from "@/types/spending";

interface SpendingAnalyticsTabProps {
  dashboardData: SpendingAnalytics | undefined;
  loading: boolean;
}

/** The "Analytics" tab of the spending manager: this month's totals and breakdowns. */
export const SpendingAnalyticsTab = ({ dashboardData, loading }: SpendingAnalyticsTabProps): ReactElement => {
  if (loading) return <LoadingState message="Loading analytics..." />;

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
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-surface-input rounded-lg p-6 border border-line">
          <div className="flex items-center justify-between mb-4">
            <MdAccountBalanceWallet className="text-2xl text-brand" />
            <span className="text-content-muted text-sm">This Month</span>
          </div>
          <h3 className="text-2xl font-bold text-content mb-1">{formatVND(summary?.totalAmount || 0)}</h3>
          <p className="text-content-muted text-sm">Total Spending</p>
        </div>

        <div className="bg-surface-input rounded-lg p-6 border border-line">
          <div className="flex items-center justify-between mb-4">
            <MdReceipt className="text-2xl text-[#10B981]" />
            <span className="text-content-muted text-sm">Records</span>
          </div>
          <h3 className="text-2xl font-bold text-content mb-1">{summary?.count || 0}</h3>
          <p className="text-content-muted text-sm">Total Records</p>
        </div>

        <div className="bg-surface-input rounded-lg p-6 border border-line">
          <div className="flex items-center justify-between mb-4">
            <MdPayment className="text-2xl text-[#EF4444]" />
            <span className="text-content-muted text-sm">Pending</span>
          </div>
          <h3 className="text-2xl font-bold text-content mb-1">
            {formatVND(paymentStatusBreakdown?.find((item) => item._id === SPENDING_PAYMENT_STATUS.PENDING)?.totalAmount || 0)}
          </h3>
          <p className="text-content-muted text-sm">Pending Payments</p>
        </div>

        <div className="bg-surface-input rounded-lg p-6 border border-line">
          <div className="flex items-center justify-between mb-4">
            <MdDateRange className="text-2xl text-[#8B5CF6]" />
            <span className="text-content-muted text-sm">Average</span>
          </div>
          <h3 className="text-2xl font-bold text-content mb-1">{formatVND(summary?.avgAmount || 0)}</h3>
          <p className="text-content-muted text-sm">Avg per Record</p>
        </div>
      </div>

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
                  <div
                    className={`w-3 h-3 rounded-full inline-block ml-2 ${
                      item._id === SPENDING_PAYMENT_STATUS.PAID ? "bg-green-500" : item._id === SPENDING_PAYMENT_STATUS.PENDING ? "bg-yellow-500" : "bg-red-500"
                    }`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-surface-input rounded-lg p-6 border border-line">
          <h3 className="text-content font-semibold text-lg mb-4">Monthly Trend</h3>
          <div className="space-y-3">
            {monthlyTrend?.map((item) => (
              <div
                key={item._id ? `${item._id.year}-${item._id.month}` : "unknown"}
                className="flex items-center justify-between py-2 border-b border-line last:border-b-0"
              >
                <div>
                  <p className="text-content font-medium">{item._id ? formatCalendarMonth(item._id.year, item._id.month, "long") : "Unknown"}</p>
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
            {spendingByVendor && spendingByVendor.length > 0 ? (
              spendingByVendor.map((item) => (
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
              ))
            ) : (
              <p className="text-content-muted text-center py-4">No vendor data available</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
