// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { USER_ROLE } from "@/constants/roles";
import { answerRequests, renderPage } from "@/pages/renderPage.testUtils";
import type { ApiRequest } from "@/pages/renderPage.testUtils";
import Stores from "./Stores";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

afterEach(() => {
  cleanup();
});

const storeOne = {
  _id: "s1",
  name: "Hiko District 1",
  code: "H1",
  address: "123 Nguyen Hue",
  phone: "0900000001",
  isActive: true,
  owner: { name: "Lan" },
  settings: { currency: "VND", timezone: "Asia/Ho_Chi_Minh", openTime: "08:00", closeTime: "22:00" },
  createdAt: "2026-11-05T00:00:00.000Z",
};

const storeTwo = {
  _id: "s2",
  name: "Hiko District 2",
  code: "H2",
  address: "",
  phone: "",
  isActive: false,
  owner: null,
  settings: { currency: "VND", timezone: "Asia/Ho_Chi_Minh" },
  createdAt: "2026-11-01T00:00:00.000Z",
};

const startBackend = (): { requests: ApiRequest[] } => {
  const requests: ApiRequest[] = [];
  answerRequests((request) => {
    requests.push(request);
    if (request.url === "/api/store") return [storeOne, storeTwo];
    if (request.method === "put" && request.url === "/api/store/s1") return {};
    if (request.method === "delete") return {};
    return {};
  });
  return { requests };
};

beforeEach(() => {
  vi.clearAllMocks();
});

test("requests the store list only for an admin", async () => {
  const { requests } = startBackend();
  await renderPage(<Stores />, { role: USER_ROLE.USER });
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(requests.some((r) => r.url === "/api/store")).toBe(false);
  expect(screen.getByText("Access Denied")).toBeTruthy();
});

test("shows the stores of an admin, with code, hours and the created date", async () => {
  startBackend();
  await renderPage(<Stores />, { role: USER_ROLE.ADMIN });
  await screen.findByText("Hiko District 1");
  expect(screen.getByText("H1")).toBeTruthy();
  expect(screen.getByText("08:00 - 22:00")).toBeTruthy();
  // Created date is shown in the day, month and year the backend sent, not shifted by browser time.
  expect(screen.getByText("Created: Nov 5, 2026")).toBeTruthy();
});

test("filters by search term across name, code and address", async () => {
  startBackend();
  await renderPage(<Stores />, { role: USER_ROLE.ADMIN });
  await screen.findByText("Hiko District 1");
  fireEvent.change(screen.getByPlaceholderText("Search stores by name, code, or address..."), {
    target: { value: "H2" },
  });
  expect(screen.queryByText("Hiko District 1")).toBeNull();
  expect(screen.getByText("Hiko District 2")).toBeTruthy();
});

test("filters by active status", async () => {
  startBackend();
  await renderPage(<Stores />, { role: USER_ROLE.ADMIN });
  await screen.findByText("Hiko District 1");
  fireEvent.change(screen.getByDisplayValue("All Stores"), { target: { value: "inactive" } });
  expect(screen.queryByText("Hiko District 1")).toBeNull();
  expect(screen.getByText("Hiko District 2")).toBeTruthy();
});

test("toggling active status patches that store's isActive, flipped", async () => {
  const { requests } = startBackend();
  await renderPage(<Stores />, { role: USER_ROLE.ADMIN });
  await screen.findByText("Hiko District 1");
  fireEvent.click(screen.getAllByTitle("Deactivate Store")[0]);
  await waitFor(() => expect(requests.some((r) => r.method === "put" && r.url === "/api/store/s1")).toBe(true));
  const patch = requests.find((r) => r.method === "put" && r.url === "/api/store/s1");
  expect(patch?.body).toMatchObject({ isActive: false });
});

test("deleting a store asks for confirmation naming the store and code, then calls delete", async () => {
  const { requests } = startBackend();
  await renderPage(<Stores />, { role: USER_ROLE.ADMIN });
  await screen.findByText("Hiko District 1");
  fireEvent.click(screen.getAllByTitle("Delete Store")[0]);
  expect(screen.getByText(/Hiko District 1.*H1/)).toBeTruthy();
  await act(async () => {
    const buttons = screen.getAllByRole("button", { name: "Delete Store" });
    fireEvent.click(buttons[buttons.length - 1]);
  });
  await waitFor(() => expect(requests.some((r) => r.method === "delete" && r.url === "/api/store/s1")).toBe(true));
});
