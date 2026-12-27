import type { ReactElement } from "react";
import { SPENDING_PAYMENT_STATUS } from "@/constants/spending";
import { formatVND } from "@/shared/lib/money";
import type { SpendingAnalytics } from "@/types/spending";

interface MetricsSpendingPanelProps {
  spendingData: SpendingAnalytics;
}

/** The "Spending & Cost Analytics" section at the bottom of the metrics dashboard. */
export const MetricsSpendingPanel = ({ spendingData }: MetricsSpendingPanelProps): ReactElement => (
  <>
    <div className="mt-8 sm:mt-10 lg:mt-12 mb-6 sm:mb-8">
      <h2 className="font-semibold text-content text-lg sm:text-xl mb-1 sm:mb-2">Spending & Cost Analytics</h2>
      <p className="text-xs sm:text-sm text-content-muted">
        Track expenses, vendor spending, and cost breakdown by category
      </p>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-6 sm:mb-8">
      <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
        <div className="flex items-center justify-between mb-3 sm:mb-4">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-red-500/20 rounded-full flex items-center justify-center">
            <span className="text-red-400 text-base sm:text-lg">💰</span>
          </div>
          <span className="text-content-muted text-xs sm:text-sm">Total</span>
        </div>
        <h3 className="text-xl sm:text-2xl font-bold text-content mb-1">{formatVND(spendingData.summary?.totalAmount ?? 0)}</h3>
        <p className="text-content-muted text-xs sm:text-sm">Total Spending</p>
      </div>

      <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
        <div className="flex items-center justify-between mb-3 sm:mb-4">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-blue-500/20 rounded-full flex items-center justify-center">
            <span className="text-blue-400 text-base sm:text-lg">📊</span>
          </div>
          <span className="text-content-muted text-xs sm:text-sm">Records</span>
        </div>
        <h3 className="text-xl sm:text-2xl font-bold text-content mb-1">{spendingData.summary?.count ?? 0}</h3>
        <p className="text-content-muted text-xs sm:text-sm">Spending Records</p>
      </div>

      <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
        <div className="flex items-center justify-between mb-3 sm:mb-4">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-yellow-500/20 rounded-full flex items-center justify-center">
            <span className="text-yellow-400 text-base sm:text-lg">⏳</span>
          </div>
          <span className="text-content-muted text-xs sm:text-sm">Pending</span>
        </div>
        <h3 className="text-xl sm:text-2xl font-bold text-content mb-1">
          {formatVND(spendingData.paymentStatusBreakdown?.find((item) => item._id === SPENDING_PAYMENT_STATUS.PENDING)?.totalAmount ?? 0)}
        </h3>
        <p className="text-content-muted text-xs sm:text-sm">Pending Payments</p>
      </div>

      <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
        <div className="flex items-center justify-between mb-3 sm:mb-4">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-green-500/20 rounded-full flex items-center justify-center">
            <span className="text-green-400 text-base sm:text-lg">📈</span>
          </div>
          <span className="text-content-muted text-xs sm:text-sm">Average</span>
        </div>
        <h3 className="text-xl sm:text-2xl font-bold text-content mb-1">{formatVND(spendingData.summary?.avgAmount ?? 0)}</h3>
        <p className="text-content-muted text-xs sm:text-sm">Avg per Record</p>
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
      <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
        <h3 className="text-content font-semibold text-base sm:text-lg mb-3 sm:mb-4">Top Spending Categories</h3>
        <div className="space-y-3 sm:space-y-4">
          {spendingData.spendingByCategory?.slice(0, 5).map((category, index) => (
            <div key={category._id} className="flex items-center justify-between">
              <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center text-white text-xs sm:text-sm font-bold flex-shrink-0">
                  {index + 1}
                </div>
                <div className="min-w-0">
                  <p className="text-content font-medium text-sm sm:text-base truncate">{category.categoryName}</p>
                  <p className="text-content-muted text-xs sm:text-sm">{category.count} records</p>
                </div>
              </div>
              <div className="text-right ml-2">
                <p className="text-content font-semibold text-sm sm:text-base whitespace-nowrap">{formatVND(category.totalAmount)}</p>
                <p className="text-content-muted text-xs">Avg: {formatVND(category.avgAmount)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-surface-input rounded-lg p-4 sm:p-5 lg:p-6 border border-line">
        <h3 className="text-content font-semibold text-base sm:text-lg mb-3 sm:mb-4">Payment Status</h3>
        <div className="space-y-3 sm:space-y-4">
          {spendingData.paymentStatusBreakdown?.map((status) => (
            <div key={status._id} className="flex items-center justify-between">
              <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                <div
                  className={`w-3 h-3 sm:w-4 sm:h-4 rounded-full flex-shrink-0 ${
                    status._id === SPENDING_PAYMENT_STATUS.PAID
                      ? "bg-green-500"
                      : status._id === SPENDING_PAYMENT_STATUS.PENDING
                        ? "bg-yellow-500"
                        : "bg-red-500"
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-content font-medium capitalize text-sm sm:text-base">{status._id}</p>
                  <p className="text-content-muted text-xs sm:text-sm">{status.count} records</p>
                </div>
              </div>
              <div className="text-right ml-2">
                <p className="text-content font-semibold text-sm sm:text-base whitespace-nowrap">{formatVND(status.totalAmount)}</p>
                <p className="text-content-muted text-xs">
                  {((status.totalAmount / (spendingData.summary?.totalAmount || 1)) * 100).toFixed(1)}%
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  </>
);
