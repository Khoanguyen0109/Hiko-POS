// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { USER_ROLE } from "@/constants/roles";
import type { UserRole } from "@/constants/roles";
import { getVietnamToday } from "@/shared/lib/date";
import { answerRequests, renderPage } from "@/pages/renderPage.testUtils";
import type { ApiRequest } from "@/pages/renderPage.testUtils";
import SpendingManager from "./SpendingManager";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

afterEach(cleanup);

const category = { _id: "cat1", name: "Ingredients", isActive: true, color: "#3B82F6" };
const vendor = { _id: "v1", name: "Fresh Farms", isActive: true };
const spendingItem = {
  _id: "s1",
  title: "Milk delivery",
  amount: 50000,
  category: { _id: "cat1", name: "Ingredients" },
  vendor: { _id: "v1", name: "Fresh Farms" },
  paymentStatus: "pending",
  paymentDate: null,
  createdBy: { name: "Lan", role: "Admin" },
};

const today = getVietnamToday();

const spendingPage = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  data: [spendingItem],
  pagination: { currentPage: 1, totalPages: 1, totalCount: 1, limit: 10 },
  summary: { totalAmount: 50000, count: 1 },
  ...overrides,
});

/** Stands in for the backend, and records what it was asked. */
const startBackend = (): { requests: ApiRequest[] } => {
  const requests: ApiRequest[] = [];
  answerRequests((request) => {
    requests.push(request);
    if (request.url === "/api/spending") return spendingPage();
    if (request.url === "/api/spending/categories") return [category];
    if (request.url === "/api/spending/vendors") return [vendor];
    if (request.url === "/api/spending/analytics/reports") {
      return {
        summary: { totalAmount: 0, count: 0, avgAmount: 0 },
        spendingByCategory: [],
        spendingByVendor: [],
        monthlyTrend: [],
        paymentStatusBreakdown: [],
      };
    }
    if (request.method === "put" && request.url.startsWith("/api/spending/")) return spendingItem;
    if (request.method === "delete") return {};
    return {};
  });
  return { requests };
};

const paramsFor = (requests: ApiRequest[], url: string): Record<string, unknown> | undefined => {
  const matches = requests.filter((request) => request.url === url);
  return matches[matches.length - 1]?.params;
};

const renderManager = async (role: UserRole = USER_ROLE.STORE_MANAGER): Promise<void> => {
  await renderPage(<SpendingManager />, { role });
  await waitFor(() => expect(screen.queryByText("Loading spending management...")).toBeNull());
};

test("requests today's spending by default, categories and vendors always", async () => {
  const { requests } = startBackend();
  await renderManager();
  expect(paramsFor(requests, "/api/spending")).toMatchObject({ page: 1, limit: 10, startDate: today, endDate: today });
  expect(requests.some((r) => r.url === "/api/spending/categories")).toBe(true);
  expect(requests.some((r) => r.url === "/api/spending/vendors")).toBe(true);
  // The analytics tab is not open, so it is not requested.
  expect(requests.some((r) => r.url === "/api/spending/analytics/reports")).toBe(false);
});

test("a plain user does not see the filters panel, but an admin does", async () => {
  startBackend();
  await renderManager(USER_ROLE.USER);
  expect(screen.queryByText("Search")).toBeNull();
  cleanup();

  startBackend();
  await renderManager(USER_ROLE.ADMIN);
  expect(screen.queryByText("Search")).not.toBeNull();
});

test("applying filters sends the category, vendor and payment status, and resets to page 1", async () => {
  const { requests } = startBackend();
  await renderManager(USER_ROLE.ADMIN);

  fireEvent.click(screen.getAllByText("Ingredients")[0]);
  fireEvent.change(screen.getByDisplayValue("All Vendors"), { target: { value: "v1" } });
  fireEvent.change(screen.getByDisplayValue("All Status"), { target: { value: "paid" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply Filters" }));

  await waitFor(() =>
    expect(paramsFor(requests, "/api/spending")).toMatchObject({
      page: 1,
      category: "cat1",
      vendor: "v1",
      paymentStatus: "paid",
    })
  );
});

test("opens the analytics tab with a month period", async () => {
  const { requests } = startBackend();
  await renderManager();
  fireEvent.click(screen.getByRole("tab", { name: "Analytics" }));
  await waitFor(() => expect(paramsFor(requests, "/api/spending/analytics/reports")).toMatchObject({ period: "month" }));
  // Spending is no longer the active tab, so it stops being requested again.
  expect(requests.filter((r) => r.url === "/api/spending").length).toBe(1);
});

test("toggling paid sends the new payment status", async () => {
  const { requests } = startBackend();
  await renderManager();
  fireEvent.click(screen.getAllByTitle("Mark as Paid")[0]);
  await waitFor(() => expect(requests.some((r) => r.method === "put" && r.url === "/api/spending/s1")).toBe(true));
  const request = requests.find((r) => r.method === "put" && r.url === "/api/spending/s1");
  expect(request?.body).toMatchObject({ paymentStatus: "paid" });
});

test("deleting a spending record asks for confirmation first", async () => {
  const { requests } = startBackend();
  await renderManager();
  fireEvent.click(screen.getAllByTitle("Delete")[0]);
  const confirmButtons = await screen.findAllByRole("button", { name: "Delete" });
  fireEvent.click(confirmButtons[confirmButtons.length - 1]);
  await waitFor(() => expect(requests.some((r) => r.method === "delete" && r.url === "/api/spending/s1")).toBe(true));
});

test("paging requests the next page", async () => {
  const { requests } = startBackend();
  answerRequests((request) => {
    requests.push(request);
    if (request.url === "/api/spending") {
      return spendingPage({ pagination: { currentPage: 1, totalPages: 2, totalCount: 2, limit: 10 } });
    }
    if (request.url === "/api/spending/categories") return [category];
    if (request.url === "/api/spending/vendors") return [vendor];
    return {};
  });
  await renderManager();
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() => expect(paramsFor(requests, "/api/spending")).toMatchObject({ page: 2 }));
});

describe("shows the categories and vendors tabs", () => {
  test("categories", async () => {
    startBackend();
    await renderManager();
    fireEvent.click(screen.getByRole("tab", { name: "Categories" }));
    await waitFor(() => expect(screen.queryByText("Ingredients")).not.toBeNull());
  });

  test("vendors", async () => {
    startBackend();
    await renderManager();
    fireEvent.click(screen.getByRole("tab", { name: "Vendors" }));
    await waitFor(() => expect(screen.queryByText("Fresh Farms")).not.toBeNull());
  });
});
