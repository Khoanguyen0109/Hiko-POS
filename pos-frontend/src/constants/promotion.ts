/** Keep the values in this file in step with `pos-backend/models/promotionModel.ts`. */
export const PROMOTION_TYPE = {
  ORDER_PERCENTAGE: "order_percentage",
  ORDER_FIXED: "order_fixed",
  ITEM_PERCENTAGE: "item_percentage",
  ITEM_FIXED: "item_fixed",
  HAPPY_HOUR: "happy_hour",
  FREE_TOPPING: "free_topping",
} as const;

export type PromotionType = (typeof PROMOTION_TYPE)[keyof typeof PROMOTION_TYPE];

export const PROMOTION_TYPE_LABEL: Record<PromotionType, string> = {
  [PROMOTION_TYPE.ORDER_PERCENTAGE]: "Order Percentage",
  [PROMOTION_TYPE.ORDER_FIXED]: "Order Fixed Amount",
  [PROMOTION_TYPE.ITEM_PERCENTAGE]: "Item Percentage",
  [PROMOTION_TYPE.ITEM_FIXED]: "Item Fixed Amount",
  [PROMOTION_TYPE.HAPPY_HOUR]: "Happy Hour",
  [PROMOTION_TYPE.FREE_TOPPING]: "Free Topping",
};

/** Used by the analytics screens, which show a type without a short label as its raw value. */
export const PROMOTION_TYPE_SHORT_LABEL: Partial<Record<PromotionType, string>> = {
  [PROMOTION_TYPE.ORDER_PERCENTAGE]: "Order %",
  [PROMOTION_TYPE.ORDER_FIXED]: "Order Fixed",
  [PROMOTION_TYPE.ITEM_PERCENTAGE]: "Item %",
  [PROMOTION_TYPE.ITEM_FIXED]: "Item Fixed",
  [PROMOTION_TYPE.HAPPY_HOUR]: "Happy Hour",
};

/** How a happy hour promotion lowers the price. */
export const DISCOUNT_TYPE = {
  PERCENTAGE: "percentage",
  FIXED_AMOUNT: "fixed_amount",
  UNIFORM_PRICE: "uniform_price",
} as const;

export type DiscountType = (typeof DISCOUNT_TYPE)[keyof typeof DISCOUNT_TYPE];

export const DISCOUNT_TYPE_LABEL: Record<DiscountType, string> = {
  [DISCOUNT_TYPE.PERCENTAGE]: "Percentage Discount",
  [DISCOUNT_TYPE.FIXED_AMOUNT]: "Fixed Amount Discount",
  [DISCOUNT_TYPE.UNIFORM_PRICE]: "Same Price for All Variants",
};

/** What a promotion applies to; stored as `applicableItems`. */
export const PROMOTION_SCOPE = {
  ALL_ORDER: "all_order",
  SPECIFIC_DISHES: "specific_dishes",
  CATEGORIES: "categories",
} as const;

export type PromotionScope = (typeof PROMOTION_SCOPE)[keyof typeof PROMOTION_SCOPE];

export const PROMOTION_SCOPE_LABEL: Record<PromotionScope, string> = {
  [PROMOTION_SCOPE.ALL_ORDER]: "Entire Order",
  [PROMOTION_SCOPE.SPECIFIC_DISHES]: "Specific Dishes",
  [PROMOTION_SCOPE.CATEGORIES]: "Categories",
};

export const WEEKDAY = {
  MONDAY: "monday",
  TUESDAY: "tuesday",
  WEDNESDAY: "wednesday",
  THURSDAY: "thursday",
  FRIDAY: "friday",
  SATURDAY: "saturday",
  SUNDAY: "sunday",
} as const;

export type Weekday = (typeof WEEKDAY)[keyof typeof WEEKDAY];

export const WEEKDAY_LABEL: Record<Weekday, string> = {
  [WEEKDAY.MONDAY]: "Monday",
  [WEEKDAY.TUESDAY]: "Tuesday",
  [WEEKDAY.WEDNESDAY]: "Wednesday",
  [WEEKDAY.THURSDAY]: "Thursday",
  [WEEKDAY.FRIDAY]: "Friday",
  [WEEKDAY.SATURDAY]: "Saturday",
  [WEEKDAY.SUNDAY]: "Sunday",
};
