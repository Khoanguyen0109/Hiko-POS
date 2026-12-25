import { describe, expect, test } from "vitest";
import toppingReducer, {
  addToppingToItem,
  clearItemToppings,
  clearSelectedToppings,
  removeToppingFromItem,
} from "./toppingSlice";

type ToppingAction = Parameters<typeof toppingReducer>[1];

const run = (...actions: ToppingAction[]): ReturnType<typeof toppingReducer>["selectedToppings"] =>
  actions.reduce((state, action) => toppingReducer(state, action), toppingReducer(undefined, { type: "init" }))
    .selectedToppings;

const pearl = { dishId: "tea", toppingId: "pearl" };
const jelly = { dishId: "tea", toppingId: "jelly", quantity: 2 };

describe("selected toppings", () => {
  test("adds toppings per dish, one by default", () => {
    expect(run(addToppingToItem(pearl), addToppingToItem(jelly))).toEqual({
      tea: [
        { toppingId: "pearl", quantity: 1 },
        { toppingId: "jelly", quantity: 2 },
      ],
    });
  });

  test("adding a topping again replaces its quantity", () => {
    expect(run(addToppingToItem(pearl), addToppingToItem({ ...pearl, quantity: 3 }))).toEqual({
      tea: [{ toppingId: "pearl", quantity: 3 }],
    });
  });

  test("removing the last topping drops the dish", () => {
    expect(run(addToppingToItem(pearl), addToppingToItem(jelly), removeToppingFromItem(pearl))).toEqual({
      tea: [{ toppingId: "jelly", quantity: 2 }],
    });
    expect(run(addToppingToItem(pearl), removeToppingFromItem(pearl))).toEqual({});
    expect(run(removeToppingFromItem(pearl))).toEqual({});
  });

  test("clears one dish or all of them", () => {
    const other = addToppingToItem({ dishId: "coffee", toppingId: "pearl" });

    expect(run(addToppingToItem(pearl), other, clearItemToppings({ dishId: "tea" }))).toEqual({
      coffee: [{ toppingId: "pearl", quantity: 1 }],
    });
    expect(run(addToppingToItem(pearl), other, clearSelectedToppings())).toEqual({});
  });
});
