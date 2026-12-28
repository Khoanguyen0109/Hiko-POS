import { describe, expect, test } from "vitest";
import {
  DISCOUNT_TYPE,
  DISCOUNT_TYPE_LABEL,
  PROMOTION_SCOPE,
  PROMOTION_SCOPE_LABEL,
  PROMOTION_TYPE,
  PROMOTION_TYPE_LABEL,
  PROMOTION_TYPE_SHORT_LABEL,
  WEEKDAY,
  WEEKDAY_LABEL,
} from "@/constants/promotion";
import { toOptions } from "@/shared/lib/options";

describe("promotion values", () => {
  test("match the values the backend stores", () => {
    expect(PROMOTION_TYPE).toEqual({
      ORDER_PERCENTAGE: "order_percentage",
      ORDER_FIXED: "order_fixed",
      ITEM_PERCENTAGE: "item_percentage",
      ITEM_FIXED: "item_fixed",
      HAPPY_HOUR: "happy_hour",
      FREE_TOPPING: "free_topping",
    });
    expect(DISCOUNT_TYPE).toEqual({
      PERCENTAGE: "percentage",
      FIXED_AMOUNT: "fixed_amount",
      UNIFORM_PRICE: "uniform_price",
    });
    expect(PROMOTION_SCOPE).toEqual({
      ALL_ORDER: "all_order",
      SPECIFIC_DISHES: "specific_dishes",
      CATEGORIES: "categories",
    });
    expect(WEEKDAY).toEqual({
      MONDAY: "monday",
      TUESDAY: "tuesday",
      WEDNESDAY: "wednesday",
      THURSDAY: "thursday",
      FRIDAY: "friday",
      SATURDAY: "saturday",
      SUNDAY: "sunday",
    });
  });
});

describe("promotion labels", () => {
  test.each([
    ["PROMOTION_TYPE", PROMOTION_TYPE, PROMOTION_TYPE_LABEL],
    ["DISCOUNT_TYPE", DISCOUNT_TYPE, DISCOUNT_TYPE_LABEL],
    ["PROMOTION_SCOPE", PROMOTION_SCOPE, PROMOTION_SCOPE_LABEL],
    ["WEEKDAY", WEEKDAY, WEEKDAY_LABEL],
  ])("cover every %s value", (_name, values, labels) => {
    expect(Object.keys(labels).sort()).toEqual(Object.values(values).sort());
  });

  test("keep the order and wording of the existing selects", () => {
    expect(toOptions(PROMOTION_TYPE_LABEL)).toEqual([
      { value: "order_percentage", label: "Order Percentage" },
      { value: "order_fixed", label: "Order Fixed Amount" },
      { value: "item_percentage", label: "Item Percentage" },
      { value: "item_fixed", label: "Item Fixed Amount" },
      { value: "happy_hour", label: "Happy Hour" },
      { value: "free_topping", label: "Free Topping" },
    ]);
    expect(toOptions(DISCOUNT_TYPE_LABEL)).toEqual([
      { value: "percentage", label: "Percentage Discount" },
      { value: "fixed_amount", label: "Fixed Amount Discount" },
      { value: "uniform_price", label: "Same Price for All Variants" },
    ]);
    expect(toOptions(PROMOTION_SCOPE_LABEL)).toEqual([
      { value: "all_order", label: "Entire Order" },
      { value: "specific_dishes", label: "Specific Dishes" },
      { value: "categories", label: "Categories" },
    ]);
  });

  test("start the week on Monday", () => {
    expect(Object.keys(WEEKDAY_LABEL)).toEqual([
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
      "sunday",
    ]);
  });

  test("leave free topping without a short label, as the analytics screens show it", () => {
    expect(PROMOTION_TYPE_SHORT_LABEL).toEqual({
      order_percentage: "Order %",
      order_fixed: "Order Fixed",
      item_percentage: "Item %",
      item_fixed: "Item Fixed",
      happy_hour: "Happy Hour",
    });
  });
});
