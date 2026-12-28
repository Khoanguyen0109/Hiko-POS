import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Spending } from "@/types/spending";
import { spendingSchemas, toFormValues, toPayload } from "./spendingSchema";
import type { SpendingFormInput } from "./spendingSchema";

const spending: Spending = {
  _id: "spending-1",
  title: "Matcha",
  amount: 125000.5,
  currency: "USD",
  category: { _id: "category-1", name: "Supplies" },
  vendor: { _id: "vendor-1", name: "Tea House" },
  vendorName: "Tea House",
  paymentStatus: "paid",
  paymentMethod: "check",
  paymentDate: "2026-12-20T00:00:00.000Z",
  paymentReference: "TX1",
  receiptNumber: "R1",
  invoiceNumber: "I1",
};

const errors = (changes: Partial<SpendingFormInput>, mode: "create" | "edit" = "create"): unknown[] =>
  spendingSchemas[mode]
    .safeParse({ ...toFormValues(spending), ...changes })
    .error?.issues.map(({ path, message }) => [path[0], message]) ?? [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  // Already December 26 in Vietnam.
  vi.setSystemTime(new Date("2026-12-25T18:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

test("an expense goes through the form unchanged", () => {
  const { _id, ...details } = spending;
  expect(_id).toBe("spending-1");
  expect(toPayload(spendingSchemas.edit.parse(toFormValues(spending)), "edit")).toEqual({
    ...details,
    category: "category-1",
    vendor: "vendor-1",
  });
});

test("a new expense is due today in Vietnam, and needs a title, amount and category", () => {
  expect(toFormValues(null)).toMatchObject({ paymentDate: "2026-12-26", paymentStatus: "pending", paymentMethod: "cash" });
  expect(errors(toFormValues(null))).toEqual([
    ["title", "Enter a title"],
    ["category", "Select a category"],
    ["amount", "Enter an amount"],
  ]);
});

test("applies the limits of the title and the amount", () => {
  expect(errors({ title: ` ${"a".repeat(200)} ` })).toEqual([]);
  expect(errors({ title: "a".repeat(201) })).toEqual([["title", "Title must be 200 characters or fewer"]]);
  expect(errors({ amount: "0" })).toEqual([["amount", "Amount must be more than 0"]]);
  expect(errors({ amount: "0" }, "edit")).toEqual([]);
  expect(errors({ amount: "-1" }, "edit")).toEqual([["amount", "Amount cannot be negative"]]);
  expect(errors({ amount: "1.005" })).toEqual([["amount", "Amount can have at most 2 decimals"]]);
});

test("a create omits empty fields, and an update clears them", () => {
  const values = spendingSchemas.edit.parse({
    ...toFormValues(spending),
    vendor: "",
    vendorName: "",
    paymentDate: "",
    paymentReference: "",
    receiptNumber: "",
    invoiceNumber: "",
  });
  const kept = {
    title: "Matcha",
    amount: 125000.5,
    currency: "USD",
    category: "category-1",
    paymentStatus: "paid",
    paymentMethod: "check",
  };
  expect(toPayload(values, "create")).toEqual(kept);
  expect(toPayload(values, "edit")).toEqual({
    ...kept,
    vendor: null,
    vendorName: "",
    paymentDate: null,
    paymentReference: "",
    receiptNumber: "",
    invoiceNumber: "",
  });
});

test("an expense without a payment date does not get one", () => {
  expect(toFormValues({ ...spending, paymentDate: null }).paymentDate).toBe("");
  expect(toFormValues({ ...spending, paymentDate: undefined }).paymentDate).toBe("");
});
