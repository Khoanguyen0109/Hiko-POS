import { expect, test } from "vitest";
import type { StorageItem } from "@/types/storage";
import { createStorageItemSchema, toCopyPayload, toFormValues, toPayload } from "./storageItemSchema";
import type { StorageItemFormInput, StoreRow } from "./storageItemSchema";

const item: StorageItem = {
  _id: "item-1",
  name: "Oat milk",
  code: "OAT",
  description: "Barista",
  category: "Milk",
  unit: "box",
  contentQuantity: 946.353,
  contentUnit: "ml",
  currentStock: 4,
  minStock: 0,
  maxStock: 0,
  averageCost: 33333.333333,
  lastPurchaseCost: 36000,
  isActive: true,
};
const rows: StoreRow[] = [
  { storeId: "store-1", name: "Hiko 1", code: "H1", isActive: true, itemId: "item-1" },
  { storeId: "store-2", name: "Hiko 2", code: "H2", isActive: false, itemId: null },
];
const input = toFormValues(item);
const schema = createStorageItemSchema(item, rows);

const errors = (values: Partial<StorageItemFormInput>): unknown[] =>
  schema.safeParse({ ...input, ...values }).error?.issues.map(({ path, message }) => [path.join("."), message]) ?? [];

const saved = {
  name: "Oat milk",
  code: "OAT",
  description: "Barista",
  category: "Milk",
  unit: "box",
  contentQuantity: 946.353,
  contentUnit: "ml",
  minStock: 0,
  maxStock: 0,
};

test("an item goes through the form unchanged, also with a long average cost and a maximum of 0", () => {
  expect(toPayload(schema.parse(input), item)).toEqual(saved);
});

test("an update sends a cost only when the user changed it, because an import may have changed it meanwhile", () => {
  const payload = (values: Partial<StorageItemFormInput>): object => toPayload(schema.parse({ ...input, ...values }), item);
  expect(payload({ name: "Oat drink" })).toEqual({ ...saved, name: "Oat drink" });
  expect(payload({ averageCost: "33000" })).toEqual({ ...saved, averageCost: 33000 });
  expect(payload({ lastPurchaseCost: "0" })).toEqual({ ...saved, lastPurchaseCost: 0 });
});

test("only a stored number may have more than two decimals", () => {
  expect(errors({ averageCost: "33333.334" })).toEqual([["averageCost", "Average cost can have at most 2 decimals"]]);
  expect(errors({ averageCost: "33333.33" })).toEqual([]);
});

test("applies the limits", () => {
  expect(errors({ minStock: "-1" })).toEqual([["minStock", "Min stock cannot be negative"]]);
  expect(errors({ minStock: "5", maxStock: "4.99" })).toEqual([
    ["maxStock", "Max stock must be greater than or equal to min stock"],
  ]);
  expect(errors({ minStock: "5", maxStock: "5" })).toEqual([]);
  expect(errors({ minStock: "1001", maxStock: "" })).toHaveLength(1);
  expect(errors({ lastPurchaseCost: "invalid" })).toEqual([["lastPurchaseCost", "Enter a valid number"]]);
});

test("only packages need a content", () => {
  const message = "Enter how much content is in each box/pack/bag (e.g. 1000 ml)";
  for (const contentQuantity of ["", "0"]) {
    expect(errors({ contentQuantity })).toEqual([["contentQuantity", message]]);
    expect(errors({ contentQuantity, unit: "liter" })).toEqual([]);
  }
  expect(toPayload(schema.parse({ ...input, unit: "liter" }), item)).not.toHaveProperty("contentQuantity");
});

test("needs a store, unless the stores are unknown", () => {
  const storeChoices = { "store-1": false };
  expect(errors({ storeChoices })).toEqual([["storeChoices", "Select at least one store"]]);
  expect(errors({ storeChoices: { ...storeChoices, "store-2": true } })).toEqual([]);
  expect(createStorageItemSchema(item, []).safeParse(input).success).toBe(true);
});

test("an update clears fields with a value that the backend saves, and empty numbers get their defaults", () => {
  const values = schema.parse({
    ...input,
    description: "",
    category: "",
    minStock: "",
    maxStock: "",
    averageCost: "",
    lastPurchaseCost: "",
  });
  const cleared = { category: "Ingredient", minStock: 0, maxStock: 1000, averageCost: 0, lastPurchaseCost: 0 };
  expect(toPayload(values, item)).toEqual({ ...saved, ...cleared, description: "" });
  expect(toPayload(values, null)).not.toHaveProperty("description");
});

test("a copy has no costs", () => {
  expect(toCopyPayload(schema.parse(input), "store-2")).toEqual({
    ...saved,
    averageCost: undefined,
    lastPurchaseCost: undefined,
    isActive: true,
    storeIds: ["store-2"],
  });
});
