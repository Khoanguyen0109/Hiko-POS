import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import type { AvailableReward, CustomerRewards } from "@/types/reward";
import { getCustomerRewards } from "../../https";
import { getApiErrorMessage } from "../../https/apiError";

interface RewardState {
  /** The selected customer, also while their rewards load or after that failed. */
  customerId: string | null;
  /** The latest rewards request; responses to any other request are ignored. */
  requestId: string | null;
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
  customerId: null,
  requestId: null,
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
    clearCustomerRewards: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCustomerRewards.pending, (state, { meta }) => {
        state.customerId = meta.arg;
        state.requestId = meta.requestId;
        state.customerRewards = null;
        state.appliedReward = null;
        state.rewardsLoading = true;
      })
      .addCase(fetchCustomerRewards.fulfilled, (state, { meta, payload }) => {
        if (state.requestId !== meta.requestId) return;
        state.rewardsLoading = false;
        state.customerRewards = payload;
      })
      .addCase(fetchCustomerRewards.rejected, (state, { meta }) => {
        if (state.requestId !== meta.requestId) return;
        state.rewardsLoading = false;
      });
  },
});

export const { applyReward, removeAppliedReward, clearCustomerRewards } =
  rewardSlice.actions;
export default rewardSlice.reducer;
