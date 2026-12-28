import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import type { SessionStore } from "@/types/store";

interface StoreState {
  stores: SessionStore[];
  activeStore: SessionStore | null;
}

const getStoredActiveStore = (): SessionStore | null => {
  try {
    const stored = localStorage.getItem("activeStore");
    return stored ? (JSON.parse(stored) as SessionStore) : null;
  } catch {
    return null;
  }
};

const initialState: StoreState = {
  stores: [],
  activeStore: getStoredActiveStore(),
};

const storeSlice = createSlice({
  name: "store",
  initialState,
  reducers: {
    setStores: (state, action: PayloadAction<SessionStore[]>) => {
      state.stores = action.payload;
    },
    setActiveStore: (state, action: PayloadAction<SessionStore | null>) => {
      state.activeStore = action.payload;
      if (action.payload) {
        localStorage.setItem("activeStore", JSON.stringify(action.payload));
      } else {
        localStorage.removeItem("activeStore");
      }
    },
    clearStore: (state) => {
      state.stores = [];
      state.activeStore = null;
      localStorage.removeItem("activeStore");
    },
  },
});

export const { setStores, setActiveStore, clearStore } = storeSlice.actions;
export default storeSlice.reducer;
