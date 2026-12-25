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
    expect(store.getState().rewards).toEqual({ customerRewards, rewardsLoading: false, appliedReward: null });

    store.dispatch(applyReward(reward));
    store.dispatch(clearCustomerRewards());
    expect(store.getState().rewards).toEqual({ customerRewards: null, rewardsLoading: false, appliedReward: null });
  });

  test("a failed load rejects with the server message and keeps the previous customer's rewards", async () => {
    const store = makeStore();
    vi.mocked(getCustomerRewards).mockResolvedValueOnce(respondWith({ success: true, data: customerRewards }));
    await store.dispatch(fetchCustomerRewards("customer-1"));

    vi.mocked(getCustomerRewards).mockRejectedValueOnce(
      new AxiosError("Not found", undefined, undefined, undefined, respondWith({ message: "Customer not found!" }, 404))
    );
    const result = await store.dispatch(fetchCustomerRewards("customer-2"));

    expect(result.payload).toBe("Customer not found!");
    expect(store.getState().rewards).toMatchObject({ customerRewards, rewardsLoading: false });
  });

  test("a load that finishes after clearing puts the rewards back", async () => {
    let finish: (response: Awaited<ReturnType<typeof getCustomerRewards>>) => void = () => undefined;
    vi.mocked(getCustomerRewards).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    const store = makeStore();

    const request = store.dispatch(fetchCustomerRewards("customer-1"));
    store.dispatch(clearCustomerRewards());
    finish(respondWith({ success: true, data: customerRewards }));
    await request;

    expect(store.getState().rewards.customerRewards).toEqual(customerRewards);
  });

  test("uses the fallback message without a server response", async () => {
    vi.mocked(getCustomerRewards).mockRejectedValue(new Error("offline"));

    const result = await makeStore().dispatch(fetchCustomerRewards("customer-1"));

    expect(result.payload).toBe("Failed to fetch customer rewards");
  });
});
