import type { ReactElement } from "react";
import { MdLocalOffer } from "react-icons/md";
import { formatVND } from "@/shared/lib/money";
import type { OrderStats } from "./useHomeData";

interface DiscountSummaryCardProps {
  loading: boolean;
  todayStats: OrderStats;
}

/** The promotion, reward and total discount given today. */
export const DiscountSummaryCard = ({ loading, todayStats }: DiscountSummaryCardProps): ReactElement => (
  <div className="px-4 sm:px-8 mt-3">
    <div className="bg-surface-input rounded-lg p-4 border border-line">
      <div className="flex items-center gap-2 mb-3">
        <MdLocalOffer className="text-green-400" size={18} />
        <h2 className="text-content text-sm font-semibold">Discount summary</h2>
        <span className="text-xs text-content-muted bg-line px-2 py-0.5 rounded-full ml-auto">
          {loading ? "..." : `${todayStats.discountedOrders} order${todayStats.discountedOrders === 1 ? "" : "s"}`}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-surface-raised rounded-lg p-3 border border-line">
          <p className="text-xs text-content-muted">Promotions</p>
          <p className="text-green-400 font-bold text-base mt-1">
            {loading ? "..." : formatVND(todayStats.totalPromotionDiscount)}
          </p>
        </div>
        <div className="bg-surface-raised rounded-lg p-3 border border-line">
          <p className="text-xs text-content-muted">Rewards</p>
          <p className="text-green-400 font-bold text-base mt-1">
            {loading ? "..." : formatVND(todayStats.totalRewardDiscount)}
          </p>
        </div>
        <div className="bg-surface-raised rounded-lg p-3 border border-line">
          <p className="text-xs text-content-muted">Total given</p>
          <p className="text-content font-bold text-base mt-1">
            {loading ? "..." : formatVND(todayStats.totalDiscount)}
          </p>
        </div>
      </div>
    </div>
  </div>
);
