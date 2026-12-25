import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import type { AvailableReward } from "@/types/reward";

/** What the user chose for the order. The points and rewards themselves come from `useGetCustomerRewardsQuery`. */
interface RewardState {
  customerId: string | null;
  appliedReward: AvailableReward | null;
}

const initialState: RewardState = {
  customerId: null,
  appliedReward: null,
};

const rewardSlice = createSlice({
  name: "rewards",
  initialState,
  reducers: {
    /** A reward belongs to a customer, so another one starts without. */
    selectCustomer: (_state, action: PayloadAction<string>) => ({ customerId: action.payload, appliedReward: null }),
    applyReward: (state, action: PayloadAction<AvailableReward>) => {
      state.appliedReward = action.payload;
    },
    removeAppliedReward: (state) => {
      state.appliedReward = null;
    },
    clearCustomerRewards: () => initialState,
  },
});

export const { selectCustomer, applyReward, removeAppliedReward, clearCustomerRewards } = rewardSlice.actions;
export default rewardSlice.reducer;
