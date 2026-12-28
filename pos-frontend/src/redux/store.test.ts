import { describe, expect, test } from "vitest";
import { USER_ROLE } from "@/constants/roles";
import store from "@/redux/store";
import { setUser } from "@/redux/slices/userSlice";
import type { SessionUser } from "@/types/user";

describe("store", () => {
  test("starts signed out with no active store", () => {
    const { user, store: storeState } = store.getState();

    expect(user).toMatchObject({ _id: "", role: "", isAuth: false, error: null });
    expect(storeState).toEqual({ stores: [], activeStore: null });
  });

  test("keeps the signed-in user under the typed user state", () => {
    const sessionUser: SessionUser = {
      _id: "u1",
      name: "Lan",
      phone: "0900000000",
      role: USER_ROLE.STORE_MANAGER,
      isActive: true,
    };

    store.dispatch(setUser(sessionUser));

    expect(store.getState().user).toMatchObject({ _id: "u1", role: USER_ROLE.STORE_MANAGER, isAuth: true });
  });
});
