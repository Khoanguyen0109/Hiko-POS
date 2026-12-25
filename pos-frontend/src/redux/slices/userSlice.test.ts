// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import type { ThunkDispatch, UnknownAction } from "@reduxjs/toolkit";
import { AxiosError, AxiosHeaders } from "axios";
import type { AxiosResponse } from "axios";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { USER_ROLE } from "@/constants/roles";
import { getUserData, login, logout, register } from "@/https";
import type { SessionUser, User } from "@/types/user";
import userReducer, {
  clearError,
  fetchUserData,
  loginUser,
  logoutUser,
  registerUser,
  removeUser,
  setUser,
} from "./userSlice";

vi.mock("@/https", () => ({ login: vi.fn(), register: vi.fn(), logout: vi.fn(), getUserData: vi.fn() }));

const SIGNED_OUT = { _id: "", name: "", email: "", phone: "", role: "", isAuth: false, loading: false, error: null };

const sessionUser: SessionUser = {
  _id: "u1",
  name: "Lan",
  phone: "0900000000",
  email: "lan@example.com",
  role: USER_ROLE.STORE_MANAGER,
  isActive: true,
};

const SIGNED_IN = {
  _id: "u1",
  name: "Lan",
  phone: "0900000000",
  email: "lan@example.com",
  role: USER_ROLE.STORE_MANAGER,
  isAuth: true,
  loading: false,
  error: null,
};

const credentials = { phone: "0900000000", password: "secret" };
const registration = { ...credentials, name: "Lan", role: USER_ROLE.USER };

const respondWith = <T>(data: T, status = 200): AxiosResponse<T> => ({
  data,
  status,
  statusText: "",
  headers: {},
  config: { headers: new AxiosHeaders() },
});

const serverError = (message: string): AxiosError =>
  new AxiosError("Request failed", undefined, undefined, undefined, respondWith({ message }, 400));

interface TestState {
  user: ReturnType<typeof userReducer>;
}

interface TestStore {
  getState: () => TestState;
  dispatch: ThunkDispatch<TestState, undefined, UnknownAction>;
}

const makeStore = (): TestStore => configureStore({ reducer: { user: userReducer } });

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  localStorage.clear();
});

describe("reducers", () => {
  test("setUser signs in with only the session fields, removeUser signs out", () => {
    const signedIn = userReducer(undefined, setUser(sessionUser));

    expect(signedIn).toEqual(SIGNED_IN);
    expect(userReducer(signedIn, removeUser())).toEqual(SIGNED_OUT);
  });
});

describe("login", () => {
  test("signs in and saves the access token", async () => {
    vi.mocked(login).mockResolvedValue(
      respondWith({ success: true, data: { accessToken: "token-1", user: sessionUser, stores: [] } })
    );
    const store = makeStore();

    const request = store.dispatch(loginUser(credentials));
    expect(store.getState().user.loading).toBe(true);
    const session = await request.unwrap();

    expect(login).toHaveBeenCalledWith(credentials);
    expect(session.stores).toEqual([]);
    expect(store.getState().user).toEqual(SIGNED_IN);
    expect(localStorage.getItem("accessToken")).toBe("token-1");
  });

  test("stores the server message on failure, and clearError drops it", async () => {
    vi.mocked(login).mockRejectedValue(serverError("Invalid Credentials"));
    const store = makeStore();

    await expect(store.dispatch(loginUser(credentials)).unwrap()).rejects.toBe("Invalid Credentials");

    expect(store.getState().user).toEqual({ ...SIGNED_OUT, error: "Invalid Credentials" });
    store.dispatch(clearError());
    expect(store.getState().user.error).toBeNull();
  });

  test("uses the fallback message without a server response", async () => {
    vi.mocked(login).mockRejectedValue(new AxiosError("Network Error"));
    const store = makeStore();

    await store.dispatch(loginUser(credentials));

    expect(store.getState().user.error).toBe("Login failed");
  });
});

describe("register", () => {
  test("does not sign the new user in", async () => {
    const created: User = { ...sessionUser, salary: 0, createdAt: "2026-12-01", updatedAt: "2026-12-01" };
    vi.mocked(register).mockResolvedValue(respondWith({ success: true, data: created }));
    const store = makeStore();

    await expect(store.dispatch(registerUser(registration)).unwrap()).resolves.toEqual(created);

    expect(store.getState().user).toEqual(SIGNED_OUT);
  });

  test("stores the error", async () => {
    vi.mocked(register).mockRejectedValue(serverError("Phone taken"));
    const store = makeStore();

    await store.dispatch(registerUser(registration));

    expect(store.getState().user).toEqual({ ...SIGNED_OUT, error: "Phone taken" });
  });
});

describe("logout", () => {
  test("signs out and clears the saved session", async () => {
    localStorage.setItem("accessToken", "token-1");
    localStorage.setItem("user", "{}");
    localStorage.setItem("activeStore", "{}");
    vi.mocked(logout).mockResolvedValue(respondWith({ success: true, data: undefined }));
    const store = makeStore();
    store.dispatch(setUser(sessionUser));

    await expect(store.dispatch(logoutUser()).unwrap()).resolves.toBe(true);

    expect(store.getState().user).toEqual(SIGNED_OUT);
    expect(localStorage).toHaveLength(0);
  });

  test("a failed logout keeps the user signed in", async () => {
    vi.mocked(logout).mockRejectedValue(new AxiosError("Network Error"));
    const store = makeStore();
    store.dispatch(setUser(sessionUser));

    await store.dispatch(logoutUser());

    expect(store.getState().user).toEqual({ ...SIGNED_IN, error: "Logout failed" });
  });
});

describe("fetching the session user", () => {
  test("signs in from the session", async () => {
    vi.mocked(getUserData).mockResolvedValue(respondWith({ success: true, data: { ...sessionUser, stores: [] } }));
    const store = makeStore();

    await store.dispatch(fetchUserData());

    expect(store.getState().user).toEqual(SIGNED_IN);
  });

  test("a failure ends the session but keeps the user details", async () => {
    vi.mocked(getUserData).mockRejectedValue(serverError("Deactivated"));
    const store = makeStore();
    store.dispatch(setUser(sessionUser));

    await store.dispatch(fetchUserData());

    expect(store.getState().user).toEqual({ ...SIGNED_IN, isAuth: false, error: "Deactivated" });
  });
});
