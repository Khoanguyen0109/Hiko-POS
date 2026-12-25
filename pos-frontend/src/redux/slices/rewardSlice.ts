import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import type { AvailableReward, CustomerRewards } from "@/types/reward";
import { getCustomerRewards } from "../../https";
import { getApiErrorMessage } from "../../https/apiError";

interface RewardState {
  customerRewards: CustomerRewards | null;
  rewardsLoading: boolean;
  appliedReward: AvailableReward | null;
}

export const fetchCustomerRewards = createAsyncThunk<CustomerRewards, string, { rejectValue: string }>(
  "rewards/fetchCustomerRewards",
  async (customerId, thunkAPI) => {
    try {
      const { data } = await getCustomerRewards(customerId);
      return data.data;
    } catch (error: unknown) {
      return thunkAPI.rejectWithValue(getApiErrorMessage(error, "Failed to fetch customer rewards"));
    }
  }
);

const initialState: RewardState = {
  customerRewards: null,
  rewardsLoading: false,
  appliedReward: null,
};

const rewardSlice = createSlice({
  name: "rewards",
  initialState,
  reducers: {
    applyReward: (state, action: PayloadAction<AvailableReward>) => {
      state.appliedReward = action.payload;
    },
    removeAppliedReward: (state) => {
      state.appliedReward = null;
    },
    clearCustomerRewards: (state) => {
      state.customerRewards = null;
      state.appliedReward = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCustomerRewards.pending, (state) => {
        state.rewardsLoading = true;
      })
      .addCase(fetchCustomerRewards.fulfilled, (state, action) => {
        state.rewardsLoading = false;
        state.customerRewards = action.payload;
      })
      .addCase(fetchCustomerRewards.rejected, (state) => {
        state.rewardsLoading = false;
      });
  },
});

export const { applyReward, removeAppliedReward, clearCustomerRewards } =
  rewardSlice.actions;
export default rewardSlice.reducer;
