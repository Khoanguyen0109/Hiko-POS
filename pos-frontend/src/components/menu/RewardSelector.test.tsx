// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { REWARD_PROGRAM_TYPE } from "@/constants/campaign";
import { axiosWrapper } from "@/https/axiosWrapper";
import { answerRequests, renderPage } from "@/pages/renderPage.testUtils";
import { ordersApi } from "@/features/orders/api";
import { clearCustomerRewards, orderPlaced } from "@/redux/slices/rewardSlice";
import { removeCustomer } from "@/redux/slices/customerSlice";
import store from "@/redux/store";
import CustomerLookup from "./CustomerLookup";
import RewardSelector from "./RewardSelector";

const originalAdapter = axiosWrapper.defaults.adapter;
const lan = { _id: "c1", name: "Lan", phone: "0900000000" };
const reward = {
  rewardProgramId: "p1",
  name: "10% off",
  type: REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT,
  discountPercent: 10,
};

let dishCount: number;
let rewards: (typeof reward)[];
let rewardRequests: number;
let failRewards: boolean;

beforeEach(() => {
  dishCount = 12;
  rewards = [reward];
  rewardRequests = 0;
  failRewards = false;
  answerRequests(({ url }) => {
    if (url === "/api/customer/search") return [lan];
    if (url !== "/api/customer/c1/rewards") return undefined;
    rewardRequests += 1;
    if (failRewards) throw new Error("offline");
    const progress = [{ rewardProgramId: "p1", name: "10% off", dishCount, dishThreshold: 10, categoryLabels: ["Tea"] }];
    return { customer: lan, rewards, progress };
  });
});

afterEach(() => {
  cleanup();
  store.dispatch(clearCustomerRewards());
  store.dispatch(removeCustomer());
  axiosWrapper.defaults.adapter = originalAdapter;
  localStorage.clear();
});

/** Lets the requests finish. In rounds, because React starts the next ones only at the end of an `act`. */
const settle = async (): Promise<void> => {
  for (let round = 0; round < 6; round += 1) {
    await act(async () => new Promise((resolve) => setTimeout(resolve, 5)));
  }
};

/** The part of the menu page with the customer. */
const openMenu = async (): Promise<void> => {
  await renderPage(
    <>
      <CustomerLookup />
      <RewardSelector />
    </>
  );
  await settle();
};

const attachLan = async (): Promise<void> => {
  fireEvent.change(screen.getByPlaceholderText("Phone or nickname…"), { target: { value: "Lan" } });
  fireEvent.click(await screen.findByText("Lan"));
  await settle();
};

/** The points beside the customer and above the rewards. */
const points = (): (string | null)[] => screen.queryAllByText(/^\d+\/10$/).map((element) => element.textContent);

test("after coming back to the page the points and the rewards are both the newest", async () => {
  await openMenu();
  await attachLan();
  expect(points()).toEqual(["12/10", "12/10"]);
  expect(screen.queryByRole("button", { name: "Use" })).not.toBeNull();

  cleanup();
  dishCount = 3;
  rewards = [];
  await openMenu();
  expect(points()).toEqual(["3/10", "3/10"]);
  expect(screen.queryByRole("button", { name: "Use" })).toBeNull();
});

test.each([
  ["is no longer offered", () => (rewards = []), true],
  ["cannot be loaded", () => (failRewards = true), false],
])("an applied reward that %s stays visible, and can be removed", async (_name, change, isMarked) => {
  await openMenu();
  await attachLan();
  fireEvent.click(screen.getByRole("button", { name: "Use" }));

  cleanup();
  change();
  await openMenu();
  expect(screen.queryByText("10% off")).not.toBeNull();
  expect(screen.queryByText("No longer available") !== null).toBe(isMarked);
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  expect(screen.queryByText("10% off")).toBeNull();
});

test("an order fetches the points and rewards of its customer again", async () => {
  await openMenu();
  await attachLan();
  const requestsBefore = rewardRequests;
  dishCount = 13;
  await act(async () => {
    await store.dispatch(ordersApi.endpoints.createOrder.initiate({ customer: "c1", items: [] }));
  });
  await settle();
  expect(rewardRequests).toBe(requestsBefore + 1);
  expect(points()).toEqual(["13/10", "13/10"]);
});

test("the reward of an order that was just placed is not marked before the cart is cleared", async () => {
  await openMenu();
  await attachLan();
  fireEvent.click(screen.getByRole("button", { name: "Use" }));
  rewards = [];
  await act(async () => {
    await store.dispatch(ordersApi.endpoints.createOrder.initiate({ customer: "c1", items: [] }));
    store.dispatch(orderPlaced());
  });
  await settle();
  expect(screen.queryByText("10% off")).not.toBeNull();
  expect(screen.queryByText("No longer available")).toBeNull();
});
