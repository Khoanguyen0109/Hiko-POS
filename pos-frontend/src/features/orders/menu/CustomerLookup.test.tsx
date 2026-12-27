// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import type { EnhancedStore } from "@reduxjs/toolkit";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import customerReducer from "@/redux/slices/customerSlice";
import rewardReducer, { applyReward, clearCustomerRewards } from "@/redux/slices/rewardSlice";
import CustomerLookup from "./CustomerLookup";

const { addCustomer, searchResults, rewardsQuery } = vi.hoisted(() => ({
  rewardsQuery: { current: {} as { data?: unknown; currentData?: unknown } },
  addCustomer: vi.fn(),
  searchResults: { current: [] as { _id: string; name: string; phone: string }[] },
}));

vi.mock("@/redux/api/endpoints", () => ({
  useSearchCustomersQuery: () => ({ data: searchResults.current, isLoading: false }),
  useGetCustomerRewardsQuery: () => rewardsQuery.current,
  useAddCustomerMutation: () => [addCustomer],
}));

const lan = { _id: "customer-1", name: "Lan", phone: "0900000000" };
const mai = { _id: "customer-2", name: "Mai", phone: "0911111111" };

const createStore = (): EnhancedStore =>
  configureStore({ reducer: { rewards: rewardReducer, customer: customerReducer } });

const renderLookup = (store = createStore()): EnhancedStore => {
  render(
    <Provider store={store}>
      <CustomerLookup />
    </Provider>
  );
  return store;
};

const search = (text: string): void => {
  fireEvent.change(screen.getByPlaceholderText("Phone or nickname…"), { target: { value: text } });
};

beforeEach(() => {
  addCustomer.mockReset();
  searchResults.current = [lan];
  rewardsQuery.current = {};
});

afterEach(cleanup);

test("keeps the customer selected while the rewards load", async () => {
  renderLookup();
  search("Lan");
  fireEvent.click(screen.getByText("Lan"));
  expect(screen.queryByPlaceholderText("Phone or nickname…")).toBeNull();

  expect(screen.getByText("Lan")).toBeTruthy();
});

test("resets when the customer is cleared", async () => {
  const store = renderLookup();
  search("Lan");
  fireEvent.click(screen.getByText("Lan"));
  await act(async () => {});
  expect(screen.getByText("Lan")).toBeTruthy();

  act(() => {
    store.dispatch(clearCustomerRewards());
  });
  expect(screen.getByPlaceholderText("Phone or nickname…")).toBeTruthy();
});

test("shows a new customer whose creation finishes after another customer was selected", async () => {
  let finishCreate: (customer: typeof mai) => void = () => undefined;
  addCustomer.mockReturnValue({
    unwrap: () =>
      new Promise((resolve) => {
        finishCreate = resolve;
      }),
  });
  renderLookup();
  searchResults.current = [];
  search(mai.phone);
  fireEvent.click(screen.getByText("Create new customer"));

  searchResults.current = [lan];
  search("Lan");
  fireEvent.click(screen.getByText("Lan"));
  await act(async () => {});

  await act(async () => finishCreate(mai));

  expect(screen.getByText("Mai")).toBeTruthy();
});

test("does not show the dish counts of the previous customer while the new ones load", async () => {
  const progress = [
    { rewardProgramId: "program-1", dishCount: 7, dishThreshold: 10, categoryLabels: ["Coffee"] },
  ];
  // The query hook keeps the last result in `data` until the next one arrives.
  rewardsQuery.current = { data: { progress }, currentData: undefined };
  renderLookup();
  search("Lan");
  fireEvent.click(screen.getByText("Lan"));
  await act(async () => {});
  expect(screen.queryByText(/Coffee/)).toBeNull();

  cleanup();
  rewardsQuery.current = { data: { progress }, currentData: { progress } };
  renderLookup();
  search("Lan");
  fireEvent.click(screen.getByText("Lan"));
  expect(screen.getByText(/Coffee/)).toBeTruthy();
});

test.each([
  ["with rewards", { currentData: { rewards: [], progress: [] } }],
  ["whose rewards did not load", {}],
])("shows an attached customer %s again after leaving the page, and can remove them", async (_name, query) => {
  rewardsQuery.current = query;
  const store = renderLookup();
  search("Lan");
  fireEvent.click(screen.getByText("Lan"));
  await act(async () => {});
  store.dispatch(applyReward({ name: "10% off" } as Parameters<typeof applyReward>[0]));
  cleanup();

  renderLookup(store);
  expect(screen.queryByText("Lan")).not.toBeNull();
  expect(screen.queryByText(lan.phone)).not.toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Remove customer" }));
  expect(screen.queryByPlaceholderText("Phone or nickname…")).not.toBeNull();
  expect(store.getState()).toMatchObject({
    customer: { customerName: "", customerPhone: "" },
    rewards: { customerId: null, appliedReward: null },
  });
});
