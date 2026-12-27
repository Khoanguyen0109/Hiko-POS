import { REWARD_PROGRAM_TYPE } from "@/constants/campaign";
import type { AvailableReward } from "@/types/reward";

interface OrderLine {
  itemType?: string;
  pricePerQuantity?: number;
  quantity?: number;
  price: number;
}

/**
 * What a reward takes off the total. Has to give the same as `calculateRewardDiscount` in the
 * backend (utils/orderBillsUtils.ts), which refuses an order with another total.
 */
export const calculateRewardDiscount = (
  reward: Pick<AvailableReward, "type" | "discountPercent" | "maxFreeDishValue">,
  items: readonly OrderLine[],
  subtotal: number
): number => {
  if (reward.type === REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT) {
    return Math.round((subtotal * (reward.discountPercent || 0)) / 100);
  }
  // A topping sold on its own is not a dish.
  const prices = items
    .filter(({ itemType }) => itemType !== "topping")
    .map(({ pricePerQuantity, price, quantity }) => pricePerQuantity ?? price / (quantity || 1));
  if (reward.type !== REWARD_PROGRAM_TYPE.FREE_DISH || prices.length === 0) return 0;
  // No limit is null or 0.
  return Math.min(...prices, reward.maxFreeDishValue || Infinity);
};
