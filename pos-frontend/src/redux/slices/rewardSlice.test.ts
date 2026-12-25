import { expect, test } from "vitest";
import { REWARD_PROGRAM_TYPE } from "@/constants/campaign";
import type { AvailableReward } from "@/types/reward";
import rewardReducer, { applyReward, clearCustomerRewards, removeAppliedReward, selectCustomer } from "./rewardSlice";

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

const withReward = rewardReducer(rewardReducer(undefined, selectCustomer("customer-1")), applyReward(reward));

test("applies, replaces and removes a reward", () => {
  const freeDish: AvailableReward = { ...reward, type: REWARD_PROGRAM_TYPE.FREE_DISH, discountPercent: null };
  const applied = rewardReducer(withReward, applyReward(freeDish));

  expect(applied).toEqual({ customerId: "customer-1", appliedReward: freeDish });
  expect(rewardReducer(applied, removeAppliedReward())).toEqual({ customerId: "customer-1", appliedReward: null });
});

test("another customer does not keep the applied reward", () => {
  expect(rewardReducer(withReward, selectCustomer("customer-2"))).toEqual({
    customerId: "customer-2",
    appliedReward: null,
  });
});

test("clears the customer with the applied reward", () => {
  expect(rewardReducer(withReward, clearCustomerRewards())).toEqual({ customerId: null, appliedReward: null });
});
