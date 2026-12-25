// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import type { AxiosResponse } from "axios";
import { Provider } from "react-redux";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { USER_ROLE } from "@/constants/roles";
import { register } from "@/https";
import userReducer from "@/redux/slices/userSlice";
import type { User } from "@/types/user";
import Register from "./Register";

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

const created: User = {
  _id: "u1",
  name: "Lan",
  phone: "0900000000",
  role: USER_ROLE.USER,
  isActive: true,
  salary: 0,
  createdAt: "2026-12-01",
  updatedAt: "2026-12-01",
};

const setIsRegister = vi.fn();

const type = (placeholder: string, value: string): void => {
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
};

const signUp = async (): Promise<void> => {
  render(
    <Provider store={configureStore({ reducer: { user: userReducer } })}>
      <Register setIsRegister={setIsRegister} />
    </Provider>
  );
  type("Enter employee name", "Lan");
  type("Enter employee email (optional)", "lan@example.com");
  type("Enter employee phone number (10 digits)", "0900000000");
  type("Enter password", "secret");
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Sign up" }));
  });
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("registers a user, empties the form and then shows the login", async () => {
  vi.mocked(register).mockResolvedValue(respondWith({ success: true, data: created }));
  await signUp();

  expect(register).toHaveBeenCalledExactlyOnceWith({
    name: "Lan",
    email: "lan@example.com",
    phone: "0900000000",
    password: "secret",
    role: "User",
  });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Registration successful!", { variant: "success" });
  expect(screen.queryByDisplayValue("Lan")).toBeNull();

  expect(setIsRegister).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1500);
  expect(setIsRegister).toHaveBeenCalledExactlyOnceWith(false);
});

test("shows why signing up failed, and keeps what was typed", async () => {
  vi.mocked(register).mockRejectedValue(
    new AxiosError("Request failed", undefined, undefined, undefined, respondWith({ message: "Phone taken" }, 400))
  );
  await signUp();

  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Phone taken", { variant: "error" });
  expect(screen.getByDisplayValue("Lan")).toBeTruthy();
  vi.advanceTimersByTime(1500);
  expect(setIsRegister).not.toHaveBeenCalled();
});
