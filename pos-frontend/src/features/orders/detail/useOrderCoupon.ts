import { useEffect, useState } from "react";
import type { AppliedPromotion, Order } from "@/types/order";
import type { Promotion } from "@/types/promotion";
import type { SaveOrder } from "./useOrderData";

interface OrderCoupon {
  /** Shown as applied, also while it is saved. */
  coupon: Promotion | AppliedPromotion | null;
  apply: (promotion: Promotion) => Promise<void>;
  remove: () => Promise<void>;
}

export const useOrderCoupon = (order: Order, saveOrder: SaveOrder): OrderCoupon => {
  const savedCoupon = order.appliedPromotions?.[0] ?? null;
  const [coupon, setCoupon] = useState<OrderCoupon["coupon"]>(savedCoupon);

  useEffect(() => {
    setCoupon(order.appliedPromotions?.[0] ?? null);
  }, [order]);

  return {
    coupon,
    apply: async (promotion) => {
      setCoupon(promotion);
      const isSaved = await saveOrder(
        { appliedPromotions: [promotion] },
        { success: "Coupon applied successfully!" }
      );
      if (!isSaved) setCoupon(null);
    },
    remove: async () => {
      setCoupon(null);
      const isSaved = await saveOrder({ appliedPromotions: [] }, { success: "Coupon removed successfully!" });
      if (!isSaved) setCoupon(savedCoupon);
    },
  };
};
