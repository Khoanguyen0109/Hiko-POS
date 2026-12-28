// @vitest-environment jsdom
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  backend,
  click,
  dishItem,
  failSaves,
  messages,
  openOrder,
  ORDER_URL,
  saves,
  settle,
  startBackend,
  textOf,
  toppingItem,
} from "./orderDetail.testUtils";
import { refetchAll } from "@/pages/renderPage.testUtils";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

beforeEach(startBackend);
afterEach(cleanup);

const button = (name: string, line = 0): HTMLButtonElement => screen.getAllByRole<HTMLButtonElement>("button", { name })[line];
const editors = (): string[] =>
  screen.queryAllByRole("button", { name: "Increase quantity" }).map((plus) => textOf(plus.closest(".p-4")));
const edit = async (changes: object = {}): Promise<void> => {
  await openOrder(changes);
  await click("Edit Order");
};

/** The lines as they are sent back without a change. */
const sentDish = {
  itemType: "dish",
  dishId: "d1",
  name: "Matcha latte",
  pricePerQuantity: 45000,
  quantity: 2,
  price: 90000,
  originalPricePerQuantity: 50000,
  originalPrice: 100000,
  category: "Tea",
  image: "/latte.jpg",
  note: "Less ice",
  variant: { size: "Large", price: 40000, cost: 9000 },
  toppings: [{ toppingId: "t1", name: "Pearls", price: 10000, quantity: 1 }],
};
const sentTopping = {
  itemType: "topping",
  toppingId: "t2",
  name: "Foam",
  pricePerQuantity: 10000,
  quantity: 2,
  price: 20000,
  originalPricePerQuantity: 10000,
  originalPrice: 20000,
  toppings: [],
};
const saved = (...items: object[]): unknown[] => [["patch", `${ORDER_URL}/items`, { items }]];

test("the lines are sent with ids and prices, and the page leaves the editor", async () => {
  await edit();
  expect(editors()).toEqual([
    "Matcha latteTea90.000 ₫45.000 ₫ × 2Size: LargeToppings: PearlsNote: Less ice2",
    "Foam20.000 ₫10.000 ₫ × 22",
  ]);
  await click("Save");
  expect(saves()).toEqual(saved(sentDish, sentTopping));
  expect(messages()).toEqual([["success", "Order updated successfully!"]]);
  expect(editors()).toEqual([]);
  expect(button("Edit Order")).toBeTruthy();
});

test("a quantity changes both prices of its line, and does not go below one", async () => {
  await edit();
  await click(button("Increase quantity"));
  await click(button("Decrease quantity", 1));
  expect(button("Decrease quantity", 1).disabled).toBe(true);
  await click("Save");
  expect(saves()).toEqual(
    saved(
      { ...sentDish, quantity: 3, price: 135000, originalPrice: 150000 },
      { ...sentTopping, quantity: 1, price: 10000, originalPrice: 10000 }
    )
  );
});

test("a line can be removed, but not all of them", async () => {
  await edit();
  await click(button("Remove item"));
  expect(editors()).toHaveLength(1);
  await click(button("Remove item"));
  expect(screen.queryByText('No items. Click "Add Items" to add dishes.')).not.toBeNull();
  expect(button("Save").disabled).toBe(true);
  expect(saves()).toEqual([]);
});

test("cancelling forgets the changes", async () => {
  await edit();
  await click(button("Remove item"));
  await click("Cancel");
  expect(editors()).toEqual([]);
  await click("Edit Order");
  expect(editors()).toHaveLength(2);
  expect(saves()).toEqual([]);
});

test("a dish and a topping can be added", async () => {
  await edit({ items: [toppingItem] });
  await click("Add");
  const sheet = within(screen.getByRole("dialog"));
  await click(sheet.getByRole("button", { name: /Oolong/ }));
  await click(/^Add to (Order|Cart)/i);
  await click(sheet.getByRole("button", { name: "Topping" }));
  await click(sheet.getByRole("button", { name: /Jelly/ }));
  expect(messages()).toContainEqual(["success", "Jelly đã thêm vào đơn!"]);
  await click(sheet.getByRole("button", { name: /close/i }));
  await click("Save");
  const [[, , body]] = saves() as [string, string, { items: Record<string, unknown>[] }][];
  expect(body.items).toEqual([
    sentTopping,
    {
      itemType: "dish",
      dishId: "d2",
      name: "Oolong",
      pricePerQuantity: 30000,
      quantity: 1,
      price: 30000,
      originalPricePerQuantity: 30000,
      originalPrice: 30000,
      category: "Tea",
      image: expect.any(String) as string,
      toppings: [],
    },
    {
      itemType: "topping",
      toppingId: "t3",
      name: "Jelly",
      pricePerQuantity: 7000,
      quantity: 1,
      price: 7000,
      originalPricePerQuantity: 7000,
      originalPrice: 7000,
      category: "Topping",
      image: null,
      note: null,
      variant: null,
      toppings: [],
    },
  ]);
});

test("a failure keeps the changes", async () => {
  await edit();
  await click(button("Increase quantity"));
  failSaves("");
  await click("Save");
  expect(messages()).toEqual([["error", "Failed to update order"]]);
  expect(editors()[0]).toContain("× 3");
});

test("changes stay when the order is loaded again meanwhile, and are gone after cancelling", async () => {
  await edit();
  await click(button("Increase quantity"));
  backend.order = { ...backend.order, items: [{ ...dishItem, quantity: 5, price: 225000 }] };
  await refetchAll();
  await settle();
  expect(editors()).toHaveLength(2);
  expect(editors()[0]).toContain("× 3");
  await click("Cancel");
  await click("Edit Order");
  expect(editors()).toHaveLength(1);
  expect(editors()[0]).toContain("× 5");
});

test("editing keeps a vendor that is not saved yet", async () => {
  await openOrder();
  await click("Grab");
  await click("Edit Order");
  await click("Cancel");
  await click("Cash Payment");
  expect(saves()).toEqual([
    ["put", ORDER_URL, { orderStatus: "completed", paymentMethod: "Cash", thirdPartyVendor: "Grab" }],
  ]);
});

test("editing ends when the order is no longer in progress", async () => {
  await edit();
  await click(button("Remove item"));
  await click("Add");
  backend.beforeSave = () => {
    backend.order = { ...backend.order, orderStatus: "completed", paymentMethod: "Cash" };
  };
  await click("Cash Payment");
  expect(editors()).toEqual([]);
  expect(screen.queryByText("Foam")).not.toBeNull();
  expect(screen.queryByRole("img", { name: "Matcha latte" })).not.toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
});
