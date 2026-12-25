import { describe, expect, test } from "vitest";
import {
  DISH_SIZE,
  DISH_SIZE_LABEL,
  ORDER_STATUS,
  ORDER_STATUS_LABEL,
  PAYMENT_METHOD,
  PAYMENT_METHOD_LABEL,
  VENDOR,
  VENDOR_LABEL,
} from "@/constants/order";
import { toOptions } from "@/shared/lib/options";

describe("order values", () => {
  test("match the values the backend stores", () => {
    expect(ORDER_STATUS).toEqual({
      PENDING: "pending",
      PROGRESS: "progress",
      READY: "ready",
      COMPLETED: "completed",
      CANCELLED: "cancelled",
    });
    expect(PAYMENT_METHOD).toEqual({ CASH: "Cash", BANKING: "Banking", CARD: "Card" });
    expect(VENDOR).toEqual({
      NONE: "None",
      SHOPEE: "Shopee",
      GRAB: "Grab",
      BE_FOOD: "BeFood",
      XANH_SM: "XanhSM",
    });
    expect(DISH_SIZE).toEqual({
      SMALL: "Small",
      MEDIUM: "Medium",
      LARGE: "Large",
      EXTRA_LARGE: "Extra Large",
      REGULAR: "Regular",
    });
  });
});

describe("order labels", () => {
  test.each([
    ["ORDER_STATUS", ORDER_STATUS, ORDER_STATUS_LABEL],
    ["PAYMENT_METHOD", PAYMENT_METHOD, PAYMENT_METHOD_LABEL],
    ["VENDOR", VENDOR, VENDOR_LABEL],
    ["DISH_SIZE", DISH_SIZE, DISH_SIZE_LABEL],
  ])("cover every %s value", (_name, values, labels) => {
    expect(Object.keys(labels).sort()).toEqual(Object.values(values).sort());
  });

  test("keep the order and wording of the existing selects", () => {
    expect(toOptions(ORDER_STATUS_LABEL)).toEqual([
      { value: "completed", label: "Completed" },
      { value: "pending", label: "Pending" },
      { value: "progress", label: "In Progress" },
      { value: "ready", label: "Ready" },
      { value: "cancelled", label: "Cancelled" },
    ]);
    expect(Object.values(PAYMENT_METHOD_LABEL)).toEqual(["Cash", "Banking", "Card"]);
    expect(Object.values(DISH_SIZE_LABEL)).toEqual([
      "Small",
      "Medium",
      "Large",
      "Extra Large",
      "Regular",
    ]);
  });

  test("name orders without a vendor as direct", () => {
    expect(VENDOR_LABEL).toEqual({
      None: "Direct Orders",
      Shopee: "Shopee",
      Grab: "Grab",
      BeFood: "BeFood",
      XanhSM: "XanhSM",
    });
  });
});
