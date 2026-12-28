import { configureStore } from "@reduxjs/toolkit";
import { setupListeners } from "@reduxjs/toolkit/query";
import { baseApi } from "./api/baseApi";
import { cacheResetListener } from "./api/cacheResetListener";
import { createRefetch, delayedRefetchMiddleware } from "./api/refetches";
import type { ApiState } from "./api/refetches";
import customerSlice from "./slices/customerSlice";
import cartSlice from "./slices/cartSlice";
import userSlice from "./slices/userSlice";
import toppingReducer from "./slices/toppingSlice";
import storeReducer from "./slices/storeSlice";
import rewardReducer from "./slices/rewardSlice";
import docDraftReducer from "./slices/docDraftSlice";
import "./api/endpoints";
import { setRefetchAfterSave } from "@/shared/ui/form/openSheets";

const store = configureStore({
  reducer: {
    [baseApi.reducerPath]: baseApi.reducer,
    customer: customerSlice,
    cart: cartSlice,
    user: userSlice,
    toppings: toppingReducer,
    store: storeReducer,
    rewards: rewardReducer,
    docDrafts: docDraftReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware()
      // After the one of RTK Query, so that it sees each answer before a refetch starts.
      .concat(baseApi.middleware, delayedRefetchMiddleware)
      .prepend(cacheResetListener.middleware),
  devTools: import.meta.env.MODE !== "production",
});

setupListeners(store.dispatch);
setRefetchAfterSave(createRefetch(store.dispatch, () => store.getState()[baseApi.reducerPath] as ApiState));

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export default store;
