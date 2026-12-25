// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError } from "axios";
import { enqueueSnackbar } from "notistack";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { V2UiProvider } from "@/context/V2UiProvider";
import { axiosWrapper } from "@/https/axiosWrapper";
import { addItems, removeAllItems } from "@/redux/slices/cartSlice";
import store from "@/redux/store";
import { ConfirmProvider } from "@/shared/ui/ConfirmProvider";
import type { CartItem } from "@/types/order";
import { V2_UI_STORAGE_KEY } from "@/utils/featureFlags";
import Bill from "./Bill";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

const originalAdapter = axiosWrapper.defaults.adapter;
let ordersSent: number;

beforeEach(() => {
  ordersSent = 0;
  axiosWrapper.defaults.adapter = (config) => {
    if (config.method === "get") {
      return Promise.resolve({ data: { data: [] }, status: 200, statusText: "OK", headers: {}, config });
    }
    ordersSent += 1;
    return Promise.reject(new AxiosError("timeout", "ETIMEDOUT", config));
  };
  localStorage.setItem(V2_UI_STORAGE_KEY, "false");
  store.dispatch(
    addItems({ id: "i1", dishId: "d1", name: "Latte", quantity: 1, price: 50000, pricePerQuantity: 50000 } as CartItem)
  );
  render(
    <Provider store={store}>
      <V2UiProvider>
        <ConfirmProvider>
          <MemoryRouter initialEntries={["/menu"]}>
            <Routes>
              <Route path="/menu" element={<Bill />} />
              <Route path="/orders" element={<p>All orders</p>} />
            </Routes>
          </MemoryRouter>
        </ConfirmProvider>
      </V2UiProvider>
    </Provider>
  );
});

afterEach(() => {
  cleanup();
  store.dispatch(removeAllItems());
  axiosWrapper.defaults.adapter = originalAdapter;
  localStorage.clear();
  vi.mocked(enqueueSnackbar).mockReset();
});

test("an order that timed out asks to look at the orders, and keeps the cart", async () => {
  fireEvent.click(screen.getByRole("button", { name: "Place Order" }));

  await screen.findByText("Was the order placed?");
  expect(ordersSent).toBe(1);
  // Not also reported as failed.
  expect(enqueueSnackbar).not.toHaveBeenCalled();
  expect(store.getState().cart.items).toHaveLength(1);

  fireEvent.click(screen.getByRole("button", { name: "Open Orders" }));
  await waitFor(() => expect(screen.queryByText("All orders")).not.toBeNull());
  expect(store.getState().cart.items).toHaveLength(1);
});
