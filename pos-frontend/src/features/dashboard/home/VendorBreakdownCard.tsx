import type { ReactElement } from "react";
import { MdStore, MdStorefront } from "react-icons/md";
import { VENDOR } from "@/constants/order";
import { formatVND } from "@/shared/lib/money";
import type { OrderStats } from "./useHomeData";

interface VendorBreakdownCardProps {
  loading: boolean;
  todayStats: OrderStats;
}

const platformShare = (earnings: number, totalEarnings: number): string =>
  `${((earnings / totalEarnings) * 100 || 0).toFixed(1)}%`;

/** Today's earnings broken down by delivery platform, direct orders included. */
export const VendorBreakdownCard = ({ loading, todayStats }: VendorBreakdownCardProps): ReactElement => {
  const { vendorBreakdown, totalEarnings } = todayStats;

  return (
    <div className="px-4 sm:px-8 mt-6">
      <div className="bg-surface-input rounded-lg p-6 border border-line">
        <div className="flex items-center gap-2 mb-4">
          <MdStore className="text-brand" size={20} />
          <h2 className="text-content text-lg font-semibold">Income by Platform</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-surface-raised rounded-lg p-4 border border-line">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <MdStorefront className="text-green-400" size={18} />
                <span className="text-content font-medium text-sm">Direct</span>
              </div>
              <span className="text-xs text-content-muted bg-line px-2 py-1 rounded-full">
                {loading ? "..." : `${vendorBreakdown[VENDOR.NONE].orders} orders`}
              </span>
            </div>
            <div className="text-green-400 font-bold text-lg">
              {loading ? "..." : formatVND(vendorBreakdown[VENDOR.NONE].earnings)}
            </div>
            <div className="text-xs text-content-muted mt-1">Restaurant orders</div>
          </div>

          <div className="bg-surface-raised rounded-lg p-4 border border-line">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <MdStore className="text-orange-400" size={18} />
                <span className="text-content font-medium text-sm">Shopee</span>
              </div>
              <span className="text-xs text-content-muted bg-line px-2 py-1 rounded-full">
                {loading ? "..." : `${vendorBreakdown[VENDOR.SHOPEE].orders} orders`}
              </span>
            </div>
            <div className="text-orange-400 font-bold text-lg">
              {loading ? "..." : formatVND(vendorBreakdown[VENDOR.SHOPEE].earnings)}
            </div>
            <div className="text-xs text-content-muted mt-1">Shopee Food delivery</div>
          </div>

          <div className="bg-surface-raised rounded-lg p-4 border border-line">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <MdStore className="text-blue-400" size={18} />
                <span className="text-content font-medium text-sm">Grab</span>
              </div>
              <span className="text-xs text-content-muted bg-line px-2 py-1 rounded-full">
                {loading ? "..." : `${vendorBreakdown[VENDOR.GRAB].orders} orders`}
              </span>
            </div>
            <div className="text-blue-400 font-bold text-lg">
              {loading ? "..." : formatVND(vendorBreakdown[VENDOR.GRAB].earnings)}
            </div>
            <div className="text-xs text-content-muted mt-1">Grab Food delivery</div>
          </div>

          <div className="bg-surface-raised rounded-lg p-4 border border-line">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <MdStore className="text-purple-400" size={18} />
                <span className="text-content font-medium text-sm">BeFood</span>
              </div>
              <span className="text-xs text-content-muted bg-line px-2 py-1 rounded-full">
                {loading ? "..." : `${vendorBreakdown[VENDOR.BE_FOOD].orders} orders`}
              </span>
            </div>
            <div className="text-purple-400 font-bold text-lg">
              {loading ? "..." : formatVND(vendorBreakdown[VENDOR.BE_FOOD].earnings)}
            </div>
            <div className="text-xs text-content-muted mt-1">BeFood delivery</div>
          </div>

          <div className="bg-surface-raised rounded-lg p-4 border border-line">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <MdStore className="text-teal-400" size={18} />
                <span className="text-content font-medium text-sm">XanhSM</span>
              </div>
              <span className="text-xs text-content-muted bg-line px-2 py-1 rounded-full">
                {loading ? "..." : `${vendorBreakdown[VENDOR.XANH_SM].orders} orders`}
              </span>
            </div>
            <div className="text-teal-400 font-bold text-lg">
              {loading ? "..." : formatVND(vendorBreakdown[VENDOR.XANH_SM].earnings)}
            </div>
            <div className="text-xs text-content-muted mt-1">XanhSM delivery</div>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-line">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm">
            <span className="text-content-muted">Platform Distribution:</span>
            <div className="flex flex-wrap items-center gap-2 sm:gap-4">
              <span className="text-green-400">
                Direct: {loading ? "..." : platformShare(vendorBreakdown[VENDOR.NONE].earnings, totalEarnings)}
              </span>
              <span className="text-orange-400">
                Shopee: {loading ? "..." : platformShare(vendorBreakdown[VENDOR.SHOPEE].earnings, totalEarnings)}
              </span>
              <span className="text-blue-400">
                Grab: {loading ? "..." : platformShare(vendorBreakdown[VENDOR.GRAB].earnings, totalEarnings)}
              </span>
              <span className="text-purple-400">
                BeFood: {loading ? "..." : platformShare(vendorBreakdown[VENDOR.BE_FOOD].earnings, totalEarnings)}
              </span>
              <span className="text-teal-400">
                XanhSM: {loading ? "..." : platformShare(vendorBreakdown[VENDOR.XANH_SM].earnings, totalEarnings)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
