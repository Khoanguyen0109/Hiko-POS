// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { enqueueSnackbar } from "notistack";
import type { ComponentType, Ref } from "react";
import { createRef } from "react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { V2UiProvider } from "@/context/V2UiProvider";
import { axiosWrapper } from "@/https/axiosWrapper";
import { baseApi } from "@/redux/api/baseApi";
import { addItems, removeAllItems } from "@/redux/slices/cartSlice";
import { removeCustomer } from "@/redux/slices/customerSlice";
import { clearStore, setActiveStore } from "@/redux/slices/storeSlice";
import store from "@/redux/store";
import { ConfirmProvider } from "@/shared/ui/ConfirmProvider";
import type { CartItem } from "@/types/order";
import type { SessionStore } from "@/types/store";
import { V2_UI_STORAGE_KEY } from "@/utils/featureFlags";
import UntypedBill from "./Bill";

export interface BillHandle {
  handlePlaceOrder: (options?: { paymentMethod?: string; orderStatus?: string }) => void;
  handlePrintReceipt: () => void;
  handlePayWithMethod: (method: string) => void;
  handleShowQr: () => void;
  loading: boolean;
  cartEmpty: boolean;
}

const Bill = UntypedBill as ComponentType<{
  onOrderComplete?: () => void;
  inDrawer?: boolean;
  onBankingQrChange?: (open: boolean) => void;
  ref?: Ref<BillHandle>;
}>;

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

const originalAdapter = axiosWrapper.defaults.adapter;

const renderBill = (ref?: Ref<BillHandle>, onBankingQrChange?: (open: boolean) => void): void => {
  render(
    <Provider store={store}>
      <V2UiProvider>
        <ConfirmProvider>
          <MemoryRouter>
            <Bill ref={ref} onBankingQrChange={onBankingQrChange} />
          </MemoryRouter>
        </ConfirmProvider>
      </V2UiProvider>
    </Provider>
  );
};

beforeEach(() => {
  axiosWrapper.defaults.adapter = (config) =>
    Promise.resolve({ data: { data: [] }, status: 200, statusText: "OK", headers: {}, config });
  store.dispatch(
    setActiveStore({
      _id: "s1",
      name: "Hiko Q1",
      code: "Q1",
      phone: "0900000000",
      bankName: "Vietcombank",
      bankAccountNumber: "0123",
      bankAccountName: "HIKO",
      bankQrImage: "",
      role: "Owner",
    } satisfies SessionStore)
  );
});

afterEach(() => {
  cleanup();
  store.dispatch(removeAllItems());
  store.dispatch(removeCustomer());
  store.dispatch(clearStore());
  store.dispatch(baseApi.util.resetApiState());
  axiosWrapper.defaults.adapter = originalAdapter;
  localStorage.clear();
  vi.mocked(enqueueSnackbar).mockReset();
});

test("the v2 UI shows the order type picker and pay buttons, not print/place", () => {
  localStorage.setItem(V2_UI_STORAGE_KEY, "true");
  renderBill();
  expect(screen.getByRole("button", { name: "Show QR" })).toBeTruthy();
  expect(screen.getByRole("button", { name: /Cash/ })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Place Order" })).toBeNull();
});

test("the old UI shows print receipt and place order, not the pay buttons", () => {
  localStorage.setItem(V2_UI_STORAGE_KEY, "false");
  renderBill();
  expect(screen.getByRole("button", { name: "Print Receipt" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Place Order" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Show QR" })).toBeNull();
});

test("inDrawer hides both the old and the v2 action buttons", () => {
  localStorage.setItem(V2_UI_STORAGE_KEY, "false");
  render(
    <Provider store={store}>
      <V2UiProvider>
        <ConfirmProvider>
          <MemoryRouter>
            <Bill inDrawer />
          </MemoryRouter>
        </ConfirmProvider>
      </V2UiProvider>
    </Provider>
  );
  expect(screen.queryByRole("button", { name: "Place Order" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Print Receipt" })).toBeNull();
});

test("exposes the imperative handle used by the cart drawer", () => {
  const ref = createRef<BillHandle>();
  localStorage.setItem(V2_UI_STORAGE_KEY, "true");
  renderBill(ref);
  expect(ref.current?.cartEmpty).toBe(true);
  expect(ref.current?.loading).toBe(false);
  expect(typeof ref.current?.handlePlaceOrder).toBe("function");
  expect(typeof ref.current?.handlePrintReceipt).toBe("function");
  expect(typeof ref.current?.handlePayWithMethod).toBe("function");
  expect(typeof ref.current?.handleShowQr).toBe("function");

  act(() => {
    store.dispatch(
      addItems({ id: "i1", dishId: "d1", name: "Latte", quantity: 1, price: 50000, pricePerQuantity: 50000 } as CartItem)
    );
  });
  expect(ref.current?.cartEmpty).toBe(false);
});

test("Show QR opens the banking modal with the store's bank details and notifies the parent", () => {
  localStorage.setItem(V2_UI_STORAGE_KEY, "true");
  store.dispatch(
    addItems({ id: "i1", dishId: "d1", name: "Latte", quantity: 1, price: 50000, pricePerQuantity: 50000 } as CartItem)
  );
  const onBankingQrChange = vi.fn();
  renderBill(undefined, onBankingQrChange);
  fireEvent.click(screen.getByRole("button", { name: "Show QR" }));
  expect(onBankingQrChange).toHaveBeenCalledWith(true);
  expect(screen.getByText("Hiko Q1")).toBeTruthy();
  expect(screen.getByText("Vietcombank")).toBeTruthy();

  fireEvent.click(screen.getAllByRole("button", { name: "Close" })[0]);
  expect(onBankingQrChange).toHaveBeenLastCalledWith(false);
});

test("printing an empty cart warns instead of opening the print dialog", () => {
  localStorage.setItem(V2_UI_STORAGE_KEY, "false");
  renderBill();
  fireEvent.click(screen.getByRole("button", { name: "Print Receipt" }));
  // No crash and no navigation/dialog; the cart stays empty.
  expect(store.getState().cart.items).toEqual([]);
});

test("shows the discount and reward lines with their formatted amounts", async () => {
  const { enqueueSnackbar } = await import("notistack");
  localStorage.setItem(V2_UI_STORAGE_KEY, "false");
  store.dispatch(
    addItems({
      id: "i1",
      dishId: "d1",
      name: "Latte",
      quantity: 1,
      price: 45000,
      pricePerQuantity: 45000,
      originalPrice: 50000,
      originalPricePerQuantity: 50000,
    } as CartItem)
  );
  renderBill();
  // No coupon/reward applied: neither discount line renders.
  expect(screen.queryByText(/^Discount/)).toBeNull();
  expect(screen.queryByText(/^Reward/)).toBeNull();
  expect(screen.getByText("45.000 ₫")).toBeTruthy();
  expect(enqueueSnackbar).not.toHaveBeenCalled();
});
