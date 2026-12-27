import { expect, test } from "vitest";
import { compareCount, getTotalBill } from "./checkoutTotals";
import { createShiftCheckoutSchema, toFormValues, toPayload } from "./shiftCheckoutSchema";
import type { ShiftCheckoutFormInput } from "./shiftCheckoutSchema";

const DENOMINATIONS = [500000, 200000, 100000, 50000, 20000, 10000, 5000, 2000, 1000];
const expected = { expectedCash: 2345000, expectedBanking: 780000 };
const input: ShiftCheckoutFormInput = {
  openingCash: "1159000",
  countedCash: "3504000",
  countedBanking: "780000",
  notes: "",
};
const errorsOf = (changes: Partial<ShiftCheckoutFormInput>): Record<string, string> =>
  Object.fromEntries(
    (createShiftCheckoutSchema(expected).safeParse({ ...input, ...changes }).error?.issues ?? []).map(
      ({ path, message }) => [path.join("."), message]
    )
  );

test("counts one of each banknote exactly", () => {
  const countedCash = DENOMINATIONS.reduce((sum, note) => sum + note, 0);
  expect(countedCash).toBe(888000);
  expect(
    compareCount({ countedCash, countedBanking: 0, openingCash: 500000 }, { expectedCash: 388000, expectedBanking: 0 })
  ).toEqual({ shiftCollectedCash: 388000, cashDifference: 0, bankingDifference: 0, isMatch: true });
});

test.each(DENOMINATIONS)("sees one missing banknote of %i", (note) => {
  const result = compareCount({ countedCash: 3504000 - note, countedBanking: 780000, openingCash: 1159000 }, expected);
  expect(result.cashDifference).toBe(-note);
  expect(result.isMatch).toBe(false);
});

test("differences in cash and banking do not cancel out", () => {
  const result = compareCount({ countedCash: 3503000, countedBanking: 781000, openingCash: 1159000 }, expected);
  expect(result).toMatchObject({ cashDifference: -1000, bankingDifference: 1000, isMatch: false });
});

test("the bill falls back to the expected amounts, but not when it is zero", () => {
  expect(getTotalBill({ ...expected, orderCount: 1 })).toBe(3125000);
  expect(getTotalBill({ ...expected, totalBill: 0 })).toBe(0);
  expect(getTotalBill(null)).toBe(0);
});

test("needs notes only for a difference", () => {
  expect(errorsOf({})).toEqual({});
  const message = "Please add notes explaining the difference (min 3 characters)";
  expect(errorsOf({ countedCash: "3503000", notes: " ab " })).toEqual({ notes: message });
  expect(errorsOf({ openingCash: "0" })).toEqual({ notes: message });
  expect(errorsOf({ countedCash: "3503000", notes: "abc" })).toEqual({});
});

test("a missing amount has one error of its own", () => {
  expect(errorsOf({ countedCash: "" })).toEqual({ countedCash: "Enter the cash in the drawer" });
  expect(errorsOf({ countedBanking: "" })).toEqual({ countedBanking: "Enter the counted banking" });
});

test("starts empty, or from the saved checkout", () => {
  expect(toFormValues(null, { openingCash: 0 })).toEqual({
    openingCash: "0",
    countedCash: "",
    countedBanking: "",
    notes: "",
  });
  const checkout = {
    ...expected,
    _id: "k1",
    orderCount: 1,
    countedCash: 0,
    countedBanking: 780000,
    cashDifference: 0,
    bankingDifference: 0,
    status: "balanced" as const,
  };
  expect(toFormValues(checkout, null)).toEqual({
    openingCash: "0",
    countedCash: "0",
    countedBanking: "780000",
    notes: "",
  });
});

test("sends the opening cash only when it can be edited", () => {
  const values = createShiftCheckoutSchema(expected).parse(input);
  expect(toPayload(values, false)).toEqual({ countedCash: 3504000, countedBanking: 780000, notes: "" });
  expect(toPayload(values, true)).toEqual({
    countedCash: 3504000,
    countedBanking: 780000,
    notes: "",
    openingCash: 1159000,
  });
});
