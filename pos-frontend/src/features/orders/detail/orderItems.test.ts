import { describe, expect, test } from "vitest";
import type { OrderItem } from "@/types/order";
import { getItemId, getUnitPrice, toOrderItemPayload, withQuantity } from "./orderItems";

const line: OrderItem = { name: "Latte", dishId: "d1", quantity: 2, price: 90000 };

test.each<[string, Partial<OrderItem>, number]>([
  ["the stored price", { pricePerQuantity: 40000 }, 40000],
  ["a stored price of zero", { pricePerQuantity: 0 }, 0],
  ["the share of an old line", {}, 45000],
  ["the price of an old line without a quantity", { quantity: 0 }, 90000],
])("the unit price is %s", (_name, changes, expected) => {
  expect(getUnitPrice({ ...line, ...changes })).toBe(expected);
});

describe("withQuantity", () => {
  test("keeps the discount per piece", () => {
    const discounted = { ...line, pricePerQuantity: 45000, originalPricePerQuantity: 50000, originalPrice: 100000 };
    expect(withQuantity(discounted, 3)).toEqual({ ...discounted, quantity: 3, price: 135000, originalPrice: 150000 });
  });

  test("calculates the prices of an old line from its total", () => {
    expect(withQuantity(line, 1)).toEqual({ ...line, quantity: 1, price: 45000, originalPrice: 45000 });
  });
});

describe("toOrderItemPayload", () => {
  test("sends ids in place of populated records, and nothing else that is stored", () => {
    const stored = {
      ...line,
      _id: "i1",
      dishId: { _id: "d1", name: "Latte" },
      toppings: [{ _id: "x", toppingId: { _id: "t1", name: "Pearls" }, name: "Pearls", price: 5000, quantity: 2 }],
    };
    expect(toOrderItemPayload(stored)).toEqual({
      itemType: "dish",
      dishId: "d1",
      name: "Latte",
      pricePerQuantity: 45000,
      quantity: 2,
      price: 90000,
      originalPricePerQuantity: 45000,
      originalPrice: 90000,
      toppings: [{ toppingId: "t1", name: "Pearls", price: 5000, quantity: 2 }],
    });
  });

  test("a topping has no dish and no toppings of its own", () => {
    const payload = toOrderItemPayload({ itemType: "topping", toppingId: "t2", name: "Foam", quantity: 1, price: 5000, toppings: null });
    expect(payload).toMatchObject({ itemType: "topping", toppingId: "t2", toppings: [] });
    expect(payload).not.toHaveProperty("dishId");
  });

  test("a deleted dish stays without an id, so that the backend refuses the line", () => {
    expect(toOrderItemPayload({ ...line, dishId: null }).dishId).toBeNull();
  });
});

test.each<[string, Partial<OrderItem>, string | null]>([
  ["a dish", { dishId: "d1" }, "d1"],
  ["a populated dish", { dishId: { _id: "d2" } }, "d2"],
  ["a deleted dish", { dishId: null }, null],
  ["a topping", { itemType: "topping", toppingId: "t1" }, "t1"],
])("the id of a line with %s", (_name, changes, expected) => {
  expect(getItemId({ ...line, ...changes })).toBe(expected);
});
