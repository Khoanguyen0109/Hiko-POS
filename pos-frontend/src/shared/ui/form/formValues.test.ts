import { expect, test } from "vitest";
import { z } from "zod";
import { hasMoreThanTwoDecimals, omitEmpty, optionalNumber, requiredNumber, requiredText } from "./formValues";

const messages = (schema: z.ZodType, value: unknown): string[] =>
  schema.safeParse(value).error?.issues.map((issue) => issue.message) ?? [];

test("requiredText refuses blank text and does not trim", () => {
  expect(messages(requiredText("Enter a name"), "  ")).toEqual(["Enter a name"]);
  expect(requiredText("Enter a name").parse(" Tea ")).toBe(" Tea ");
});

test("requiredNumber tells empty, zero and invalid apart", () => {
  const price = requiredNumber("Enter a price").pipe(z.number().min(0, "Too low"));
  expect(price.parse("0")).toBe(0);
  expect(price.parse("12.50")).toBe(12.5);
  expect(messages(price, "")).toEqual(["Enter a price"]);
  expect(messages(price, "NaN")).toEqual(["Enter a valid number"]);
  expect(messages(price, "-1")).toEqual(["Too low"]);
});

test("optionalNumber gives null for an empty field", () => {
  const limit = optionalNumber().pipe(z.number().min(1, "Too low").nullable());
  expect(limit.parse("")).toBeNull();
  expect(limit.parse("3")).toBe(3);
  expect(messages(limit, "0")).toEqual(["Too low"]);
  expect(messages(limit, "NaN")).toEqual(["Enter a valid number"]);
});

test("hasMoreThanTwoDecimals is not misled by rounding", () => {
  expect([0, 1.1, 10.07, 123456789.29].some(hasMoreThanTwoDecimals)).toBe(false);
  expect([0.001, 10.555].every(hasMoreThanTwoDecimals)).toBe(true);
});

test("omitEmpty keeps zero, false and empty lists", () => {
  expect(omitEmpty({ a: "", b: null, c: undefined, d: 0, e: false, f: [] })).toEqual({ d: 0, e: false, f: [] });
});

test("an empty or invalid number does not hide errors of rules about several fields", () => {
  const range = z
    .object({
      price: requiredNumber("Enter a price").pipe(z.number().min(0, "Too low")),
      stock: optionalNumber().pipe(z.number().min(0, "Too low").nullable()),
      start: z.string(),
      end: z.string(),
    })
    .superRefine(({ price, start, end }, context) => {
      if (price > 100) context.addIssue({ code: "custom", path: ["price"], message: "Too expensive" });
      if (end < start) context.addIssue({ code: "custom", path: ["end"], message: "Ends before it starts" });
    });
  const dates = { start: "2026-12-26", end: "2026-12-25" };

  expect(messages(range, { price: "", stock: "", ...dates })).toEqual(["Enter a price", "Ends before it starts"]);
  expect(messages(range, { price: "1", stock: "NaN", ...dates })).toEqual([
    "Enter a valid number",
    "Ends before it starts",
  ]);
});
