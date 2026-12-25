/** Keep the values in this file in step with `pos-backend/models/spendingModel.ts`. */
export const SPENDING_PAYMENT_STATUS = {
  PENDING: "pending",
  PAID: "paid",
  OVERDUE: "overdue",
  CANCELLED: "cancelled",
} as const;

export type SpendingPaymentStatus =
  (typeof SPENDING_PAYMENT_STATUS)[keyof typeof SPENDING_PAYMENT_STATUS];

export const SPENDING_PAYMENT_STATUS_LABEL: Record<SpendingPaymentStatus, string> = {
  [SPENDING_PAYMENT_STATUS.PENDING]: "Pending",
  [SPENDING_PAYMENT_STATUS.PAID]: "Paid",
  [SPENDING_PAYMENT_STATUS.OVERDUE]: "Overdue",
  [SPENDING_PAYMENT_STATUS.CANCELLED]: "Cancelled",
};

/** Not the order payment method, which has its own values in `constants/order.ts`. */
export const SPENDING_PAYMENT_METHOD = {
  CASH: "cash",
  BANK_TRANSFER: "bank_transfer",
  CREDIT_CARD: "credit_card",
  DEBIT_CARD: "debit_card",
  CHECK: "check",
  OTHER: "other",
} as const;

export type SpendingPaymentMethod =
  (typeof SPENDING_PAYMENT_METHOD)[keyof typeof SPENDING_PAYMENT_METHOD];

export const SPENDING_PAYMENT_METHOD_LABEL: Record<SpendingPaymentMethod, string> = {
  [SPENDING_PAYMENT_METHOD.CASH]: "Cash",
  [SPENDING_PAYMENT_METHOD.BANK_TRANSFER]: "Bank Transfer",
  [SPENDING_PAYMENT_METHOD.CREDIT_CARD]: "Credit Card",
  [SPENDING_PAYMENT_METHOD.DEBIT_CARD]: "Debit Card",
  [SPENDING_PAYMENT_METHOD.CHECK]: "Check",
  [SPENDING_PAYMENT_METHOD.OTHER]: "Other",
};
