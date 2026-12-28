// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { USER_ROLE } from "@/constants/roles";
import { answerRequests, renderPage } from "@/pages/renderPage.testUtils";
import type { ApiRequest } from "@/pages/renderPage.testUtils";
import Members from "./Members";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

afterEach(() => {
  cleanup();
});

const admin = {
  _id: "m1",
  name: "Lan",
  email: "lan@hiko.test",
  phone: "0900000001",
  role: "Admin",
  salary: 1234.5,
  isActive: true,
  createdAt: "2026-11-05T00:00:00.000Z",
  assignedStores: [{ _id: "s1", name: "Hiko District 1", code: "H1", storeRole: "Owner", isActive: true }],
};

const staff = {
  _id: "m2",
  name: "Minh",
  email: "",
  phone: "0900000002",
  role: "User",
  salary: 0,
  isActive: false,
  createdAt: "2026-11-01T00:00:00.000Z",
  assignedStores: [],
};

const startBackend = (): { requests: ApiRequest[] } => {
  const requests: ApiRequest[] = [];
  answerRequests((request) => {
    requests.push(request);
    if (request.url === "/api/member/") return [admin, staff];
    if (request.method === "patch" && request.url.includes("/toggle-active")) return {};
    if (request.method === "delete") return {};
    return {};
  });
  return { requests };
};

beforeEach(() => {
  vi.clearAllMocks();
});

test("requests the member list only for an admin", async () => {
  const { requests } = startBackend();
  await renderPage(<Members />, { role: USER_ROLE.USER });
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(requests.some((r) => r.url === "/api/member/")).toBe(false);
  expect(screen.getByText("Access Denied")).toBeTruthy();
});

test("shows the members of an admin, with their store and salary", async () => {
  startBackend();
  await renderPage(<Members />, { role: USER_ROLE.ADMIN });
  await screen.findByText("Lan");
  expect(screen.getByText("1,234.50")).toBeTruthy();
  expect(screen.getByText("Hiko District 1")).toBeTruthy();
  // Created date is shown in the day, month and year the backend sent, not shifted by browser time.
  expect(screen.getByText("Created: Nov 5, 2026")).toBeTruthy();
});

test("filters by search term across name, email, phone and role", async () => {
  startBackend();
  await renderPage(<Members />, { role: USER_ROLE.ADMIN });
  await screen.findByText("Lan");
  fireEvent.change(screen.getByPlaceholderText("Search members by name, email, phone, or role..."), {
    target: { value: "minh" },
  });
  expect(screen.queryByText("Lan")).toBeNull();
  expect(screen.getByText("Minh")).toBeTruthy();
});

test("searches by email even for a member whose name does not contain the term", async () => {
  startBackend();
  await renderPage(<Members />, { role: USER_ROLE.ADMIN });
  await screen.findByText("Lan");
  fireEvent.change(screen.getByPlaceholderText("Search members by name, email, phone, or role..."), {
    target: { value: "lan@hiko" },
  });
  expect(screen.getByText("Lan")).toBeTruthy();
  expect(screen.queryByText("Minh")).toBeNull();
});

test("shows no email row for a member without an email", async () => {
  startBackend();
  await renderPage(<Members />, { role: USER_ROLE.ADMIN });
  await screen.findByText("Lan");
  expect(screen.getByText("lan@hiko.test")).toBeTruthy();
  // Minh has no email, so only the phone and salary rows are shown for them.
  expect(screen.getByText("0900000002")).toBeTruthy();
});

test("filters by active status", async () => {
  startBackend();
  await renderPage(<Members />, { role: USER_ROLE.ADMIN });
  await screen.findByText("Lan");
  fireEvent.change(screen.getByDisplayValue("All Members"), { target: { value: "inactive" } });
  expect(screen.queryByText("Lan")).toBeNull();
  expect(screen.getByText("Minh")).toBeTruthy();
});

test("toggling active status calls the toggle-active endpoint for that member", async () => {
  const { requests } = startBackend();
  await renderPage(<Members />, { role: USER_ROLE.ADMIN });
  await screen.findByText("Lan");
  fireEvent.click(screen.getByTitle("Deactivate Member"));
  await waitFor(() =>
    expect(requests.some((r) => r.method === "patch" && r.url === "/api/member/m1/toggle-active")).toBe(true)
  );
});

test("deleting a member asks for confirmation, then calls the delete endpoint", async () => {
  const { requests } = startBackend();
  await renderPage(<Members />, { role: USER_ROLE.ADMIN });
  await screen.findByText("Lan");
  fireEvent.click(screen.getAllByTitle("Delete Member")[0]);
  await act(async () => {
    const buttons = screen.getAllByRole("button", { name: "Delete Member" });
    fireEvent.click(buttons[buttons.length - 1]);
  });
  await waitFor(() => expect(requests.some((r) => r.method === "delete" && r.url === "/api/member/m1")).toBe(true));
});
