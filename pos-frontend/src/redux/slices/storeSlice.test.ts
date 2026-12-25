// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from "vitest";
import { STORE_ROLE } from "@/constants/roles";
import type { SessionStore } from "@/types/store";
import storeReducer, { clearStore, setActiveStore, setStores } from "./storeSlice";

const branch: SessionStore = {
  _id: "s1",
  name: "Hiko",
  code: "HK1",
  phone: "",
  bankName: "",
  bankAccountNumber: "",
  bankAccountName: "",
  bankQrImage: "",
  role: STORE_ROLE.MANAGER,
};

const loadInitialState = async (): Promise<ReturnType<typeof storeReducer>> => {
  vi.resetModules();
  const { default: reducer } = await import("./storeSlice");
  return reducer(undefined, { type: "init" });
};

afterEach(() => {
  localStorage.clear();
});

describe("store slice", () => {
  test("starts from the active store saved in localStorage", async () => {
    localStorage.setItem("activeStore", JSON.stringify(branch));

    expect(await loadInitialState()).toEqual({ stores: [], activeStore: branch });
  });

  test("starts without an active store when nothing valid is saved", async () => {
    expect((await loadInitialState()).activeStore).toBeNull();

    localStorage.setItem("activeStore", "{broken");
    expect((await loadInitialState()).activeStore).toBeNull();
  });

  test("saves the active store, and removes it when unset", () => {
    const active = storeReducer(undefined, setActiveStore(branch));

    expect(active.activeStore).toEqual(branch);
    expect(localStorage.getItem("activeStore")).toBe(JSON.stringify(branch));

    expect(storeReducer(active, setActiveStore(null)).activeStore).toBeNull();
    expect(localStorage.getItem("activeStore")).toBeNull();
  });

  test("clearing forgets the stores and the saved choice", () => {
    const listed = storeReducer(undefined, setStores([branch]));
    const active = storeReducer(listed, setActiveStore(branch));

    expect(active.stores).toEqual([branch]);
    expect(storeReducer(active, clearStore())).toEqual({ stores: [], activeStore: null });
    expect(localStorage.getItem("activeStore")).toBeNull();
  });
});
