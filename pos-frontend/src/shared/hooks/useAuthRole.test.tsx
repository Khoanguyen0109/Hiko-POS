// @vitest-environment jsdom
import type { ReactElement, ReactNode } from "react";
import { act, cleanup, renderHook } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, test, vi } from "vitest";
import { STORE_ROLE, USER_ROLE } from "@/constants/roles";
import { clearStore, setActiveStore } from "@/redux/slices/storeSlice";
import { removeUser, setUser } from "@/redux/slices/userSlice";
import store from "@/redux/store";
import { useAuthRole } from "@/shared/hooks/useAuthRole";

// Choosing a store prefetches the catalog; keep that off the network.
vi.mock("@/redux/api/prefetchPosCatalog", () => ({ prefetchPosCatalog: vi.fn() }));

interface WrapperProps {
  children: ReactNode;
}

const Wrapper = ({ children }: WrapperProps): ReactElement => (
  <Provider store={store}>{children}</Provider>
);

const renderAuthRole = (): { current: ReturnType<typeof useAuthRole> } =>
  renderHook(() => useAuthRole(), { wrapper: Wrapper }).result;

afterEach(() => {
  cleanup();
  store.dispatch(removeUser());
  store.dispatch(clearStore());
});

describe("useAuthRole", () => {
  test("grants nothing while signed out", () => {
    expect(renderAuthRole().current).toEqual({
      role: "",
      storeRole: "",
      isAdmin: false,
      canManageStore: false,
    });
  });

  test.each([
    { role: USER_ROLE.ADMIN, isAdmin: true, canManageStore: true },
    { role: USER_ROLE.STORE_MANAGER, isAdmin: false, canManageStore: true },
    { role: USER_ROLE.USER, isAdmin: false, canManageStore: false },
  ])("derives access for $role", (expected) => {
    store.dispatch(setUser({ _id: "u1", name: "Lan", phone: "0900000000", role: expected.role }));

    expect(renderAuthRole().current).toEqual({ ...expected, storeRole: "" });
  });

  test("reads the store role without letting it widen organisation access", () => {
    store.dispatch(setUser({ _id: "u1", name: "Lan", phone: "0900000000", role: USER_ROLE.USER }));
    store.dispatch(setActiveStore({ _id: "s1", role: STORE_ROLE.OWNER }));

    expect(renderAuthRole().current).toEqual({
      role: USER_ROLE.USER,
      storeRole: STORE_ROLE.OWNER,
      isAdmin: false,
      canManageStore: false,
    });
  });

  test("falls back to storeRole when the active store has no role", () => {
    store.dispatch(setActiveStore({ _id: "s1", role: "", storeRole: STORE_ROLE.MANAGER }));

    expect(renderAuthRole().current.storeRole).toBe(STORE_ROLE.MANAGER);
  });

  test("has an empty store role when the active store carries neither field", () => {
    store.dispatch(setActiveStore({ _id: "s1" }));

    expect(renderAuthRole().current.storeRole).toBe("");
  });

  test("updates when the user signs in and out", () => {
    const result = renderAuthRole();

    act(() => {
      store.dispatch(setUser({ _id: "u1", name: "Lan", phone: "0900000000", role: USER_ROLE.ADMIN }));
    });
    expect(result.current.isAdmin).toBe(true);

    act(() => {
      store.dispatch(removeUser());
    });
    expect(result.current.isAdmin).toBe(false);
  });
});
