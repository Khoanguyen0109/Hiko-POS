// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { getDateRangeByPeriod, getVietnamToday } from "@/shared/lib/date";
import { answerRequests, renderPage } from "@/pages/renderPage.testUtils";
import type { ApiRequest } from "@/pages/renderPage.testUtils";
import Metrics from "./Metrics";

afterEach(cleanup);

const category = { _id: "cat1", name: "Tea", isActive: true, color: "#025cca" };
const dish = { _id: "d1", name: "Matcha latte", isAvailable: true, category: "cat1" };

const completedOrder = {
  _id: "o1",
  orderStatus: "completed",
  paymentMethod: "Cash",
  thirdPartyVendor: "None",
  bills: { totalWithTax: 100000 },
  items: [{ dishId: { _id: "d1", name: "Matcha latte", category: "cat1" }, name: "Matcha latte", quantity: 2, price: 100000, category: "Tea" }],
};
const vendorOrder = {
  _id: "o2",
  orderStatus: "completed",
  paymentMethod: "Banking",
  thirdPartyVendor: "Shopee",
  bills: { totalWithTax: 50000 },
  items: [{ dishId: { _id: "d1" }, name: "Matcha latte", quantity: 1, price: 50000, category: "Tea" }],
};

const spendingAnalytics = {
  summary: { totalAmount: 30000, count: 2, avgAmount: 15000 },
  spendingByCategory: [],
  spendingByVendor: [],
  monthlyTrend: [],
  paymentStatusBreakdown: [],
};

/** What the fake backend sends back, and records what it was asked. */
const backend = (): { requests: ApiRequest[] } => {
  const requests: ApiRequest[] = [];
  answerRequests((request) => {
    requests.push(request);
    if (request.url === "/api/order") return [completedOrder, vendorOrder];
    if (request.url === "/api/dish") return [dish];
    if (request.url === "/api/category") return [category];
    if (request.url === "/api/spending/analytics/reports") return spendingAnalytics;
    throw new Error(`unexpected request to ${request.url}`);
  });
  return { requests };
};

const paramsFor = (requests: ApiRequest[], url: string): Record<string, unknown> | undefined =>
  requests.find((request) => request.url === url)?.params;

type MetricsProps = { dateFilter: string; customDateRange: { startDate: string; endDate: string } };

/** Renders Metrics and waits past its loading state. */
const renderMetrics = async (props: MetricsProps): Promise<void> => {
  await renderPage(<Metrics {...props} />);
  await waitFor(() => expect(screen.queryByText("Loading metrics...")).toBeNull());
};

describe("the date range each filter requests", () => {
  const today = getVietnamToday();

  test("today", async () => {
    const { requests } = backend();
    await renderMetrics({ dateFilter: "today", customDateRange: { startDate: "", endDate: "" } });
    expect(paramsFor(requests, "/api/order")).toMatchObject({ startDate: today, endDate: today });
    expect(paramsFor(requests, "/api/spending/analytics/reports")).toMatchObject({ startDate: today, endDate: today });
  });

  test("week", async () => {
    const { requests } = backend();
    const { start } = getDateRangeByPeriod("thisWeek");
    await renderMetrics({ dateFilter: "week", customDateRange: { startDate: "", endDate: "" } });
    expect(paramsFor(requests, "/api/order")).toMatchObject({ startDate: start, endDate: today });
  });

  test("month", async () => {
    const { requests } = backend();
    const { start } = getDateRangeByPeriod("thisMonth");
    await renderMetrics({ dateFilter: "month", customDateRange: { startDate: "", endDate: "" } });
    expect(paramsFor(requests, "/api/order")).toMatchObject({ startDate: start, endDate: today });
  });

  test("custom", async () => {
    const { requests } = backend();
    await renderMetrics({ dateFilter: "custom", customDateRange: { startDate: "2026-01-01", endDate: "2026-01-05" } });
    expect(paramsFor(requests, "/api/order")).toMatchObject({ startDate: "2026-01-01", endDate: "2026-01-05" });
    expect(paramsFor(requests, "/api/spending/analytics/reports")).toMatchObject({
      startDate: "2026-01-01",
      endDate: "2026-01-05",
    });
  });
});

test("shows revenue, spending and profit computed from the completed orders", async () => {
  backend();
  await renderMetrics({ dateFilter: "today", customDateRange: { startDate: "", endDate: "" } });
  // Revenue: 100000 + 50000 = 150000 (also the average for a 1-day period); Spending: 30000; Profit: 120000.
  expect(screen.getAllByText("150.000 ₫").length).toBeGreaterThanOrEqual(2);
  expect(screen.getAllByText("30.000 ₫").length).toBeGreaterThan(0);
  expect(screen.getAllByText("120.000 ₫").length).toBeGreaterThan(0);
  // Cash revenue 100000, Banking revenue 50000.
  expect(screen.getAllByText("100.000 ₫").length).toBeGreaterThan(0);
  expect(screen.getAllByText("50.000 ₫").length).toBeGreaterThan(0);
  // Total orders (2) and total dishes sold (2 + 1 = 3).
  expect(screen.getAllByText("2").length).toBeGreaterThan(0);
  expect(screen.getAllByText("3").length).toBeGreaterThan(0);
});

test("shows the restaurant overview counts", async () => {
  backend();
  await renderMetrics({ dateFilter: "today", customDateRange: { startDate: "", endDate: "" } });
  expect(screen.queryByText("Active Categories")).not.toBeNull();
  expect(screen.queryByText("Available Dishes")).not.toBeNull();
});

test("shows dishes sold grouped by category", async () => {
  backend();
  await renderMetrics({ dateFilter: "today", customDateRange: { startDate: "", endDate: "" } });
  expect(screen.getAllByText("Tea").length).toBeGreaterThan(0);
});

test("the dish filter panel lists the dishes", async () => {
  backend();
  await renderMetrics({ dateFilter: "today", customDateRange: { startDate: "", endDate: "" } });
  expect(screen.queryByText("Select Dish")).not.toBeNull();
  expect(screen.queryByText("All Dishes")).not.toBeNull();
});
