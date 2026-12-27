import { useState } from "react";
import type { ReactElement } from "react";
import { MdAccessTime, MdCheck, MdClose, MdLocalOffer, MdPercent } from "react-icons/md";
import { PROMOTION_TYPE } from "@/constants/promotion";
import { formatVND } from "@/shared/lib/money";
import type { AppliedPromotion } from "@/types/order";
import type { Promotion } from "@/types/promotion";
import { ChoiceList } from "./ChoiceList";
import { formatPromotionDiscount, isCouponForStoredOrder } from "./orderDiscounts";

interface AppliedCouponProps {
  coupon: Promotion | AppliedPromotion;
  disabled: boolean;
  onRemove: () => void;
}

const AppliedCoupon = ({ coupon, disabled, onRemove }: AppliedCouponProps): ReactElement => {
  const isHappyHour = coupon.type === PROMOTION_TYPE.HAPPY_HOUR;
  return (
    <div
      className={`flex items-center justify-between p-3 rounded-lg ${
        isHappyHour ? "bg-orange-900/20 border border-orange-500/30" : "bg-green-900/20 border border-green-500/30"
      }`}
    >
      <div className="flex items-center space-x-2 flex-1 min-w-0">
        {isHappyHour ? (
          <MdAccessTime size={18} className="text-orange-400 flex-shrink-0" />
        ) : (
          <MdCheck size={18} className="text-green-400 flex-shrink-0" />
        )}
        <div className="flex-1 min-w-0">
          <div className="text-content text-sm font-medium flex items-center space-x-1 flex-wrap">
            <span className="truncate">{coupon.name}</span>
            {isHappyHour && (
              <span className="text-xs bg-orange-500/20 text-orange-400 px-2 py-0.5 rounded-full flex-shrink-0">
                Happy Hour
              </span>
            )}
          </div>
          <div className="text-xs text-[#ccc]">{formatPromotionDiscount(coupon)}</div>
        </div>
      </div>
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        className="text-red-400 hover:text-red-300 transition-colors ml-2 flex-shrink-0"
        title="Remove coupon"
      >
        <MdClose size={18} />
      </button>
    </div>
  );
};

interface CouponChoiceProps {
  coupon: Promotion;
  onSelect: () => void;
}

const CouponChoice = ({ coupon, onSelect }: CouponChoiceProps): ReactElement => {
  const minimum = coupon.conditions?.minOrderAmount;
  return (
    <div
      onClick={onSelect}
      className="p-3 bg-surface border border-line rounded-md hover:border-brand hover:bg-[#222] cursor-pointer transition-all"
    >
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-2 flex-1 min-w-0">
          <div className="flex items-center justify-center w-8 h-8 rounded-full flex-shrink-0 bg-brand-20">
            <MdPercent size={14} className="text-brand" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-content text-sm font-medium flex items-center space-x-1 flex-wrap">
              <span className="truncate">{coupon.name}</span>
            </div>
            <div className="text-xs text-[#ccc]">
              {formatPromotionDiscount(coupon)}
              {minimum ? ` • Min: ${formatVND(minimum)}` : null}
            </div>
            {coupon.code && <div className="text-xs text-brand mt-1">Code: {coupon.code}</div>}
          </div>
        </div>
      </div>
    </div>
  );
};

interface CouponPickerProps {
  /** The applied one. */
  coupon: Promotion | AppliedPromotion | null;
  promotions: Promotion[];
  isLoading: boolean;
  disabled: boolean;
  onApply: (promotion: Promotion) => void;
  onRemove: () => void;
}

export const CouponPicker = ({
  coupon,
  promotions,
  isLoading,
  disabled,
  onApply,
  onRemove,
}: CouponPickerProps): ReactElement => {
  const [isOpen, setIsOpen] = useState(false);
  const now = new Date();
  const coupons = promotions.filter((promotion) => isCouponForStoredOrder(promotion, now));
  const emptyMessage = coupons.length === 0 ? "No coupons available" : null;

  return (
    <div className="flex flex-col gap-2">
      <label className="text-content-muted text-xs font-medium">Apply Coupon / Promotion</label>
      {coupon ? (
        <AppliedCoupon coupon={coupon} disabled={disabled} onRemove={onRemove} />
      ) : (
        <div className="bg-surface-input rounded-lg border border-line">
          <ChoiceList
            icon={<MdLocalOffer size={18} className="text-brand" />}
            title={isLoading ? "Loading..." : `Available Coupons (${coupons.length})`}
            isOpen={isOpen}
            onToggle={() => setIsOpen(!isOpen)}
            disabled={disabled}
            message={isLoading ? "Loading..." : emptyMessage}
          >
            {coupons.map((promotion) => (
              <CouponChoice
                key={promotion._id}
                coupon={promotion}
                onSelect={() => {
                  setIsOpen(false);
                  onApply(promotion);
                }}
              />
            ))}
          </ChoiceList>
        </div>
      )}
    </div>
  );
};
