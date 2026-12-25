import { expect, test } from "vitest";
import type { Supplier } from "@/types/storage";
import { supplierSchema, toFormValues, toPayload } from "./supplierSchema";
import type { SupplierFormInput } from "./supplierSchema";

const details = {
  name: "Matcha supplier",
  code: "MATCHA-1",
  email: "matcha@example.com",
  phone: "0912345678",
  address: "1 Le Loi",
  taxId: "123",
  notes: "Delivers on Monday",
  isActive: false,
};
const supplier: Supplier = { _id: "supplier-1", ...details };
const cleared = { code: "", email: "", phone: "", address: "", taxId: "", notes: "" };

const errors = (changes: Partial<SupplierFormInput>): unknown[] =>
  supplierSchema.safeParse({ ...details, ...changes }).error?.issues.map(({ path, message }) => [path[0], message]) ?? [];

test("a supplier goes through the form unchanged", () => {
  expect(toPayload(supplierSchema.parse(toFormValues(supplier)), "edit")).toEqual(details);
});

test("a new supplier is active, and needs only a name", () => {
  expect(toFormValues(null)).toEqual({ name: "", ...cleared, isActive: true });
  expect(errors(toFormValues(null))).toEqual([["name", "Supplier name is required"]]);
});

test("applies the limits of the name and the email", () => {
  expect(errors({ name: " M " })).toEqual([["name", "Supplier name must be at least 2 characters"]]);
  expect(errors({ name: "Ma" })).toEqual([]);
  expect(errors({ email: "matcha@example" })).toEqual([["email", "Please enter a valid email address"]]);
});

test("a create omits empty fields, and an update sends them to clear them", () => {
  const values = supplierSchema.parse({ ...details, ...cleared });
  expect(toPayload(values, "create")).toEqual({ name: "Matcha supplier", isActive: false });
  expect(toPayload(values, "edit")).toEqual({ name: "Matcha supplier", ...cleared, isActive: false });
});

test("a supplier without details gets empty inputs", () => {
  expect(toFormValues({ _id: "supplier-2", name: "Tea", isActive: true })).toEqual({
    name: "Tea",
    ...cleared,
    isActive: true,
  });
});
