import { expect, test } from "vitest";
import { REWARD_PROGRAM_TYPE } from "@/constants/campaign";
import { calculateRewardDiscount } from "./rewardDiscount";

const { FREE_DISH, PERCENTAGE_DISCOUNT } = REWARD_PROGRAM_TYPE;

// The orders of rewardApply.integration.test.ts in the backend.
const large = { pricePerQuantity: 43000, quantity: 1, price: 43000 };
const medium = { pricePerQuantity: 38000, quantity: 1, price: 38000 };
const freeDish = (maxFreeDishValue: number | null): Parameters<typeof calculateRewardDiscount>[0] => ({
  type: FREE_DISH,
  discountPercent: null,
  maxFreeDishValue,
});
const tenPercent = { type: PERCENTAGE_DISCOUNT, discountPercent: 10, maxFreeDishValue: null };

test.each([
  ["10% of two drinks", tenPercent, [large, medium], 81000, 8100],
  ["10% of one drink", tenPercent, [large], 43000, 4300],
  ["10% of a sum that needs rounding", tenPercent, [], 43005, 4301],
  ["a percentage without a value", { ...tenPercent, discountPercent: null }, [large], 43000, 0],
  ["the cheapest drink", freeDish(null), [large, medium], 81000, 38000],
  // The limit of the program in rewardProgramUpdate.integration.test.ts.
  ["a drink below the limit", freeDish(50000), [large, medium], 81000, 38000],
  ["a drink above the limit", freeDish(30000), [large, medium], 81000, 30000],
  ["a limit of 0, which is none", freeDish(0), [large, medium], 81000, 38000],
])("%s", (_name, reward, items, subtotal, discount) => {
  expect(calculateRewardDiscount(reward, items, subtotal)).toBe(discount);
});

test("one of several drinks in a line is free, with or without a price per drink", () => {
  expect(calculateRewardDiscount(freeDish(null), [{ ...medium, quantity: 2, price: 76000 }], 76000)).toBe(38000);
  expect(calculateRewardDiscount(freeDish(null), [{ quantity: 2, price: 76000 }], 76000)).toBe(38000);
});

test("a topping sold on its own is not a dish", () => {
  const topping = { itemType: "topping", pricePerQuantity: 5000, quantity: 1, price: 5000 };
  expect(calculateRewardDiscount(freeDish(null), [large, topping], 48000)).toBe(43000);
  expect(calculateRewardDiscount(freeDish(null), [topping], 5000)).toBe(0);
});
