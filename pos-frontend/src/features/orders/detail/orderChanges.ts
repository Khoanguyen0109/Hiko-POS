import type { Order, OrderStatus, PaymentMethod, Vendor } from "@/types/order";

export interface OrderChanges {
  orderStatus?: OrderStatus;
  paymentMethod?: PaymentMethod;
  thirdPartyVendor?: Vendor;
}

const CHANGE_LABELS: [key: keyof OrderChanges, label: string][] = [
  ["orderStatus", "status"],
  ["paymentMethod", "payment method"],
  ["thirdPartyVendor", "vendor"],
];

/** The wanted values that the order does not have yet. */
export const getOrderChanges = (order: Order, wanted: OrderChanges): OrderChanges =>
  Object.fromEntries(
    CHANGE_LABELS.filter(([key]) => wanted[key] && wanted[key] !== order[key]).map(([key]) => [key, wanted[key]])
  );

/** For example "status, vendor"; empty without changes. */
export const describeOrderChanges = (changes: OrderChanges): string =>
  CHANGE_LABELS.filter(([key]) => changes[key])
    .map(([, label]) => label)
    .join(", ");
