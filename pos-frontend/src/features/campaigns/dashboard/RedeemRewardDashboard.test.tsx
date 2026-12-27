// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { getDateRangeByPeriod, getVietnamToday } from "@/shared/lib/date";
import { answerRequests, renderPage } from "@/pages/renderPage.testUtils";
import type { ApiRequest } from "@/pages/renderPage.testUtils";
import RedeemRewardDashboard from "./RedeemRewardDashboard";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

afterEach(cleanup);

const campaign = { _id: "c1", name: "Summer Spin", slug: "summer-spin" };

const summary = {
  totalPlays: 10,
  totalWins: 4,
  totalLosses: 6,
  winRate: 40,
  vouchersRedeemed: 2,
  redemptionRate: 50,
  activeVouchers: 2,
  uniqueParticipants: 7,
};

const participant = {
  participationId: "p1",
  phone: "0900000001",
  campaignName: "Summer Spin",
  rewardLabel: "Free tea",
  rewardStatus: "not_redeemed",
  hasActiveVoucher: true,
  playCount: 1,
  maxPlaysPerPhone: 3,
  lastPlayedAt: "2026-01-01T00:00:00.000Z",
  redeemedAt: null,
};

const dashboardAnalytics = {
  summary,
  campaignPerformance: [{ campaignId: "c1", name: "Summer Spin", slug: "summer-spin", plays: 10, wins: 4, winRate: 40, redeemed: 2, redemptionRate: 50, activeVouchers: 2 }],
  prizeDistribution: [],
  redemptionsByStore: [{ storeId: "s1", storeName: "Store A", count: 3 }],
  dailyTrend: [],
  recentActivity: [],
  participants: [participant],
};

/** Stands in for the backend. */
const startBackend = (): { requests: ApiRequest[] } => {
  const requests: ApiRequest[] = [];
  answerRequests((request) => {
    requests.push(request);
    if (request.url === "/api/campaign") return [campaign];
    if (request.url === "/api/campaign/analytics/dashboard") return dashboardAnalytics;
    if (request.url.startsWith("/api/campaign/participations/")) return {};
    throw new Error(`unexpected request to ${request.url}`);
  });
  return { requests };
};

const paramsFor = (requests: ApiRequest[], url: string): Record<string, unknown> | undefined => {
  const matches = requests.filter((request) => request.url === url);
  return matches[matches.length - 1]?.params;
};

const renderDashboard = async (
  dateFilter: string,
  customDateRange: { startDate: string; endDate: string } = { startDate: "", endDate: "" }
): Promise<void> => {
  await renderPage(<RedeemRewardDashboard dateFilter={dateFilter} customDateRange={customDateRange} />);
  await waitFor(() => expect(screen.queryByText("Loading redeem reward analytics…")).toBeNull());
};

describe("the date range each filter requests", () => {
  const today = getVietnamToday();
  const ANALYTICS_URL = "/api/campaign/analytics/dashboard";

  test("today", async () => {
    const { requests } = startBackend();
    await renderDashboard("today");
    expect(paramsFor(requests, ANALYTICS_URL)).toMatchObject({ startDate: today, endDate: today });
  });

  test("week", async () => {
    const { requests } = startBackend();
    const { start } = getDateRangeByPeriod("thisWeek");
    await renderDashboard("week");
    expect(paramsFor(requests, ANALYTICS_URL)).toMatchObject({ startDate: start, endDate: today });
  });

  test("month", async () => {
    const { requests } = startBackend();
    const { start } = getDateRangeByPeriod("thisMonth");
    await renderDashboard("month");
    expect(paramsFor(requests, ANALYTICS_URL)).toMatchObject({ startDate: start, endDate: today });
  });

  test("custom, with a range", async () => {
    const { requests } = startBackend();
    await renderDashboard("custom", { startDate: "2026-01-01", endDate: "2026-01-05" });
    expect(paramsFor(requests, ANALYTICS_URL)).toMatchObject({ startDate: "2026-01-01", endDate: "2026-01-05" });
  });

  test("custom without a range skips the request", async () => {
    const { requests } = startBackend();
    await renderPage(<RedeemRewardDashboard dateFilter="custom" customDateRange={{ startDate: "", endDate: "" }} />);
    expect(paramsFor(requests, ANALYTICS_URL)).toBeUndefined();
  });
});

test("filtering by campaign adds campaignId to the request", async () => {
  const { requests } = startBackend();
  await renderDashboard("today");
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "c1" } });
  await waitFor(() => expect(paramsFor(requests, "/api/campaign/analytics/dashboard")?.campaignId).toBe("c1"));
});

test("shows the summary numbers", async () => {
  startBackend();
  await renderDashboard("today");
  expect(screen.getAllByText("10").length).toBeGreaterThan(0);
  expect(screen.getAllByText("4").length).toBeGreaterThan(0);
  expect(screen.getAllByText("6").length).toBeGreaterThan(0);
  expect(screen.getAllByText("40%").length).toBeGreaterThan(0);
  expect(screen.getAllByText("50%").length).toBeGreaterThan(0);
  expect(screen.getByText("7 unique participants in period")).toBeTruthy();
});

test("shows the reward status and admin-only note for a participant", async () => {
  startBackend();
  await renderDashboard("today");
  expect(screen.getByText("Not redeemed")).toBeTruthy();
  expect(screen.getByText("Free tea")).toBeTruthy();
  expect(screen.getByText(/Admin only/)).toBeTruthy();
});

test("clicking a campaign performance row filters by it", async () => {
  const { requests } = startBackend();
  await renderDashboard("today");
  fireEvent.click(screen.getByText("Summer Spin", { selector: "p" }));
  await waitFor(() => expect(paramsFor(requests, "/api/campaign/analytics/dashboard")?.campaignId).toBe("c1"));
});

test("clearing a phone asks for confirmation, then clears it", async () => {
  const { requests } = startBackend();
  await renderDashboard("today");
  fireEvent.click(screen.getByRole("button", { name: /Clear phone/ }));
  const confirmButton = await screen.findByRole("button", { name: "Clear" });
  fireEvent.click(confirmButton);
  await waitFor(() =>
    expect(requests.some((request) => request.url === "/api/campaign/participations/p1/clear")).toBe(true)
  );
});

test("the export button is disabled without participants", async () => {
  startBackend();
  answerRequests((request) => {
    if (request.url === "/api/campaign") return [campaign];
    if (request.url === "/api/campaign/analytics/dashboard") return { ...dashboardAnalytics, participants: [] };
    return {};
  });
  await renderDashboard("today");
  expect(screen.getByRole("button", { name: /Export TSV/ })).toHaveProperty("disabled", true);
});
