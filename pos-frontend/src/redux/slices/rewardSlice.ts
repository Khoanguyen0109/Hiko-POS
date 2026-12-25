import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import type { AvailableReward } from "@/types/reward";

/** What the user chose for the order. The points and rewards themselves come from `useGetCustomerRewardsQuery`. */
interface RewardState {
  customerId: string | null;
  appliedReward: AvailableReward | null;
  /** From the answer to the order until the cart is cleared shortly after. */
  isOrderPlaced: boolean;
}

const initialState: RewardState = {
  customerId: null,
  appliedReward: null,
  isOrderPlaced: false,
};

const rewardSlice = createSlice({
  name: "rewards",
  initialState,
  reducers: {
    /** A reward belongs to a customer, so another one starts without. */
    selectCustomer: (_state, action: PayloadAction<string>) => ({ ...initialState, customerId: action.payload }),
    applyReward: (state, action: PayloadAction<AvailableReward>) => {
      state.appliedReward = action.payload;
    },
    removeAppliedReward: (state) => {
      state.appliedReward = null;
    },
    orderPlaced: (state) => {
      state.isOrderPlaced = true;
    },
    clearCustomerRewards: () => initialState,
  },
});

export const { selectCustomer, applyReward, removeAppliedReward, orderPlaced, clearCustomerRewards } =
  rewardSlice.actions;
export default rewardSlice.reducer;
