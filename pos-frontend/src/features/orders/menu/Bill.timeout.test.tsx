// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError } from "axios";
import type { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { enqueueSnackbar } from "notistack";
import type { ComponentType } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { REWARD_PROGRAM_TYPE } from "@/constants/campaign";
import { V2UiProvider } from "@/context/V2UiProvider";
import { axiosWrapper } from "@/https/axiosWrapper";
import { baseApi } from "@/redux/api/baseApi";
import { addItems, removeAllItems } from "@/redux/slices/cartSlice";
import { removeCustomer, setCustomer } from "@/redux/slices/customerSlice";
import { applyReward, clearCustomerRewards, removeAppliedReward, selectCustomer } from "@/redux/slices/rewardSlice";
import store from "@/redux/store";
import { ConfirmProvider } from "@/shared/ui/ConfirmProvider";
import type { CartItem } from "@/types/order";
import type { AvailableReward } from "@/types/reward";
import { V2_UI_STORAGE_KEY } from "@/utils/featureFlags";
import UntypedBill from "./Bill";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

/** The untyped component does not tell its props. */
const Bill = UntypedBill as ComponentType<{ onOrderComplete: () => void }>;

const originalAdapter = axiosWrapper.defaults.adapter;
const onOrderComplete = vi.fn();
let ordersSent: Record<string, unknown>[];
let failOrder: (config: InternalAxiosRequestConfig) => AxiosError;

const reward = {
  rewardProgramId: "p1",
  name: "10% off",
  type: REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT,
  discountPercent: 10,
} as AvailableReward;

/** Attaches a customer with a reward, as CustomerLookup and RewardSelector do. */
const attachCustomer = (): void => {
  store.dispatch(setCustomer({ name: "Lan", phone: "0900000000", guests: 0 }));
  store.dispatch(selectCustomer("c1"));
  store.dispatch(applyReward(reward));
};

const renderBill = (): void => {
  render(
    <Provider store={store}>
      <V2UiProvider>
        <ConfirmProvider>
          <MemoryRouter initialEntries={["/menu"]}>
            <Routes>
              <Route path="/menu" element={<Bill onOrderComplete={onOrderComplete} />} />
              <Route path="/orders" element={<p>All orders</p>} />
            </Routes>
          </MemoryRouter>
        </ConfirmProvider>
      </V2UiProvider>
    </Provider>
  );
};

const click = (name: string): void => {
  fireEvent.click(screen.getByRole("button", { name }));
};

beforeEach(() => {
  ordersSent = [];
  failOrder = (config) => new AxiosError("timeout", "ETIMEDOUT", config);
  axiosWrapper.defaults.adapter = (config) => {
    if (config.method === "get") {
      return Promise.resolve({ data: { data: [] }, status: 200, statusText: "OK", headers: {}, config });
    }
    ordersSent.push(JSON.parse(config.data as string) as Record<string, unknown>);
    return Promise.reject(failOrder(config));
  };
  localStorage.setItem(V2_UI_STORAGE_KEY, "false");
  store.dispatch(
    addItems({ id: "i1", dishId: "d1", name: "Latte", quantity: 1, price: 50000, pricePerQuantity: 50000 } as CartItem)
  );
});

afterEach(() => {
  cleanup();
  store.dispatch(removeAllItems());
  store.dispatch(removeCustomer());
  store.dispatch(clearCustomerRewards());
  store.dispatch(baseApi.util.resetApiState());
  axiosWrapper.defaults.adapter = originalAdapter;
  localStorage.clear();
  vi.mocked(enqueueSnackbar).mockReset();
  onOrderComplete.mockReset();
});

test("an order that timed out asks to look at the orders, and keeps the cart", async () => {
  renderBill();
  click("Place Order");

  await screen.findByText("Was the order placed?");
  expect(screen.queryByText(/The server took too long to answer/)).not.toBeNull();
  expect(ordersSent).toHaveLength(1);
  // Not also reported as failed.
  expect(enqueueSnackbar).not.toHaveBeenCalled();
  expect(store.getState().cart.items).toHaveLength(1);

  click("Open Orders");
  await waitFor(() => expect(screen.queryByText("All orders")).not.toBeNull());
  expect(store.getState().cart.items).toHaveLength(1);
});

test("a paid order that timed out keeps its customer and reward, until the user says that it was placed", async () => {
  localStorage.setItem(V2_UI_STORAGE_KEY, "true");
  attachCustomer();
  renderBill();
  click("Cash");
  await screen.findByText("Was the order placed?");
  expect(ordersSent).toEqual([
    expect.objectContaining({
      customer: "c1",
      paymentMethod: "Cash",
      orderStatus: "completed",
      appliedReward: { rewardProgram: "p1", type: REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT, discountAmount: 5000 },
    }),
  ]);

  click("Stay here");
  await waitFor(() => expect(screen.queryByText("Was the order placed?")).toBeNull());
  expect(store.getState().cart.items).toHaveLength(1);
  expect(store.getState().rewards).toMatchObject({ customerId: "c1", appliedReward: reward });
  expect(onOrderComplete).not.toHaveBeenCalled();

  await waitFor(() => expect(screen.getByRole<HTMLButtonElement>("button", { name: "Cash" }).disabled).toBe(false));
  click("Cash");
  await screen.findByText("Was the order placed?");
  click("It was placed, clear the cart");

  await waitFor(() => expect(store.getState().cart.items).toEqual([]));
  expect(store.getState().customer).toMatchObject({ customerName: "", customerPhone: "", table: null });
  expect(store.getState().rewards).toMatchObject({ customerId: null, appliedReward: null });
  expect(ordersSent).toHaveLength(2);
  // Closes the cart drawer, as after an order that succeeded.
  expect(onOrderComplete).toHaveBeenCalledTimes(1);
});

test("an order without any answer asks the same, without saying that the server was slow", async () => {
  failOrder = (config) => new AxiosError("Network Error", "ERR_NETWORK", config);
  renderBill();
  click("Place Order");

  await screen.findByText("Was the order placed?");
  expect(screen.queryByText(/No answer came from the server/)).not.toBeNull();
  expect(screen.queryByText(/took too long/)).toBeNull();
  expect(enqueueSnackbar).not.toHaveBeenCalled();
  expect(store.getState().cart.items).toHaveLength(1);
});

test("an order that the server refused shows its message and no question", async () => {
  failOrder = (config) =>
    new AxiosError("failed", "ERR_BAD_RESPONSE", config, undefined, {
      data: { message: "Store is closed" },
      status: 500,
      statusText: "",
      headers: {},
      config,
    });
  renderBill();
  click("Place Order");

  await waitFor(() => expect(enqueueSnackbar).toHaveBeenCalledWith("Store is closed", { variant: "error" }));
  expect(screen.queryByText("Was the order placed?")).toBeNull();
});

test("an order has its customer without waiting for the rewards", async () => {
  store.dispatch(setCustomer({ name: "Lan", phone: "0900000000", guests: 0 }));
  store.dispatch(selectCustomer("c1"));
  renderBill();
  click("Place Order");
  await screen.findByText("Was the order placed?");
  expect(ordersSent).toEqual([
    expect.objectContaining({
      customer: "c1",
      customerDetails: { name: "Lan", phone: "0900000000", guests: 0 },
    }),
  ]);
});

test("an order without a customer has none", async () => {
  renderBill();
  click("Place Order");
  await screen.findByText("Was the order placed?");
  expect(ordersSent).toEqual([expect.objectContaining({ customer: null })]);
});

test("a free dish is limited to the highest value that the backend accepts", async () => {
  attachCustomer();
  store.dispatch(applyReward({ ...reward, type: REWARD_PROGRAM_TYPE.FREE_DISH, maxFreeDishValue: 30000 }));
  renderBill();
  click("Place Order");
  await screen.findByText("Was the order placed?");
  expect(ordersSent[0]).toMatchObject({ bills: { subtotal: 50000, total: 20000 }, appliedReward: { discountAmount: 30000 } });
});

describe("an applied reward", () => {
  const loadRewards = (answer: () => Promise<unknown>): void => {
    const others = axiosWrapper.defaults.adapter as (config: InternalAxiosRequestConfig) => Promise<AxiosResponse>;
    axiosWrapper.defaults.adapter = async (config) => {
      if (config.url !== "/api/customer/c1/rewards") return others(config);
      return { data: { data: await answer() }, status: 200, statusText: "OK", headers: {}, config };
    };
  };
  const settle = (): Promise<void> => act(async () => new Promise((resolve) => setTimeout(resolve, 20)));

  test("that is no longer available blocks the order and the QR code until it is removed", async () => {
    localStorage.setItem(V2_UI_STORAGE_KEY, "true");
    loadRewards(() => Promise.resolve({ rewards: [], progress: [] }));
    attachCustomer();
    renderBill();
    await settle();
    const message = 'The reward "10% off" is no longer available. Remove it to place the order.';
    for (const name of ["Cash", "Show QR"]) {
      click(name);
      await settle();
      expect(enqueueSnackbar).toHaveBeenLastCalledWith(message, { variant: "error" });
    }
    expect(enqueueSnackbar).toHaveBeenCalledTimes(2);
    expect(ordersSent).toEqual([]);

    act(() => void store.dispatch(removeAppliedReward()));
    click("Cash");
    await screen.findByText("Was the order placed?");
    expect(ordersSent).toEqual([expect.objectContaining({ customer: "c1" })]);
    expect(ordersSent[0]).not.toHaveProperty("appliedReward");
  });

  test.each([
    ["is still offered", () => Promise.resolve({ rewards: [reward], progress: [] })],
    ["is still being checked", () => new Promise(() => undefined)],
    ["could not be checked", () => Promise.reject(new Error("offline"))],
  ])("that %s does not block the order", async (_name, answer) => {
    loadRewards(answer);
    attachCustomer();
    renderBill();
    await settle();
    click("Place Order");
    await screen.findByText("Was the order placed?");
    expect(ordersSent).toHaveLength(1);
  });
});
