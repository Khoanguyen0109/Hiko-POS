// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { Link, MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { V2UiProvider } from "@/context/V2UiProvider";
import { axiosWrapper } from "@/https/axiosWrapper";
import Copilot from "./Copilot";

vi.mock("@/https/axiosWrapper", () => ({ axiosWrapper: { get: vi.fn(), post: vi.fn() } }));

const renderCopilot = (path = "/orders"): void => {
  render(
    <Provider
      store={configureStore({
        reducer: { user: () => ({ role: "User" }), store: () => ({ activeStore: { _id: "s1", name: "Hiko One" } }) },
      })}
    >
      <V2UiProvider>
        <MemoryRouter initialEntries={[path]}>
          <Link to="/tables">Tables</Link>
          <Copilot />
        </MemoryRouter>
      </V2UiProvider>
    </Provider>
  );
};

const openPanel = async (): Promise<void> => {
  fireEvent.click(screen.getByRole("button", { name: "Copilot" }));
  await screen.findByRole("dialog", { name: "Hiko One" });
};

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.mocked(axiosWrapper.get).mockResolvedValue({ data: { success: true, data: [] } });
  vi.mocked(axiosWrapper.post).mockResolvedValue({
    data: { success: true, data: { reply: "3 kg", slip: null, choices: null } },
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("the button opens the panel, and Escape brings the button back", async () => {
  renderCopilot();
  await openPanel();
  expect(screen.queryByRole("button", { name: "Copilot" })).toBeNull();

  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByRole("button", { name: "Copilot" })).not.toBeNull();
});

test("opening another page closes the panel and keeps the conversation", async () => {
  renderCopilot();
  await openPanel();
  fireEvent.change(screen.getByPlaceholderText("Ask about stock or the week"), { target: { value: "Rice?" } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await screen.findByText("3 kg");

  fireEvent.click(screen.getByText("Tables"));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  await openPanel();
  expect(screen.queryByText("Rice?")).not.toBeNull();
  expect(screen.queryByText("3 kg")).not.toBeNull();
});

test("is hidden while an order is entered", () => {
  renderCopilot("/menu-order");
  expect(screen.queryByRole("button", { name: "Copilot" })).toBeNull();
});
