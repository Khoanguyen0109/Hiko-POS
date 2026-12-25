import type { DishSize } from "../constants/order";
import type { DiscountType, PromotionScope, PromotionType, Weekday } from "../constants/promotion";

export type { DiscountType, PromotionScope, PromotionType, Weekday };

export interface PromotionConditions {
  minOrderAmount: number;
  maxOrderAmount?: number;
  timeSlots: { start?: string; end?: string }[];
  daysOfWeek: Weekday[];
  usageLimit?: number;
  perCustomerLimit?: number;
}

/** Promotion as returned by the list endpoint, with dishes, categories and toppings populated. */
export interface Promotion {
  _id: string;
  store: string;
  name: string;
  description?: string;
  code?: string;
  type: PromotionType;
  discount: { percentage?: number; fixedAmount?: number; uniformPrice?: number };
  /** Required for happy hour. */
  discountType?: DiscountType;
  applicableItems: PromotionScope;
  specificDishes: { _id: string; name: string; price: number }[];
  categories: { _id: string; name: string }[];
  freeToppings: { _id: string; name: string; price: number; category: string }[];
  /** Empty means every size. */
  applicableSizes: DishSize[];
  conditions: PromotionConditions;
  isActive: boolean;
  startDate: string;
  endDate: string;
  usageCount: number;
  priority: number;
  createdBy?: { userId?: string; userName?: string };
  createdAt: string;
  updatedAt: string;
}
