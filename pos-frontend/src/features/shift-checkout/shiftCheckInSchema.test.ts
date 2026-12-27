import { expect, test } from "vitest";
import { shiftCheckInSchema } from "./shiftCheckInSchema";

test("parses the count exactly, and trims the notes", () => {
  expect(shiftCheckInSchema.parse({ openingCash: "1159000", notes: " Float " })).toEqual({
    openingCash: 1159000,
    notes: "Float",
  });
  expect(shiftCheckInSchema.parse({ openingCash: "0", notes: "" }).openingCash).toBe(0);
});

test.each([
  ["", "Enter the opening cash"],
  ["-1000", "Amount cannot be negative"],
  ["150.000", "Enter a multiple of 1000, without separators"],
])("refuses %j", (openingCash, message) => {
  expect(shiftCheckInSchema.safeParse({ openingCash, notes: "" }).error?.issues[0]?.message).toBe(message);
});
