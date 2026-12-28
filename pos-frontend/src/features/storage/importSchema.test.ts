import { expect, test } from "vitest";
import type { StorageImport, StorageItem } from "@/types/storage";
import { createImportSchema, getPriceLimit, toFormValues, toPayload } from "./importSchema";
import type { ImportFormInput } from "./importSchema";

const item: StorageItem = {
  _id: "item-1",
  name: "Matcha",
  code: "MATCHA",
  unit: "kg",
  currentStock: 1,
  minStock: 0,
  maxStock: 1000,
  averageCost: 100,
  lastPurchaseCost: 0,
  isActive: true,
};
const record: StorageImport = {
  _id: "import-1",
  storageItemId: { _id: "item-1", name: "Matcha" },
  quantity: 1.125,
  unit: "kg",
  unitCost: 33.333,
  totalCost: 37.499625,
  source: "supplier",
  supplierId: "supplier-1",
  supplierInvoice: "INV-1",
  status: "pending",
  importDate: "2026-12-20T05:00:00.000Z",
};
const input = toFormValues(record, "");
const schema = createImportSchema(() => [item], record);

const errors = (values: Partial<ImportFormInput>): unknown[] =>
  schema.safeParse({ ...input, ...values }).error?.issues.map(({ path, message }) => [path.join("."), message]) ?? [];

test("an import goes through the form unchanged, also with more than two decimals", () => {
  expect(toPayload(schema.parse(input), "edit")).toEqual({
    storageItemId: "item-1",
    quantity: 1.125,
    unitCost: 33.333,
    source: "supplier",
    supplierId: "supplier-1",
    supplierInvoice: "INV-1",
  });
});

test("applies the limits of the quantity and the cost", () => {
  expect(errors({ quantity: "0" })).toEqual([["quantity", "Quantity must be greater than 0"]]);
  expect(errors({ quantity: "1.126" })).toEqual([["quantity", "Quantity can have at most 2 decimals"]]);
  expect(errors({ quantity: "invalid" })).toEqual([["quantity", "Enter a valid number"]]);
  expect(errors({ unitCost: "0" })).toEqual([["unitCost", "Unit cost must be greater than 0"]]);
  expect(errors({ unitCost: "invalid" })).toEqual([["unitCost", "Enter a valid number"]]);
  expect(errors({ unitCost: "199.99" })).toEqual([]);
  expect(errors({ unitCost: "200" })).toEqual([
    ["unitCost", "Unit cost is at least double the average cost (100 VND)."],
  ]);
});

test("a transfer needs a store and no cost", () => {
  const transfer = { source: "from_store" as const, unitCost: "" };
  expect(errors(transfer)).toEqual([["sourceStore", "Please select the source store"]]);
  expect(toPayload(schema.parse({ ...input, ...transfer, sourceStore: "store-2" }), "edit")).toEqual({
    storageItemId: "item-1",
    quantity: 1.125,
    source: "from_store",
    sourceStore: "store-2",
  });
});

test("only a new import names its store, and leaves out empty fields", () => {
  const values = schema.parse({ ...input, storeId: "store-1", supplierId: "", supplierInvoice: "" });
  expect(toPayload(values, "create")).toEqual({
    storeId: "store-1",
    storageItemId: "item-1",
    quantity: 1.125,
    unitCost: 33.333,
    source: "supplier",
  });
  expect(toPayload(values, "edit")).not.toHaveProperty("storeId");
});

test("an old source that is no longer offered becomes a supplier", () => {
  const old = { ...record, source: "market" } as unknown as StorageImport;
  expect(toFormValues(old, "").source).toBe("supplier");
});

test("an item without costs has no price limit", () => {
  expect(getPriceLimit({ ...item, averageCost: 0 }, 1e9)).toEqual({ hint: "", error: "" });
  expect(getPriceLimit(undefined, 1e9)).toEqual({ hint: "", error: "" });
});
