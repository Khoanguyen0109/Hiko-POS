import { expect, test } from "vitest";
import { buildSupplierPayload } from "./supplierPayload";

const formData = { name: "Matcha supplier", phone: "", email: "", isActive: false };

test("create omits empty fields", () => {
  expect(buildSupplierPayload(formData, "create")).toEqual({
    name: "Matcha supplier",
    isActive: false,
  });
});

test("edit keeps empty fields so they can be cleared", () => {
  expect(buildSupplierPayload(formData, "edit")).toEqual(formData);
});
