import { formatVND } from "@/shared/lib/money";
import type { AvailableReward } from "@/types/reward";

export interface BillTotalsProps {
  appliedCouponName: string | null;
  discount: number;
  appliedReward: AvailableReward | null;
  rewardDiscount: number;
  cartItemCount: number;
  totalWithReward: number;
}

/** The discount, reward and final total lines under the cart. */
const BillTotals = ({
  appliedCouponName,
  discount,
  appliedReward,
  rewardDiscount,
  cartItemCount,
  totalWithReward,
}: BillTotalsProps): JSX.Element => (
  <div className="px-5 mt-2">
    <div className="bg-surface-input rounded-md px-3 py-1.5 border border-line">
      <div className="space-y-1.5">
        {appliedCouponName && discount > 0 && (
          <>
            <div className="flex items-center justify-between">
              <p className="text-green-400 text-xs">Discount ({appliedCouponName})</p>
              <p className="text-green-400 text-sm">-{formatVND(discount)}</p>
            </div>
            <hr className="border-line" />
          </>
        )}

        {appliedReward && (
          <>
            <div className="flex items-center justify-between">
              <p className="text-green-400 text-xs">Reward ({appliedReward.name})</p>
              <p className="text-green-400 text-sm">-{formatVND(rewardDiscount)}</p>
            </div>
            <hr className="border-line" />
          </>
        )}

        <div className="flex items-center justify-between">
          <p className="text-content text-sm font-bold">
            Total <span className="text-content-muted text-xs font-normal">({cartItemCount} items)</span>
          </p>
          <h1 className="text-brand text-base font-bold">{formatVND(totalWithReward)}</h1>
        </div>
      </div>
    </div>
  </div>
);

export default BillTotals;
