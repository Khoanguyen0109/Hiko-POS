import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { applyCoupon, removeCoupon, getAppliedCoupon } from '../../redux/slices/cartSlice';
import { isListedOrderCoupon } from '../../utils/promotionUtils';
import { useGetPromotionsQuery } from '../../redux/api/endpoints';
import { unwrapList } from '../../redux/api/queryResult';
import { MdLocalOffer as TagIcon, MdCheck as CheckIcon, MdClose as XIcon, MdPercent as PercentIcon, MdExpandMore as ExpandMoreIcon, MdExpandLess as ExpandLessIcon, MdAccessTime as ClockIcon } from 'react-icons/md';
import { PROMOTION_TYPE } from '@/constants/promotion';
import { VIETNAM_TIMEZONE } from '@/shared/lib/date';

const getVietnamClock = (date) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: VIETNAM_TIMEZONE,
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const getPart = (type) => parts.find((part) => part.type === type)?.value;
  return {
    weekday: getPart('weekday').toLowerCase(),
    minutesOfDay: Number(getPart('hour')) * 60 + Number(getPart('minute')),
  };
};

const toMinutes = (time) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

const isHappyHourActive = (promotion, date) => {
  const { weekday, minutesOfDay } = getVietnamClock(date);
  const daysOfWeek = promotion.conditions?.daysOfWeek || [];
  if (daysOfWeek.length > 0 && !daysOfWeek.includes(weekday)) return false;

  const timeSlots = promotion.conditions?.timeSlots || [];
  if (timeSlots.length === 0) return true;

  return timeSlots.some((slot) => {
    if (!slot.start || !slot.end) return false;
    const startTime = toMinutes(slot.start);
    const endTime = toMinutes(slot.end);
    if (startTime > endTime) {
      return minutesOfDay >= startTime || minutesOfDay <= endTime;
    }
    return minutesOfDay >= startTime && minutesOfDay <= endTime;
  });
};

