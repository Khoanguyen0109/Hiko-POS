import { test } from "vitest";
import assert from "node:assert/strict";
import {
  isListedOrderCoupon,
  itemPromotionDiscountForItem,
  promotionsAppliedForItem,
} from "./promotionUtils.js";

const now = new Date("2026-12-22T07:31:00.000Z");

test("item promotions appear in the order coupon list while they are active", () => {
  const base = {
    isActive: true,
    startDate: "2026-12-20T00:00:00.000Z",
    endDate: "2027-02-28T00:00:00.000Z",
  };

  assert.equal(isListedOrderCoupon({ ...base, type: "item_fixed" }, now), true);
  assert.equal(isListedOrderCoupon({ ...base, type: "item_percentage" }, now), true);
  assert.equal(isListedOrderCoupon({ ...base, type: "order_fixed" }, now), true);
  assert.equal(isListedOrderCoupon({ ...base, type: "item_fixed", isActive: false }, now), false);
});

test("item_fixed takes the fixed amount off each eligible dish, capped at the dish price", () => {
  const coupon = {
    type: "item_fixed",
    discountType: "percentage",
    discount: { fixedAmount: 15000 },
    applicableItems: "specific_dishes",
    specificDishes: ["dish-1"],
  };

  assert.equal(
    itemPromotionDiscountForItem(
      { dishId: "dish-1", quantity: 2, price: 80000, originalPrice: 80000 },
      coupon
    ),
    30000
  );
  assert.equal(
    itemPromotionDiscountForItem(
      { dishId: "dish-1", quantity: 1, price: 10000, originalPrice: 10000 },
      coupon
    ),
    10000
  );
  assert.equal(
    itemPromotionDiscountForItem(
      { dishId: "other", quantity: 1, price: 80000, originalPrice: 80000 },
      coupon
    ),
    0
  );
});

test("an item promotion line carries promotionsApplied so the server keeps the discounted price", () => {
  const coupon = {
    _id: "promo-1",
    name: "Trà nhân viên",
    type: "item_fixed",
    discount: { fixedAmount: 15000 },
    applicableItems: "specific_dishes",
    specificDishes: ["dish-1"],
  };
  const item = { dishId: "dish-1", quantity: 1, price: 30000, originalPrice: 45000 };

  assert.deepEqual(promotionsAppliedForItem(item, coupon), [
    {
      promotionId: "promo-1",
      promotionName: "Trà nhân viên",
      promotionType: "item_fixed",
      discountAmount: 15000,
    },
  ]);
  assert.deepEqual(
    promotionsAppliedForItem({ ...item, dishId: "other" }, coupon),
    []
  );
});

test("item_percentage discounts the eligible dish line", () => {
  const coupon = {
    type: "item_percentage",
    discount: { percentage: 10 },
    applicableItems: "all_order",
  };

  assert.equal(
    itemPromotionDiscountForItem(
      { dishId: "dish-1", quantity: 1, price: 50000, originalPrice: 50000 },
      coupon
    ),
    5000
  );
});
