import { configureStore } from "@reduxjs/toolkit";
import type { ThunkDispatch, UnknownAction } from "@reduxjs/toolkit";
import { AxiosError, AxiosHeaders } from "axios";
import type { AxiosResponse } from "axios";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { REWARD_PROGRAM_TYPE } from "@/constants/campaign";
import { getCustomerRewards } from "@/https";
import type { AvailableReward, CustomerRewards } from "@/types/reward";
import rewardReducer, {
  applyReward,
  clearCustomerRewards,
  fetchCustomerRewards,
  removeAppliedReward,
} from "./rewardSlice";

vi.mock("@/https", () => ({ getCustomerRewards: vi.fn() }));

const reward: AvailableReward = {
  rewardProgramId: "program-1",
  name: "10% off",
  description: "",
  type: REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT,
  dishThreshold: 10,
  discountPercent: 10,
  maxFreeDishValue: null,
  earnedAtDishCount: 10,
  eligibleCategories: [],
};

const customerRewards: CustomerRewards = {
  customer: {
    _id: "customer-1",
    name: "Lan",
    phone: "0900000000",
    nickname: "",
    totalDishCount: 10,
    categoryDishCounts: {},
    phoneVerifiedAt: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  },
  rewards: [reward],
  progress: [],
};

const otherCustomerRewards: CustomerRewards = {
  customer: { ...customerRewards.customer, _id: "customer-2", name: "Mai", phone: "0911111111" },
  rewards: [],
  progress: [],
};

const respondWith = <T>(data: T, status = 200): AxiosResponse<T> => ({
  data,
  status,
  statusText: "",
  headers: {},
  config: { headers: new AxiosHeaders() },
});

interface TestState {
  rewards: ReturnType<typeof rewardReducer>;
}

interface TestStore {
  getState: () => TestState;
  dispatch: ThunkDispatch<TestState, undefined, UnknownAction>;
}

const makeStore = (): TestStore => configureStore({ reducer: { rewards: rewardReducer } });

type RewardsResponse = Awaited<ReturnType<typeof getCustomerRewards>>;

interface PendingResponse {
  resolve: (rewards: CustomerRewards) => void;
  reject: (error: Error) => void;
}

/** Makes the next rewards request wait until the test settles it. */
const holdNextResponse = (): PendingResponse => {
  let settle: { resolve: (response: RewardsResponse) => void; reject: (error: Error) => void } | undefined;
  vi.mocked(getCustomerRewards).mockReturnValueOnce(
    new Promise<RewardsResponse>((resolve, reject) => {
      settle = { resolve, reject };
    })
  );
  return {
    resolve: (rewards) => settle?.resolve(respondWith({ success: true, data: rewards })),
    reject: (error) => settle?.reject(error),
  };
};

beforeEach(() => {
  vi.mocked(getCustomerRewards).mockReset();
});

describe("applied reward", () => {
  test("applies, replaces and removes a reward", () => {
    const freeDish: AvailableReward = { ...reward, type: REWARD_PROGRAM_TYPE.FREE_DISH, discountPercent: null };
    const applied = rewardReducer(rewardReducer(undefined, applyReward(reward)), applyReward(freeDish));

    expect(applied.appliedReward).toEqual(freeDish);
    expect(rewardReducer(applied, removeAppliedReward()).appliedReward).toBeNull();
  });
});