const CouponSelector = () => {
  const dispatch = useDispatch();
  const [isAccordionOpen, setIsAccordionOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const intervalId = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(intervalId);
  }, []);
  
  const { data: promotionsResult, isLoading: loading } = useGetPromotionsQuery({
    isActive: true,
    limit: 50,
  });
  const promotions = unwrapList(promotionsResult);
  const appliedCoupon = useSelector(getAppliedCoupon);
  
  // Filter active coupons that are currently valid (including happy hour)
  const activeCoupons = promotions.filter((promotion) => {
    if (!isListedOrderCoupon(promotion, now)) return false;
    if (promotion.type === PROMOTION_TYPE.HAPPY_HOUR && !isHappyHourActive(promotion, now)) return false;
    return true;
  });

  const handleSelectCoupon = (coupon) => {
    dispatch(applyCoupon(coupon));
    setIsAccordionOpen(false); // Close accordion when coupon is selected
  };

  const handleRemoveCoupon = () => {
    dispatch(removeCoupon());
  };

  const formatDiscount = (coupon) => {
    if (coupon.type === PROMOTION_TYPE.FREE_TOPPING) {
      const names = (coupon.freeToppings || [])
        .map((topping) => topping?.name)
        .filter(Boolean);
      const sizes = coupon.applicableSizes || [];
      const toppingLabel = names.length ? `Free topping: ${names.join(', ')}` : 'Free topping';
      return sizes.length ? `${toppingLabel} (${sizes.join(', ')})` : toppingLabel;
    }
    if (coupon.type === PROMOTION_TYPE.HAPPY_HOUR) {
      const sizes = (coupon.applicableSizes || []).join(', ');
      const sizeLabel = sizes ? ` · ${sizes}` : '';
      if (coupon.discount?.percentage) {
        return `${coupon.discount.percentage}% off (Happy Hour)${sizeLabel}`;
      }
      if (coupon.discount?.fixedAmount) {
        return `${coupon.discount.fixedAmount.toLocaleString()}₫ off (Happy Hour)${sizeLabel}`;
      }
      if (coupon.discount?.uniformPrice) {
        return `${coupon.discount.uniformPrice.toLocaleString()}₫ each (Happy Hour)${sizeLabel}`;
      }
      return `Happy Hour Special${sizeLabel}`;
    }
    if (coupon.discount?.percentage) {
      return `${coupon.discount.percentage}% off`;
    }
    if (coupon.discount?.fixedAmount) {
      return `${coupon.discount.fixedAmount.toLocaleString()}₫ off`;
    }
    return 'Discount';
  };

  return (
    <div className="bg-surface-input rounded-lg border border-line">
      {/* Applied Coupon Display */}
      {appliedCoupon ? (
        <div className={`flex items-center justify-between p-3 rounded-lg ${
          appliedCoupon.type === PROMOTION_TYPE.HAPPY_HOUR 
            ? 'bg-orange-900/20 border border-orange-500/30' 
            : 'bg-green-900/20 border border-green-500/30'
        }`}>
          <div className="flex items-center space-x-2 flex-1 min-w-0">
            {appliedCoupon.type === PROMOTION_TYPE.HAPPY_HOUR ? (
              <ClockIcon size={16} className="text-orange-400 flex-shrink-0" />
            ) : (
              <CheckIcon size={16} className="text-green-400 flex-shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <div className="text-content text-sm font-medium flex items-center space-x-1 flex-wrap">
                <span className="truncate">{appliedCoupon.name}</span>
                {appliedCoupon.type === PROMOTION_TYPE.HAPPY_HOUR && (
                  <span className="text-xs bg-orange-500/20 text-orange-400 px-1.5 py-0.5 rounded-full flex-shrink-0">
                    Happy Hour
                  </span>
                )}
              </div>
              <div className="text-xs text-[#ccc]">
                {formatDiscount(appliedCoupon)}
              </div>
            </div>
          </div>
          <button
            onClick={handleRemoveCoupon}
            className="text-red-400 hover:text-red-300 transition-colors ml-2 flex-shrink-0"
            title="Remove coupon"
          >
            <XIcon size={16} />
          </button>
        </div>
      ) : (
        /* Coupon Selection Accordion */
        <>
          {/* Accordion Header */}
          <button
            onClick={() => setIsAccordionOpen(!isAccordionOpen)}
            className="w-full flex items-center justify-between p-3 hover:bg-surface-hover transition-colors rounded-lg focus:outline-none"
          >
            <div className="flex items-center space-x-2">
              <TagIcon size={16} className="text-brand" />
              <span className="text-content text-sm font-medium">
                {loading ? 'Loading...' : `Coupons (${activeCoupons.length})`}
              </span>
            </div>
            {isAccordionOpen ? (
              <ExpandLessIcon size={18} className="text-content-muted" />
            ) : (
              <ExpandMoreIcon size={18} className="text-content-muted" />
            )}
          </button>

          {/* Accordion Content */}
          {isAccordionOpen && (
            <div className="border-t border-line p-3">
              {loading ? (
                <div className="text-content-muted text-center py-3 text-sm">Loading...</div>
              ) : activeCoupons.length === 0 ? (
                <div className="text-content-muted text-center py-3 text-sm">No coupons available</div>
              ) : (
                <div className="space-y-2">
                  {activeCoupons.map(coupon => (
                    <div
                      key={coupon._id}
                      onClick={() => handleSelectCoupon(coupon)}
                      className="p-2.5 bg-surface border border-line rounded-md hover:border-brand hover:bg-[#222] cursor-pointer transition-all"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-2 flex-1 min-w-0">
                          <div className={`flex items-center justify-center w-7 h-7 rounded-full flex-shrink-0 ${
                            coupon.type === PROMOTION_TYPE.HAPPY_HOUR 
                              ? 'bg-orange-500/20' 
                              : 'bg-brand-20'
                          }`}>
                            {coupon.type === PROMOTION_TYPE.HAPPY_HOUR ? (
                              <ClockIcon size={12} className="text-orange-400" />
                            ) : (
                              <PercentIcon size={12} className="text-brand" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-content text-sm font-medium flex items-center space-x-1 flex-wrap">
                              <span className="truncate">{coupon.name}</span>
                              {coupon.type === PROMOTION_TYPE.HAPPY_HOUR && (
                                <span className="text-xs bg-orange-500/20 text-orange-400 px-1.5 py-0.5 rounded-full flex-shrink-0">
                                  Happy Hour
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#ccc]">
                              {formatDiscount(coupon)}
                              {coupon.conditions?.minOrderAmount && 
                                ` • Min: ${coupon.conditions.minOrderAmount.toLocaleString()}₫`
                              }
                            </div>
                            {coupon.type === PROMOTION_TYPE.HAPPY_HOUR && coupon.conditions?.timeSlots && (
                              <div className="text-xs text-orange-400 mt-0.5">
                                {coupon.conditions.timeSlots.map(slot => 
                                  `${slot.start}-${slot.end}`
                                ).join(', ')}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default CouponSelector;
