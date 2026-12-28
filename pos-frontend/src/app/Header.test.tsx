// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import Header from "./Header";

vi.mock("./StoreSwitcher", () => ({ default: () => null }));

const openMenu = (user: { name: string; phone: string; email?: string }): void => {
  render(
    <Provider store={configureStore({ reducer: { user: () => ({ role: "User", ...user }) } })}>
      <MemoryRouter>
        <Header />
      </MemoryRouter>
    </Provider>
  );
  fireEvent.click(screen.getByText(user.name));
};

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = vi.fn();
      disconnect = vi.fn();
    }
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("shows who is signed in by email, or by phone without an email", () => {
  openMenu({ name: "Minh", phone: "0900000002", email: "minh@example.com" });
  expect(screen.getByText("Signed in as").nextElementSibling?.textContent).toBe("minh@example.com");
  cleanup();

  openMenu({ name: "Lan", phone: "0900000001" });
  expect(screen.getByText("Signed in as").nextElementSibling?.textContent).toBe("0900000001");
});