describe("customer rewards", () => {
  test("loads the rewards of a customer, then clears them with the applied reward", async () => {
    vi.mocked(getCustomerRewards).mockResolvedValue(respondWith({ success: true, data: customerRewards }));
    const store = makeStore();

    const request = store.dispatch(fetchCustomerRewards("customer-1"));
    expect(store.getState().rewards.rewardsLoading).toBe(true);
    await request;

    expect(getCustomerRewards).toHaveBeenCalledWith("customer-1");
    expect(store.getState().rewards).toMatchObject({
      customerId: "customer-1",
      customerRewards,
      rewardsLoading: false,
      appliedReward: null,
    });

    store.dispatch(applyReward(reward));
    store.dispatch(clearCustomerRewards());
    expect(store.getState().rewards).toEqual(rewardReducer(undefined, { type: "init" }));
  });

  test("a failed load rejects with the server message and leaves no rewards of the previous customer", async () => {
    const store = makeStore();
    vi.mocked(getCustomerRewards).mockResolvedValueOnce(respondWith({ success: true, data: customerRewards }));
    await store.dispatch(fetchCustomerRewards("customer-1"));
    store.dispatch(applyReward(reward));

    vi.mocked(getCustomerRewards).mockRejectedValueOnce(
      new AxiosError("Not found", undefined, undefined, undefined, respondWith({ message: "Customer not found!" }, 404))
    );
    const result = await store.dispatch(fetchCustomerRewards("customer-2"));

    expect(result.payload).toBe("Customer not found!");
    expect(store.getState().rewards).toMatchObject({
      customerId: "customer-2",
      customerRewards: null,
      rewardsLoading: false,
      appliedReward: null,
    });
  });

  test("starting a load clears the previous customer's rewards and applied reward", async () => {
    const store = makeStore();
    vi.mocked(getCustomerRewards).mockResolvedValueOnce(respondWith({ success: true, data: customerRewards }));
    await store.dispatch(fetchCustomerRewards("customer-1"));
    store.dispatch(applyReward(reward));

    const second = holdNextResponse();
    const request = store.dispatch(fetchCustomerRewards("customer-2"));

    expect(store.getState().rewards).toMatchObject({
      customerId: "customer-2",
      customerRewards: null,
      rewardsLoading: true,
      appliedReward: null,
    });

    second.resolve(otherCustomerRewards);
    await request;
    expect(store.getState().rewards.customerRewards).toEqual(otherCustomerRewards);
  });

  test("ignores a load that finishes after the customer was deselected", async () => {
    const response = holdNextResponse();
    const store = makeStore();

    const request = store.dispatch(fetchCustomerRewards("customer-1"));
    store.dispatch(clearCustomerRewards());
    expect(store.getState().rewards.rewardsLoading).toBe(false);
    response.resolve(customerRewards);
    await request;

    expect(store.getState().rewards).toMatchObject({ customerId: null, customerRewards: null, rewardsLoading: false });
  });

  test("ignores a response for the previous customer, in either order", async () => {
    const first = holdNextResponse();
    const second = holdNextResponse();
    const store = makeStore();
    const firstRequest = store.dispatch(fetchCustomerRewards("customer-1"));
    const secondRequest = store.dispatch(fetchCustomerRewards("customer-2"));

    first.resolve(customerRewards);
    await firstRequest;
    expect(store.getState().rewards).toMatchObject({ customerRewards: null, rewardsLoading: true });

    second.resolve(otherCustomerRewards);
    await secondRequest;
    expect(store.getState().rewards).toMatchObject({ customerRewards: otherCustomerRewards, rewardsLoading: false });

    const late = holdNextResponse();
    const lateRequest = store.dispatch(fetchCustomerRewards("customer-1"));
    vi.mocked(getCustomerRewards).mockResolvedValueOnce(respondWith({ success: true, data: otherCustomerRewards }));
    await store.dispatch(fetchCustomerRewards("customer-2"));
    late.resolve(customerRewards);
    await lateRequest;
    expect(store.getState().rewards.customerRewards).toEqual(otherCustomerRewards);
  });

  test("a late failure for the previous customer leaves the current load alone", async () => {
    const first = holdNextResponse();
    const second = holdNextResponse();
    const store = makeStore();
    const firstRequest = store.dispatch(fetchCustomerRewards("customer-1"));
    const secondRequest = store.dispatch(fetchCustomerRewards("customer-2"));

    first.reject(new AxiosError("Network Error"));
    await firstRequest;
    expect(store.getState().rewards.rewardsLoading).toBe(true);

    second.resolve(otherCustomerRewards);
    await secondRequest;
    expect(store.getState().rewards.customerRewards).toEqual(otherCustomerRewards);
  });

  test("uses the fallback message without a server response", async () => {
    vi.mocked(getCustomerRewards).mockRejectedValue(new AxiosError("Network Error"));

    const result = await makeStore().dispatch(fetchCustomerRewards("customer-1"));

    expect(result.payload).toBe("Failed to fetch customer rewards");
  });
});
