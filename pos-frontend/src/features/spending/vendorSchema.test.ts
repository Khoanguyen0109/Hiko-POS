import { expect, test } from "vitest";
import { toFormValues, toPayload, vendorSchema } from "./vendorSchema";

const vendor = { _id: "vendor-1", name: "Tea House", phone: "0901234567", isActive: false };

test("a vendor goes through the form unchanged", () => {
  const values = vendorSchema.parse(toFormValues(vendor));
  expect(toPayload(values, "edit")).toEqual({ name: "Tea House", phone: "0901234567", isActive: false });
});

test("a new vendor is active, and needs a name", () => {
  const result = vendorSchema.safeParse(toFormValues(null));
  expect(toFormValues(null).isActive).toBe(true);
  expect(result.error?.issues.map(({ path, message }) => [path[0], message])).toEqual([
    ["name", "Enter a vendor name"],
  ]);
  expect(vendorSchema.safeParse({ ...toFormValues(null), name: "  " }).success).toBe(false);
});

test("an empty phone is left out of a create, and cleared by an update", () => {
  const values = vendorSchema.parse({ ...toFormValues(vendor), phone: "" });
  expect(toPayload(values, "create")).toEqual({ name: "Tea House", isActive: false });
  expect(toPayload(values, "edit")).toEqual({ name: "Tea House", phone: "", isActive: false });
});

test("a vendor without a phone gets an empty input", () => {
  expect(toFormValues({ _id: "vendor-2", name: "Tea", isActive: true }).phone).toBe("");
});
