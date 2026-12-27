import { describe, expect, test } from "vitest";
import type { OrderChangeDetails } from "@/types/order";
import { getTotalChange, hasItemChanges } from "./orderHistoryDetails";

test.each<[string, OrderChangeDetails | undefined, boolean]>([
  ["an entry without details", undefined, false],
  ["only a new value", { newValue: 2 }, false],
  ["a change of the total", { totalChange: { from: 1, to: 2 } }, true],
  ["a previous value", { previousValue: 2, newValue: 3 }, true],
])("%s: %s", (_name, details, expected) => {
  expect(hasItemChanges(details)).toBe(expected);
});

describe("getTotalChange", () => {
  test.each<[string, OrderChangeDetails, ReturnType<typeof getTotalChange>]>([
    ["the change that is stored today", { totalChange: { from: 1, to: 2 }, previousValue: { total: 8 } }, { from: 1, to: 2 }],
    ["the totals of an old entry", { previousValue: { total: 0 }, newValue: { total: 9 } }, { from: 0, to: 9 }],
    ["nothing for a number of lines", { previousValue: 2, newValue: 3 }, null],
    ["nothing when one total is missing", { previousValue: { total: 5 }, newValue: null }, null],
  ])("is %s", (_name, details, expected) => {
    expect(getTotalChange(details)).toEqual(expected);
  });
});
