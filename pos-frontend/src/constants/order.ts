/** Keep the values in this file in step with `pos-backend/models/orderModel.ts`. */
export const ORDER_STATUS = {
  PENDING: "pending",
  PROGRESS: "progress",
  READY: "ready",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
} as const;

export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  [ORDER_STATUS.COMPLETED]: "Completed",
  [ORDER_STATUS.PENDING]: "Pending",
  [ORDER_STATUS.PROGRESS]: "In Progress",
  [ORDER_STATUS.READY]: "Ready",
  [ORDER_STATUS.CANCELLED]: "Cancelled",
};

export const PAYMENT_METHOD = {
  CASH: "Cash",
  BANKING: "Banking",
  CARD: "Card",
} as const;

export type PaymentMethod = (typeof PAYMENT_METHOD)[keyof typeof PAYMENT_METHOD];

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  [PAYMENT_METHOD.CASH]: "Cash",
  [PAYMENT_METHOD.BANKING]: "Banking",
  [PAYMENT_METHOD.CARD]: "Card",
};

/** Delivery platform an order came from. `NONE` means it was placed directly. */
export const VENDOR = {
  NONE: "None",
  SHOPEE: "Shopee",
  GRAB: "Grab",
  BE_FOOD: "BeFood",
  XANH_SM: "XanhSM",
} as const;

export type Vendor = (typeof VENDOR)[keyof typeof VENDOR];

export const VENDOR_LABEL: Record<Vendor, string> = {
  [VENDOR.NONE]: "Direct Orders",
  [VENDOR.SHOPEE]: "Shopee",
  [VENDOR.GRAB]: "Grab",
  [VENDOR.BE_FOOD]: "BeFood",
  [VENDOR.XANH_SM]: "XanhSM",
};

/** Keep in step with `pos-backend/models/dishModel.ts`. */
export const DISH_SIZE = {
  SMALL: "Small",
  MEDIUM: "Medium",
  LARGE: "Large",
  EXTRA_LARGE: "Extra Large",
  REGULAR: "Regular",
} as const;

export type DishSize = (typeof DISH_SIZE)[keyof typeof DISH_SIZE];

export const DISH_SIZE_LABEL: Record<DishSize, string> = {
  [DISH_SIZE.SMALL]: "Small",
  [DISH_SIZE.MEDIUM]: "Medium",
  [DISH_SIZE.LARGE]: "Large",
  [DISH_SIZE.EXTRA_LARGE]: "Extra Large",
  [DISH_SIZE.REGULAR]: "Regular",
};
