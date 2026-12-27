// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import type { AxiosResponse } from "axios";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import type { ReactElement } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { USER_ROLE } from "@/constants/roles";
import { login } from "@/https";
import storeReducer from "@/redux/slices/storeSlice";
import userReducer from "@/redux/slices/userSlice";
import type { SessionStore } from "@/types/store";
import Login from "./Login";

const { enqueueSnackbar } = vi.hoisted(() => ({ enqueueSnackbar: vi.fn() }));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/https", () => ({ login: vi.fn(), register: vi.fn(), logout: vi.fn(), getUserData: vi.fn() }));

const respondWith = <T,>(data: T, status = 200): AxiosResponse<T> => ({
  data,
  status,
  statusText: "",
  headers: {},
  config: { headers: new AxiosHeaders() },
});

// The form only passes stores on, so an id is enough.
const store = (_id: string): SessionStore => ({ _id }) as SessionStore;

const answerWithStores = (stores: SessionStore[]): void => {
  const user = { _id: "u1", name: "Lan", phone: "0900000000", role: USER_ROLE.USER, isActive: true };
  vi.mocked(login).mockResolvedValue(respondWith({ success: true, data: { accessToken: "token-1", user, stores } }));
};

const Path = (): ReactElement => <output>{useLocation().pathname}</output>;

const openLogin = (): void => {
  render(
    <Provider store={configureStore({ reducer: { user: userReducer, store: storeReducer } })}>
      <MemoryRouter initialEntries={["/auth"]}>
        <Routes>
          <Route path="/auth" element={<Login />} />
          <Route path="*" element={null} />
        </Routes>
        <Path />
      </MemoryRouter>
    </Provider>
  );
};

const phoneInput = (): HTMLElement => screen.getByPlaceholderText("Enter employee phone number (10 digits)");
const passwordInput = (): HTMLElement => screen.getByPlaceholderText("Enter password");

const signIn = async (phone: string, password: string): Promise<void> => {
  fireEvent.change(phoneInput(), { target: { value: phone } });
  fireEvent.change(passwordInput(), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  // Not `act`, which delays effects: the redirect of a signed-in user must run in its real order.
  await waitFor(() => expect(enqueueSnackbar).toHaveBeenCalled());
};

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

test.each([
  ["/", "Login successful!", []],
  ["/", "Login successful!", [store("s1")]],
  ["/select-store", "Login successful! Please select a store.", [store("s1"), store("s2")]],
])("signs in and goes to %s: %s", async (path, message, stores) => {
  answerWithStores(stores);
  openLogin();
  await signIn("0900000000", "secret");

  expect(login).toHaveBeenCalledExactlyOnceWith({ phone: "0900000000", password: "secret" });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith(message, { variant: "success" });
  await waitFor(() => expect(screen.getByRole("status").textContent).toBe(path));
  expect(JSON.parse(localStorage.getItem("user") ?? "null")).toMatchObject({ _id: "u1" });
  expect(JSON.parse(localStorage.getItem("activeStore") ?? "null")).toEqual(stores.length === 1 ? { _id: "s1" } : null);
});

test("shows why signing in failed, and keeps what was typed", async () => {
  vi.mocked(login).mockRejectedValue(
    new AxiosError("Request failed", undefined, undefined, undefined, respondWith({ message: "Invalid Credentials" }, 401))
  );
  openLogin();
  await signIn("0900000000", "wrong");

  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Invalid Credentials", { variant: "error" });
  expect(screen.getByRole("status").textContent).toBe("/auth");
  expect(screen.getByDisplayValue("0900000000")).toBeTruthy();
});

test("password managers find the inputs by type and name", () => {
  openLogin();
  expect(phoneInput().getAttribute("name")).toBe("phone");
  expect(passwordInput().getAttribute("name")).toBe("password");
  expect(passwordInput().getAttribute("type")).toBe("password");
});

test("shows what is missing without asking the server", async () => {
  openLogin();
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

  expect(await screen.findByText("Phone number is required")).toBeTruthy();
  expect(screen.getByText("Password is required")).toBeTruthy();
  expect(document.activeElement).toBe(phoneInput());
  expect(login).not.toHaveBeenCalled();
});
