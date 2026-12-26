import type { OrderChangeDetails } from "@/types/order";

/** Whether an entry tells more about the changed lines than its description. */
export const hasItemChanges = (details: OrderChangeDetails | undefined): details is OrderChangeDetails =>
  Boolean(details?.totalChange || details?.previousValue);

const getTotal = (value: OrderChangeDetails["newValue"]): number | undefined =>
  typeof value === "object" ? value?.total : undefined;

/** The total before and after, or null for an entry without it. */
export const getTotalChange = ({
  totalChange,
  previousValue,
  newValue,
}: OrderChangeDetails): { from: number; to: number } | null => {
  if (totalChange) return totalChange;
  const from = getTotal(previousValue);
  const to = getTotal(newValue);
  return from != null && to != null ? { from, to } : null;
};
