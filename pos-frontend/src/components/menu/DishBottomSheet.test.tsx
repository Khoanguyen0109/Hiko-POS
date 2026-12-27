// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { enqueueSnackbar } from "notistack";
import { Provider } from "react-redux";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { axiosWrapper } from "@/https/axiosWrapper";
import { baseApi } from "@/redux/api/baseApi";
import { removeAllItems } from "@/redux/slices/cartSlice";
import store from "@/redux/store";
import type { Dish } from "@/types/dish";
import DishBottomSheet from "./DishBottomSheet";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

const originalAdapter = axiosWrapper.defaults.adapter;

const toppingsByCategory = {
  Syrups: [
    { _id: "t1", name: "Vanilla", price: 5000, isAvailable: true, category: "Syrups" },
    { _id: "t2", name: "Caramel", price: 10000, isAvailable: false, category: "Syrups" },
  ],
};

const dish: Dish = {
  _id: "d1",
  name: "Matcha Latte",
  price: 45000,
  category: null,
  isAvailable: true,
  hasSizeVariants: true,
  sizeVariants: [
    { size: "Small", price: 45000, isDefault: false },
    { size: "Medium", price: 55000, isDefault: true },
  ],
};

const onClose = vi.fn();
const onAddToOrder = vi.fn();

const renderSheet = (props: Record<string, unknown> = {}): void => {
  render(
    <Provider store={store}>
      <DishBottomSheet dish={dish} selectedCategory={{ _id: "c1", name: "Matcha" }} onClose={onClose} {...props} />
    </Provider>
  );
};

beforeEach(() => {
  axiosWrapper.defaults.adapter = (config) => {
    if (config.url === "/api/topping/by-category") {
      return Promise.resolve({ data: { data: toppingsByCategory }, status: 200, statusText: "OK", headers: {}, config });
    }
    return Promise.reject(new Error(`unexpected request: ${config.url ?? ""}`));
  };
});

afterEach(() => {
  cleanup();
  store.dispatch(removeAllItems());
  store.dispatch(baseApi.util.resetApiState());
  axiosWrapper.defaults.adapter = originalAdapter;
  onClose.mockReset();
  onAddToOrder.mockReset();
  vi.mocked(enqueueSnackbar).mockReset();
});

test("defaults to the variant flagged as default, and only shows available toppings", async () => {
  renderSheet();
  expect(await screen.findByText("Vanilla")).toBeTruthy();
  expect(screen.queryByText("Caramel")).toBeNull();
  // The default "M" variant's price, with no toppings yet: 55k.
  expect(screen.getByRole("button", { name: /Thêm vào đơn · 55k/ })).toBeTruthy();
});

test("an initialVariant overrides the one flagged as default", async () => {
  renderSheet({ initialVariant: dish.sizeVariants[0] });
  await screen.findByText("Vanilla");
  expect(screen.getByRole("button", { name: /Thêm vào đơn · 45k/ })).toBeTruthy();
});

test("adds a topping, increases the quantity, and reflects both in the total", async () => {
  renderSheet();
  await screen.findByText("Vanilla");
  const row = screen.getByText("Vanilla").closest("div")!.parentElement!;
  const [minus, plus] = row.querySelectorAll("button");
  expect((minus as HTMLButtonElement).disabled).toBe(true);

  fireEvent.click(plus);
  fireEvent.click(plus);
  // 55k (variant) + 2 * 5k (topping) = 65k, at quantity 1.
  expect(screen.getByText(/65k/)).toBeTruthy();
});

test("dispatches a cart item with the chosen variant, toppings and note, when there is no onAddToOrder", async () => {
  renderSheet();
  await screen.findByText("Vanilla");
  fireEvent.click(screen.getByText("Ít đá"));
  fireEvent.click(screen.getByText("Mang về"));
  fireEvent.click(screen.getByRole("button", { name: /Thêm vào đơn/ }));

  const items = store.getState().cart.items;
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({
    dishId: "d1",
    name: "Matcha Latte (Medium)",
    pricePerQuantity: 55000,
    quantity: 1,
    price: 55000,
    note: "Ít đá, Mang về",
    variant: { size: "Medium", price: 55000 },
    toppings: null,
  });
  expect(enqueueSnackbar).toHaveBeenCalledWith("Matcha Latte (Medium) đã thêm vào giỏ!", { variant: "success" });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("calls onAddToOrder instead of dispatching, with the same shape, when provided", async () => {
  renderSheet({ onAddToOrder });
  await screen.findByText("Vanilla");
  fireEvent.click(screen.getByRole("button", { name: /Thêm vào đơn/ }));

  expect(store.getState().cart.items).toHaveLength(0);
  expect(onAddToOrder).toHaveBeenCalledWith(
    expect.objectContaining({ dishId: "d1", name: "Matcha Latte (Medium)", price: 55000, toppings: [] })
  );
  expect(enqueueSnackbar).toHaveBeenCalledWith("Matcha Latte (Medium) đã thêm vào đơn!", { variant: "success" });
});

test("the add button is disabled, and says so, when the dish is unavailable", async () => {
  renderSheet({ dish: { ...dish, isAvailable: false } });
  await screen.findByText("Vanilla");
  const button = screen.getByRole("button", { name: "Hết hàng" });
  expect(button.hasAttribute("disabled")).toBe(true);
});

test("closing calls onClose without changing the cart", async () => {
  renderSheet();
  fireEvent.click(screen.getByLabelText("Close"));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(store.getState().cart.items).toEqual([]);
});
