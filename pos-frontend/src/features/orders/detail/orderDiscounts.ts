import { REWARD_PROGRAM_TYPE } from "@/constants/campaign";
import { PROMOTION_TYPE } from "@/constants/promotion";
import type { PromotionType } from "@/constants/promotion";
import { formatVND } from "@/shared/lib/money";
import type { AppliedReward, Order } from "@/types/order";
import type { Promotion } from "@/types/promotion";
import type { AvailableReward, RewardProgramType } from "@/types/reward";
import { isListedOrderCoupon } from "@/utils/promotionUtils";

/** The other types change the prices of lines, which only the cart can do. */
const STORED_ORDER_COUPON_TYPES: PromotionType[] = [
  PROMOTION_TYPE.ORDER_PERCENTAGE,
  PROMOTION_TYPE.ORDER_FIXED,
  PROMOTION_TYPE.FREE_TOPPING,
];

/** Whether a promotion can be applied now to an order that was already placed. */
export const isCouponForStoredOrder = (promotion: Promotion, now: Date): boolean =>
  isListedOrderCoupon(promotion, now) && STORED_ORDER_COUPON_TYPES.includes(promotion.type);

/** The parts of a promotion that say what it gives. An order stores only its type. */
type DiscountTerms = Pick<Promotion, "type"> & {
  discount?: Promotion["discount"];
  /** Null for a topping that was deleted. */
  freeToppings?: ({ name?: string } | null)[];
  applicableSizes?: string[];
};

export const formatPromotionDiscount = ({ type, discount, freeToppings, applicableSizes }: DiscountTerms): string => {
  if (type === PROMOTION_TYPE.FREE_TOPPING) {
    const names = (freeToppings ?? []).map((topping) => topping?.name).filter(Boolean);
    const label = names.length > 0 ? `Free topping: ${names.join(", ")}` : "Free topping";
    return applicableSizes?.length ? `${label} (${applicableSizes.join(", ")})` : label;
  }
  const isHappyHour = type === PROMOTION_TYPE.HAPPY_HOUR;
  const suffix = isHappyHour ? " (Happy Hour)" : "";
  if (discount?.percentage) return `${discount.percentage}% off${suffix}`;
  if (discount?.fixedAmount) return `${formatVND(discount.fixedAmount)} off${suffix}`;
  if (!isHappyHour) return "Discount";
  return discount?.uniformPrice ? `${formatVND(discount.uniformPrice)} each${suffix}` : "Happy Hour Special";
};

export const getRewardEmoji = (type: RewardProgramType | undefined): string =>
  type === REWARD_PROGRAM_TYPE.FREE_DISH ? "🍜" : "🎫";

/** For example "free dish". */
export const getRewardTypeText = (type: RewardProgramType | undefined): string | undefined => type?.replace("_", " ");

/** The type, when the program has no name any more. */
export const getAppliedRewardName = ({ rewardProgram, type }: AppliedReward): string | undefined =>
  rewardProgram?.name || getRewardTypeText(type);

/**
 * The amount that is sent with a reward. The backend does not use it: it calculates its own, which
 * can differ for a free dish (without toppings sold on their own, and up to the limit of the program).
 */
export const estimateRewardDiscount = (
  { bills, items }: Pick<Order, "bills" | "items">,
  { type, discountPercent }: Pick<AvailableReward, "type" | "discountPercent">
): number => {
  if (type === REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT) {
    const subtotal = bills?.subtotal || bills?.total || 0;
    return Math.round((subtotal * (discountPercent || 0)) / 100);
  }
  if (type !== REWARD_PROGRAM_TYPE.FREE_DISH || items.length === 0) return 0;
  return Math.min(...items.map(({ pricePerQuantity, price, quantity }) => pricePerQuantity || price / (quantity || 1)));
};
