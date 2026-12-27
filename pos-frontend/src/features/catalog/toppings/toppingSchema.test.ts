import { expect, test } from "vitest";
import { newToppingSchema, toFormValues, toStorePayload, toppingSchema, toToppingPayload } from "./toppingSchema";
import type { ToppingFormInput } from "./toppingSchema";

const input: ToppingFormInput = {
  name: " Pearls ",
  description: " Black ",
  price: "10000.5",
  category: "Kem",
  stores: { s1: { isEnabled: true, price: "" } },
};
const errorOf = (changes: Partial<ToppingFormInput>, schema = toppingSchema): string | undefined =>
  schema.safeParse({ ...input, ...changes }).error?.issues[0]?.message;

test("trims the texts and keeps the price a number", () => {
  expect(toToppingPayload(toppingSchema.parse(input))).toEqual({
    name: "Pearls",
    description: "Black",
    price: 10000.5,
    category: "Kem",
  });
});

test.each<[Partial<ToppingFormInput>, string]>([
  [{ name: "  " }, "Enter a name"],
  [{ name: "x".repeat(101) }, "Name can have at most 100 characters"],
  [{ description: "x".repeat(501) }, "Description can have at most 500 characters"],
  [{ price: "" }, "Enter a price"],
  [{ price: "-1" }, "Price cannot be negative"],
  [{ price: "1.234" }, "Price can have at most 2 decimals"],
  [{ category: "" }, "Select a category"],
  [{ stores: { s1: { isEnabled: true, price: "-1" } } }, "Store prices must be non-negative"],
])("refuses %o", (changes, message) => {
  expect(errorOf(changes)).toBe(message);
});

test("only an existing topping can be free", () => {
  expect(errorOf({ price: "0" })).toBeUndefined();
  expect(errorOf({ price: "0" }, newToppingSchema)).toBe("Price must be above 0");
});

test("a store follows the catalog unless it is off or has a price", () => {
  const payload = (isEnabled: boolean, price: string): object =>
    toStorePayload(toppingSchema.parse({ ...input, stores: { s1: { isEnabled, price } } }), "s1");
  expect(payload(true, "")).toEqual({ inherit: true });
  expect(payload(true, "0")).toEqual({ inherit: false, isAvailable: true, price: 0 });
  expect(payload(false, "")).toEqual({ inherit: false, isAvailable: false, price: null });
});

test("starts from the shared price, and from the first category for a new topping", () => {
  const topping = { _id: "t1", name: "Pearls", price: 12000, catalogPrice: 0, category: "Old", isAvailable: true };
  expect(toFormValues(topping, [], "Kem")).toEqual({
    name: "Pearls",
    description: "",
    price: "0",
    category: "Old",
    stores: {},
  });
  expect(toFormValues(null, [{ storeId: "s1", name: "Hiko", code: "", settings: null }], "Kem")).toEqual({
    name: "",
    description: "",
    price: "",
    category: "Kem",
    stores: { s1: { isEnabled: true, price: "" } },
  });
});
