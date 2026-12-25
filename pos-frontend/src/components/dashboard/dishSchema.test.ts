import { expect, test } from "vitest";
import type { Dish } from "@/types/dish";
import { dishSchema, toDishPayload, toFormValues, toStorePayload } from "./dishSchema";
import type { DishFormInput, DishStoreChoice } from "./dishSchema";

const dish: Dish = {
  _id: "d1",
  name: "Latte",
  price: 45000,
  category: "c1",
  hasSizeVariants: true,
  sizeVariants: [
    { size: "Medium", price: 45000, isDefault: false },
    { size: "Large", price: 55000, isDefault: false },
  ],
  isAvailable: true,
};
const choice: DishStoreChoice = { storeId: "s1", name: "Hiko 1", code: "H1", settings: null };
const start = toFormValues(dish, [choice]);

const errors = (changes: Partial<DishFormInput>): unknown[] =>
  dishSchema.safeParse({ ...start, ...changes }).error?.issues.map(({ path, message }) => [path.join("."), message]) ?? [];

const withStore = (changes: Partial<DishFormInput["stores"][string]>): DishFormInput["stores"] => ({
  s1: { ...start.stores.s1, ...changes },
});

test("exactly one size is the default, as the backend would choose it", () => {
  const defaults = (flags: boolean[]): boolean[] =>
    toFormValues(
      { ...dish, sizeVariants: dish.sizeVariants.map((size, index) => ({ ...size, isDefault: flags[index] })) },
      []
    ).sizeVariants.map(({ isDefault }) => isDefault);
  expect(defaults([false, false])).toEqual([true, false]);
  expect(defaults([true, true])).toEqual([true, false]);
  expect(defaults([false, true])).toEqual([false, true]);
  expect(toFormValues(null, []).sizeVariants).toEqual([{ size: "Medium", price: "", isDefault: true }]);
});

test("needs a name, a category and a price", () => {
  expect(errors({ name: " ", category: "", hasSizeVariants: false, price: "" })).toEqual([
    ["name", "Enter a dish name"],
    ["category", "Select a category"],
    ["price", "Enter a price"],
  ]);
});

test("a single price can be 0, but the price of a size cannot", () => {
  expect(errors({ hasSizeVariants: false, price: "0" })).toEqual([]);
  expect(errors({ hasSizeVariants: false, price: "-1" })).toEqual([["price", "Price cannot be negative"]]);
  expect(errors({ hasSizeVariants: false, price: "1.005" })).toEqual([["price", "Price can have at most 2 decimals"]]);
  expect(errors({ sizeVariants: [{ size: "Small", price: "0", isDefault: true }] })).toEqual([
    ["sizeVariants.0.price", "Price must be above 0"],
  ]);
});

test("a store price can be empty or 0, and only the sizes of the dish count", () => {
  expect(errors({ stores: withStore({ sizePrices: { Medium: "0", Large: "", Small: "-1" }, price: "-1" }) })).toEqual([]);
  expect(errors({ stores: withStore({ sizePrices: { Large: "-1" } }) })).toEqual([
    ["stores.s1.sizePrices.Large", "Store prices must be non-negative"],
  ]);
});

test("the image can be a file of this app", () => {
  expect(errors({ image: "/latte.png" })).toEqual([]);
  expect(errors({ image: "latte.png" })).toEqual([["image", "Enter a valid URL"]]);
});

test("a store without own settings follows the catalog", () => {
  const values = dishSchema.parse(start);
  expect(toStorePayload(values, "s1")).toEqual({ inherit: true });
  expect(toDishPayload(values)).not.toHaveProperty("stores");
});

test("a store price of 0 is kept, and a closed store keeps its prices", () => {
  const values = dishSchema.parse({ ...start, stores: withStore({ isEnabled: false, sizePrices: { Medium: "0" } }) });
  expect(toStorePayload(values, "s1")).toEqual({
    inherit: false,
    isAvailable: false,
    price: null,
    sizeVariants: [{ size: "Medium", price: 0 }],
  });
});
