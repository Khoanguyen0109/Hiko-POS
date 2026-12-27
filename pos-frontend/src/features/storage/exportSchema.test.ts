import { expect, test } from "vitest";
import type { StorageExport, StorageItem } from "@/types/storage";
import { createExportSchema, getAvailableStock, getStockError, toFormValues, toPayload } from "./exportSchema";
import type { ExportFormInput } from "./exportSchema";

const item: StorageItem = {
  _id: "item-1",
  name: "Matcha",
  code: "MATCHA",
  unit: "kg",
  currentStock: 1.5,
  minStock: 0,
  maxStock: 1000,
  averageCost: 100,
  lastPurchaseCost: 0,
  isActive: true,
};
const record: StorageExport = {
  _id: "export-1",
  storageItemId: { _id: "item-1" },
  quantity: 1.125,
  unit: "kg",
  reason: "to_store",
  destinationStore: "store-2",
  status: "completed",
  // Already December 26 in Vietnam.
  exportDate: "2026-12-25T18:30:00.000Z",
};
const input = toFormValues(record, "");

const errors = (values: Partial<ExportFormInput>, edited: StorageExport | null = record): unknown[] =>
  createExportSchema(() => [item], edited)
    .safeParse({ ...input, ...values })
    .error?.issues.map(({ path, message }) => [path.join("."), message]) ?? [];

test("an export goes through the form unchanged, on the same day in Vietnam", () => {
  const values = createExportSchema(() => [item], record).parse(input);
  expect(toPayload(values, "edit")).toEqual({
    storageItemId: "item-1",
    quantity: 1.125,
    reason: "to_store",
    destinationStore: "store-2",
    exportDate: "2026-12-26T05:00:00.000Z",
  });
});

test("only a completed export of the same item gives its quantity back", () => {
  expect(getAvailableStock(item, null)).toBe(1.5);
  expect(getAvailableStock(item, record)).toBe(2.625);
  expect(getAvailableStock(item, { ...record, status: "pending" })).toBe(1.5);
  expect(getAvailableStock({ ...item, _id: "item-2" }, record)).toBe(1.5);
});

test("an export can take all of the stock but no more", () => {
  expect(getStockError(item, null, 1.5)).toBe("");
  expect(getStockError(undefined, null, 1e9)).toBe("");
  expect(errors({ quantity: "1.51" }, null)).toEqual([["quantity", "Insufficient stock. Available: 1.5 kg"]]);
  expect(errors({ quantity: "2.63" })).toEqual([["quantity", "Insufficient stock. Available: 2.625 kg"]]);
  expect(errors({ quantity: "2.62" })).toEqual([]);
});

test("reports every wrong field", () => {
  expect(errors({ storageItemId: "", quantity: "0", exportDate: "", destinationStore: "" })).toEqual([
    ["storageItemId", "Please select a storage item"],
    ["exportDate", "Please choose the export date"],
    ["quantity", "Quantity must be greater than 0"],
    ["destinationStore", "Please select the destination store"],
  ]);
  expect(errors({ quantity: "invalid", exportDate: "2026-12-01" })).toEqual([["quantity", "Enter a valid number"]]);
});

test("a new export has no date, and an old reason becomes production", () => {
  const values = createExportSchema(() => [item], null).parse({ ...toFormValues(null, "store-1"), storageItemId: "item-1", quantity: "1" });
  expect(toPayload(values, "create")).toEqual({
    storeId: "store-1",
    storageItemId: "item-1",
    quantity: 1,
    reason: "production",
  });
  expect(toFormValues({ ...record, reason: "gift" } as unknown as StorageExport, "").reason).toBe("production");
});
