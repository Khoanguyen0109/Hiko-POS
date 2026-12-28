import { expect, test } from "vitest";
import { z } from "zod";
import { INVALID_INPUT, checkField, hasMoreThanTwoDecimals, omitEmpty, optionalDate, optionalImageUrl, optionalNumber, optionalTime, optionalUrl, requiredDate, requiredNumber, requiredText, requiredTime } from "./formValues";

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

test("dates and times tell empty and incomplete apart", () => {
  expect(optionalDate().parse("")).toBe("");
  expect(optionalDate().parse("2026-12-26")).toBe("2026-12-26");
  expect(messages(optionalDate(), INVALID_INPUT)).toEqual(["Enter a valid date"]);
  expect(messages(requiredDate("Enter a date"), "")).toEqual(["Enter a date"]);
  expect(messages(requiredDate("Enter a date"), INVALID_INPUT)).toEqual(["Enter a valid date"]);
  expect(optionalTime().parse("")).toBe("");
  expect(messages(optionalTime(), INVALID_INPUT)).toEqual(["Enter a valid time"]);
  expect(messages(requiredTime("Enter a time"), "")).toEqual(["Enter a time"]);
  expect(messages(requiredTime("Enter a time"), INVALID_INPUT)).toEqual(["Enter a valid time"]);
});

test("a rule about two dates sees an incomplete one as empty", () => {
  const range = z.object({ start: optionalDate(), end: optionalDate() }).superRefine(({ start, end }, context) => {
    if (start && end && end < start) context.addIssue({ code: "custom", message: "Wrong order" });
  });
  expect(messages(range, { start: INVALID_INPUT, end: "2026-12-26" })).toEqual(["Enter a valid date"]);
  expect(messages(range, { start: "2026-12-27", end: "2026-12-26" })).toEqual(["Wrong order"]);
});

test("checkField only checks a field that counts, and reports it in place", () => {
  const discount = z
    .object({ type: z.enum(["percent", "none"]), percent: z.string() })
    .superRefine(({ type, percent }, context) => {
      if (type === "percent") {
        checkField(context, "percent", requiredNumber("Enter a discount").pipe(z.number().max(100, "Too high")), percent);
      }
    });
  const errors = (value: unknown): unknown[] =>
    z.object({ slots: z.array(discount) }).safeParse({ slots: [value] }).error?.issues.map(({ path, message }) => [path, message]) ?? [];
  const path = ["slots", 0, "percent"];

  expect(errors({ type: "percent", percent: "" })).toEqual([[path, "Enter a discount"]]);
  expect(errors({ type: "percent", percent: "101" })).toEqual([[path, "Too high"]]);
  expect(errors({ type: "percent", percent: "NaN" })).toEqual([[path, "Enter a valid number"]]);
  expect(errors({ type: "none", percent: "NaN" })).toEqual([]);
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

test("an optional URL is empty or complete, and only an image can be a path", () => {
  for (const schema of [optionalUrl(), optionalImageUrl()]) {
    expect(schema.parse("")).toBe("");
    expect(schema.parse(" https://maps.google.com/?q=1 ")).toBe(" https://maps.google.com/?q=1 ");
    expect(messages(schema, "maps.google.com")).toEqual(["Enter a valid URL"]);
  }
  expect(messages(optionalUrl(), "/bank-qr.png")).toEqual(["Enter a valid URL"]);
  expect(optionalImageUrl().parse("/bank-qr.png")).toBe("/bank-qr.png");
});

test("checkField reports a field in a list at its whole path", () => {
  const schema = z.object({ sizes: z.array(z.string()) }).superRefine(({ sizes }, context) => {
    sizes.forEach((size, index) => checkField(context, ["sizes", index], requiredNumber("Enter a price"), size));
  });
  expect(schema.safeParse({ sizes: ["1", ""] }).error?.issues).toMatchObject([
    { path: ["sizes", 1], message: "Enter a price" },
  ]);
});
