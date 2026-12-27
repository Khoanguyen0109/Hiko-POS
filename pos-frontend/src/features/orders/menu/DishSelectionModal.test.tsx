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
import DishSelectionModal from "./DishSelectionModal";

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

const renderModal = (props: Record<string, unknown> = {}): void => {
  render(
    <Provider store={store}>
      <DishSelectionModal dish={dish} selectedCategory={{ _id: "c1", name: "Matcha" }} onClose={onClose} {...props} />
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

test("defaults to the variant flagged as default, and shows its price twice: on the dish and in the footer total", async () => {
  renderModal();
  expect(await screen.findByText("Choose Size")).toBeTruthy();
  expect(screen.getByRole("button", { name: /Add to Cart/ })).toBeTruthy();
  expect(screen.getAllByText(/55\.000/)).toHaveLength(2);
});

test("toppings are collapsed until their category is expanded, and unavailable ones are hidden", async () => {
  renderModal();
  await screen.findByText("Add Toppings (Optional)");
  expect(screen.queryByText("Vanilla")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Syrups/ }));
  expect(screen.getByText("Vanilla")).toBeTruthy();
  expect(screen.queryByText("Caramel")).toBeNull();
});

test("the footer total includes the variant, the toppings and the quantity", async () => {
  renderModal();
  await screen.findByText("Add Toppings (Optional)");
  fireEvent.click(screen.getByRole("button", { name: /Syrups/ }));
  const toppingRow = screen.getByText("Vanilla").closest("div")!.parentElement!.parentElement!;
  fireEvent.click(toppingRow.querySelectorAll("button")[1]);

  // 55.000 variant + 5.000 topping = 60.000 total at quantity 1.
  expect(screen.getByText("Toppings:").parentElement?.textContent).toMatch(/5\.000/);
  expect(screen.getByText("Total:").parentElement?.textContent).toMatch(/60\.000/);
});

test("dispatches a cart item with the free-text note, when there is no onAddToOrder", async () => {
  renderModal();
  await screen.findByText("Special Instructions (Optional)");
  fireEvent.change(screen.getByPlaceholderText(/special requests/i), { target: { value: "No sugar" } });
  fireEvent.click(screen.getByRole("button", { name: /Add to Cart/ }));

  const items = store.getState().cart.items;
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({
    dishId: "d1",
    name: "Matcha Latte (Medium)",
    price: 55000,
    note: "No sugar",
    toppings: null,
  });
  expect(enqueueSnackbar).toHaveBeenCalledWith("Matcha Latte (Medium) added to cart!", { variant: "success" });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("calls onAddToOrder instead of dispatching, with an undefined note when it is blank", async () => {
  renderModal({ onAddToOrder });
  await screen.findByText("Choose Size");
  fireEvent.click(screen.getByRole("button", { name: /Add to Cart/ }));

  expect(store.getState().cart.items).toHaveLength(0);
  expect(onAddToOrder).toHaveBeenCalledWith(expect.objectContaining({ dishId: "d1", note: undefined, toppings: [] }));
  expect(enqueueSnackbar).toHaveBeenCalledWith("Matcha Latte (Medium) added to order!", { variant: "success" });
});

test("the add button says unavailable, and is disabled, for a dish that is not available", async () => {
  renderModal({ dish: { ...dish, isAvailable: false } });
  await screen.findByText("Choose Size");
  const button = screen.getByRole("button", { name: "Not Available" });
  expect(button.hasAttribute("disabled")).toBe(true);
});
