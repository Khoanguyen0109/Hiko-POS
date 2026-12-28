// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { USER_ROLE } from "@/constants/roles";
import type { UserRole } from "@/constants/roles";
import Dashboard from "@/features/dashboard/Dashboard";
import OrderDetail from "@/features/orders/detail/OrderDetail";
import { answerRequests, renderPage } from "./renderPage.testUtils";
import type { ApiRequest } from "./renderPage.testUtils";
import Storage from "@/features/storage/Storage";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

const { ADMIN, STORE_MANAGER, USER } = USER_ROLE;

let requests: ApiRequest[];
let orderStatus: string;

beforeEach(() => {
  requests = [];
  orderStatus = "pending";
  answerRequests((request) => {
    requests.push(request);
    if (request.url === "/api/order/o1") {
      return { _id: "o1", orderStatus, items: [], bills: { total: 0, totalWithTax: 0 } };
    }
    if (request.url.startsWith("/api/spending")) return null;
    return [];
  });
});

afterEach(cleanup);

const buttonNames = (): string[] => screen.getAllByRole("button").map((button) => button.textContent?.trim() ?? "");

const EVERYONE = ["Add Category", "Add Dishes", "Add Topping", "Add Promotion", "Storage"];
const MANAGERS = ["Spending", "Suppliers"];
const PERIODS = ["Today", "This Week", "This Month", "Custom Range"];
const MANAGER_TABS = [
  "Spending",
  "Shift Checkout",
  "Salary",
  "Storage Analytics",
  "Material Variance",
  "Rewards",
  "Redeem Reward",
];

describe("Dashboard", () => {
  test.each<[UserRole, string[], string[]]>([
    [ADMIN, MANAGERS, MANAGER_TABS],
    [STORE_MANAGER, MANAGERS, MANAGER_TABS],
    [USER, [], []],
  ])("buttons and tabs of %s", async (role, actions, tabs) => {
    await renderPage(<Dashboard />, { role });
    const expected = [...EVERYONE, ...actions, "Metrics", "Promotions", ...tabs, ...PERIODS];
    expect(buttonNames().slice(0, expected.length)).toEqual(expected);
  });

  test.each<[UserRole, boolean]>([
    [ADMIN, true],
    [STORE_MANAGER, false],
  ])("%s asks for the spending of all stores: %s", async (role, allStores) => {
    await renderPage(<Dashboard />, { role });
    // The first is the link to the spending page, the second the tab.
    await act(async () => {
      fireEvent.click(screen.getAllByRole("button", { name: "Spending" })[1]);
    });
    // The metrics tab asks for the active store, whatever the role.
    const spending = requests.filter(({ url }) => url === "/api/spending/analytics/reports");
    expect(spending.length).toBeGreaterThan(0);
    expect(spending.some(({ params }) => params.scope === "all")).toBe(allStores);
  });
});

describe("Storage", () => {
  test.each<[UserRole, boolean]>([
    [ADMIN, true],
    [STORE_MANAGER, true],
    [USER, false],
  ])("%s sees the management links: %s", async (role, visible) => {
    await renderPage(<Storage />, { role });
    await screen.findByRole("button", { name: "Export XLS" });
    for (const name of ["Items", "Suppliers", "Overview"]) expect(buttonNames().includes(name)).toBe(visible);
  });
});

describe("OrderDetail", () => {
  test.each<[UserRole, string, boolean]>([
    [ADMIN, "pending", true],
    [STORE_MANAGER, "pending", true],
    [USER, "pending", false],
    [ADMIN, "cancelled", true],
    [STORE_MANAGER, "cancelled", true],
    [USER, "cancelled", false],
    [ADMIN, "completed", false],
  ])("%s can delete a %s order: %s", async (role, status, visible) => {
    orderStatus = status;
    await renderPage(<OrderDetail />, { role, path: "/orders/:orderId", address: "/orders/o1" });
    await screen.findByRole("button", { name: "Cancel Order" });
    expect(buttonNames().includes("Delete Order (Admin)")).toBe(visible);
  });
});

test("the role of the session counts, not an older one in the saved profile", async () => {
  const roles = { role: USER, savedRole: ADMIN };

  await renderPage(<Dashboard />, roles);
  expect(buttonNames()).not.toContain("Salary");
  cleanup();

  await renderPage(<Storage />, roles);
  await screen.findByRole("button", { name: "Export XLS" });
  expect(buttonNames()).not.toContain("Suppliers");
  cleanup();

  await renderPage(<OrderDetail />, { ...roles, path: "/orders/:orderId", address: "/orders/o1" });
  await screen.findByRole("button", { name: "Cancel Order" });
  expect(buttonNames()).not.toContain("Delete Order (Admin)");
});
