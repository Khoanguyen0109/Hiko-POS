import { describe, expect, test } from "vitest";
import type { PromotionType } from "@/constants/promotion";
import type { OrderItem } from "@/types/order";
import type { Promotion } from "@/types/promotion";
import {
  estimateRewardDiscount,
  formatPromotionDiscount,
  getAppliedRewardName,
  getRewardEmoji,
  getRewardTypeText,
  isCouponForStoredOrder,
} from "./orderDiscounts";

describe("isCouponForStoredOrder", () => {
  const startDate = "2026-12-20T00:00:00.000Z";
  const endDate = "2026-12-31T00:00:00.000Z";
  const promotion = { type: "order_fixed", isActive: true, startDate, endDate } as Promotion;
  const now = new Date("2026-12-26T00:00:00.000Z");

  test.each<[PromotionType, boolean]>([
    ["order_percentage", true],
    ["order_fixed", true],
    ["free_topping", true],
    ["happy_hour", false],
    ["item_percentage", false],
    ["item_fixed", false],
  ])("%s: %s", (type, expected) => {
    expect(isCouponForStoredOrder({ ...promotion, type }, now)).toBe(expected);
  });

  test("counts from the start to the end, both included, while it is active", () => {
    expect(isCouponForStoredOrder(promotion, new Date(startDate))).toBe(true);
    expect(isCouponForStoredOrder(promotion, new Date(endDate))).toBe(true);
    expect(isCouponForStoredOrder(promotion, new Date(Date.parse(startDate) - 1))).toBe(false);
    expect(isCouponForStoredOrder(promotion, new Date(Date.parse(endDate) + 1))).toBe(false);
    expect(isCouponForStoredOrder({ ...promotion, isActive: false }, now)).toBe(false);
  });
});

test.each<[string, Parameters<typeof formatPromotionDiscount>[0]]>([
  ["10% off", { type: "order_percentage", discount: { percentage: 10 } }],
  ["20.000 ₫ off", { type: "order_fixed", discount: { percentage: null, fixedAmount: 20000 } }],
  ["Discount", { type: "order_fixed" }],
  ["Discount", { type: "item_fixed", discount: { uniformPrice: 5000 } }],
  ["15% off (Happy Hour)", { type: "happy_hour", discount: { percentage: 15 } }],
  ["5.000 ₫ off (Happy Hour)", { type: "happy_hour", discount: { fixedAmount: 5000 } }],
  ["25.000 ₫ each (Happy Hour)", { type: "happy_hour", discount: { uniformPrice: 25000 } }],
  ["Happy Hour Special", { type: "happy_hour" }],
  ["Free topping", { type: "free_topping", discount: { percentage: 5 } }],
  ["Free topping (Large)", { type: "free_topping", freeToppings: [null], applicableSizes: ["Large"] }],
  ["Free topping: Pearls, Jelly", { type: "free_topping", freeToppings: [{ name: "Pearls" }, { name: "Jelly" }] }],
])("%s", (expected, promotion) => {
  expect(formatPromotionDiscount(promotion).replace(/\s/g, " ")).toBe(expected);
});

describe("estimateRewardDiscount", () => {
  const items: OrderItem[] = [
    { name: "Latte", quantity: 2, price: 90000, pricePerQuantity: 45000 },
    { name: "Old line", quantity: 4, price: 50000 },
  ];

  test.each<[string, Parameters<typeof estimateRewardDiscount>, number]>([
    ["a share of the subtotal, rounded", [{ bills: { subtotal: 33333, total: 1 }, items }, { type: "percentage_discount", discountPercent: 15 }], 5000],
    ["a share of the total without a subtotal", [{ bills: { total: 20000 }, items }, { type: "percentage_discount", discountPercent: 15 }], 3000],
    ["nothing without a percentage", [{ bills: { subtotal: 20000 }, items }, { type: "percentage_discount", discountPercent: null }], 0],
    ["the cheapest piece", [{ items }, { type: "free_dish", discountPercent: null }], 12500],
    ["nothing without lines", [{ items: [] }, { type: "free_dish", discountPercent: null }], 0],
  ])("is %s", (_name, args, expected) => {
    expect(estimateRewardDiscount(...args)).toBe(expected);
  });
});

test("a reward shows its type", () => {
  expect([getRewardEmoji("free_dish"), getRewardTypeText("free_dish")]).toEqual(["🍜", "free dish"]);
  expect([getRewardEmoji("percentage_discount"), getRewardTypeText("percentage_discount")]).toEqual([
    "🎫",
    "percentage discount",
  ]);
  expect(getRewardTypeText(undefined)).toBeUndefined();
});

test("an applied reward shows its type once the program is gone", () => {
  const type = "free_dish";
  expect(getAppliedRewardName({ type, rewardProgram: { _id: "p1", name: "Free tea" } })).toBe("Free tea");
  expect(getAppliedRewardName({ type, rewardProgram: null })).toBe("free dish");
});
