// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { USER_ROLE } from "@/constants/roles";
import type { UserRole } from "@/constants/roles";
import { getDateRangeByPeriod, getVietnamToday } from "@/shared/lib/date";
import { answerRequests, renderPage } from "@/pages/renderPage.testUtils";
import type { ApiRequest } from "@/pages/renderPage.testUtils";
import Dashboard from "./Dashboard";

afterEach(cleanup);

const emptySpendingAnalytics = {
  summary: { totalAmount: 0, count: 0 },
  spendingByCategory: [],
  spendingByVendor: [],
  monthlyTrend: [],
  paymentStatusBreakdown: [],
  storeSummaries: [],
};

/** Stands in for the backend. Any url Dashboard/Metrics/RedeemRewardDashboard ask for is answered emptily. */
const startBackend = (): { requests: ApiRequest[] } => {
  const requests: ApiRequest[] = [];
  answerRequests((request) => {
    requests.push(request);
    if (request.url === "/api/order") return [];
    if (request.url === "/api/dish") return [];
    if (request.url === "/api/category") return [];
    if (request.url === "/api/spending/analytics/reports") return emptySpendingAnalytics;
    if (request.url === "/api/campaign") return [];
    if (request.url === "/api/campaign/analytics/dashboard") return { summary: null };
    return [];
  });
  return { requests };
};

const paramsFor = (requests: ApiRequest[], url: string): Record<string, unknown> | undefined => {
  const matches = requests.filter((request) => request.url === url);
  return matches[matches.length - 1]?.params;
};

/** Clicks a tab button. "Spending" and "Storage" name both a quick action and a tab; the tab is the last match. */
const clickTab = (name: string): void => {
  const matches = screen.getAllByRole("button", { name });
  fireEvent.click(matches[matches.length - 1]);
};

test("shows the base tabs for a plain user, and the manager-only tabs for a manager", async () => {
  startBackend();
  await renderPage(<Dashboard />, { role: USER_ROLE.USER });
  expect(screen.getByRole("button", { name: "Metrics" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Promotions" })).toBeTruthy();
  expect(screen.queryAllByRole("button", { name: "Spending" }).length).toBe(0);
  expect(screen.queryByRole("button", { name: "Redeem Reward" })).toBeNull();
  cleanup();

  startBackend();
  await renderPage(<Dashboard />, { role: USER_ROLE.STORE_MANAGER });
  for (const name of ["Shift Checkout", "Salary", "Storage Analytics", "Material Variance", "Rewards", "Redeem Reward"]) {
    expect(screen.getByRole("button", { name })).toBeTruthy();
  }
  expect(screen.getAllByRole("button", { name: "Spending" }).length).toBe(2);
});

test("a plain user does not see the admin-only quick actions", async () => {
  startBackend();
  await renderPage(<Dashboard />, { role: USER_ROLE.USER });
  expect(screen.queryByRole("button", { name: /Spending/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /Suppliers/ })).toBeNull();
  expect(screen.getByRole("button", { name: /Storage/ })).toBeTruthy();
});

describe.each<UserRole>([USER_ROLE.ADMIN, USER_ROLE.STORE_MANAGER])("the spending analytics tab, for %s", (role) => {
  // Metrics (the default tab) also asks for spending analytics, without `scope`; wait for the
  // Spending tab's own request, which only fires once its content (unique to that tab) appears.
  const openSpendingTab = async (): Promise<void> => {
    clickTab("Spending");
    await waitFor(() => expect(screen.queryByText("Total Spending")).not.toBeNull());
  };

  test("requests today by default, with scope=all only for an org admin", async () => {
    const { requests } = startBackend();
    await renderPage(<Dashboard />, { role });
    await openSpendingTab();
    const today = getVietnamToday();
    const params = paramsFor(requests, "/api/spending/analytics/reports");
    expect(params).toMatchObject({ startDate: today, endDate: today });
    expect(params?.scope).toBe(role === USER_ROLE.ADMIN ? "all" : undefined);
  });

  test("requests this week and this month", async () => {
    const { requests } = startBackend();
    await renderPage(<Dashboard />, { role });
    await openSpendingTab();
    const today = getVietnamToday();

    fireEvent.click(screen.getByRole("button", { name: "This Week" }));
    await waitFor(() => {
      const { start } = getDateRangeByPeriod("thisWeek");
      expect(paramsFor(requests, "/api/spending/analytics/reports")).toMatchObject({ startDate: start, endDate: today });
    });

    fireEvent.click(screen.getByRole("button", { name: "This Month" }));
    await waitFor(() => {
      const { start } = getDateRangeByPeriod("thisMonth");
      expect(paramsFor(requests, "/api/spending/analytics/reports")).toMatchObject({ startDate: start, endDate: today });
    });
  });
});

test("shows the computed totals of the spending analytics tab", async () => {
  const { requests } = startBackend();
  answerRequests((request) => {
    requests.push(request);
    if (request.url === "/api/spending/analytics/reports") {
      return {
        summary: { totalAmount: 250000, count: 4 },
        spendingByCategory: [],
        spendingByVendor: [],
        monthlyTrend: [],
        paymentStatusBreakdown: [{ _id: "pending", count: 1, totalAmount: 10000 }],
      };
    }
    return [];
  });
  await renderPage(<Dashboard />, { role: USER_ROLE.STORE_MANAGER });
  clickTab("Spending");
  await waitFor(() => expect(screen.queryByText("Total Spending")).not.toBeNull());
  expect(screen.getByText("250.000 ₫")).toBeTruthy();
  expect(screen.getByText("4")).toBeTruthy();
});

test("the redeem reward tab passes the date filter through", async () => {
  const { requests } = startBackend();
  await renderPage(<Dashboard />, { role: USER_ROLE.STORE_MANAGER });
  fireEvent.click(screen.getByRole("button", { name: "Redeem Reward" }));
  await waitFor(() => expect(paramsFor(requests, "/api/campaign/analytics/dashboard")).toBeTruthy());
  const today = getVietnamToday();
  expect(paramsFor(requests, "/api/campaign/analytics/dashboard")).toMatchObject({ startDate: today, endDate: today });
});
