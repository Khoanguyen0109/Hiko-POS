import { configureStore } from "@reduxjs/toolkit";
import type { Reducer } from "@reduxjs/toolkit";
import { setupListeners } from "@reduxjs/toolkit/query";
import { baseApi } from "./api/baseApi";
import { cacheResetListener } from "./api/cacheResetListener";
import customerSlice from "./slices/customerSlice";
import cartSlice from "./slices/cartSlice";
import userSlice from "./slices/userSlice";
import toppingReducer from "./slices/toppingSlice";
import storeReducer from "./slices/storeSlice";
import rewardReducer from "./slices/rewardSlice";
import "./api/endpoints";
import type { SessionStore } from "../types/store";
import type { SessionUser, UserRole } from "../types/user";

// The slices are still JavaScript, so their null and [] initial values infer as `any`
// or `never[]`; the latter needs the casts through `unknown` below. These types stand
// in until each slice is converted. An `unknown` field has no model in src/types yet.
interface UserState extends Pick<SessionUser, "_id" | "name" | "phone" | "email"> {
  /** Empty until the user is signed in. */
  role: UserRole | "";
  isAuth: boolean;
  loading: boolean;
  error: string | null;
}

interface StoreState {
  stores: SessionStore[];
  activeStore: SessionStore | null;
}

interface CustomerState {
  orderId: string;
  customerName: string;
  customerPhone: string;
  guests: number;
  table: unknown;
}

interface CartState {
  items: unknown[];
  thirdPartyVendor: string;
  appliedCoupon: unknown;
  pricing: { subtotal: number; discount: number; total: number };
}

interface ToppingState {
  selectedToppings: Record<string, { toppingId: string; quantity: number }[]>;
}

interface RewardState {
  customerRewards: unknown;
  rewardsLoading: boolean;
  appliedReward: unknown;
}

const store = configureStore({
  reducer: {
    [baseApi.reducerPath]: baseApi.reducer,
    customer: customerSlice as Reducer<CustomerState>,
    cart: cartSlice as unknown as Reducer<CartState>,
    user: userSlice as Reducer<UserState>,
    toppings: toppingReducer as Reducer<ToppingState>,
    store: storeReducer as unknown as Reducer<StoreState>,
    rewards: rewardReducer as Reducer<RewardState>,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware()
      .concat(baseApi.middleware)
      .prepend(cacheResetListener.middleware),
  devTools: import.meta.env.MODE !== "production",
});

setupListeners(store.dispatch);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export default store;
