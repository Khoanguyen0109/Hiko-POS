import { useMemo } from "react";
import { getDateRangeByPeriod, getVietnamToday } from "@/shared/lib/date";
import { useGetSpendingAnalyticsQuery } from "@/redux/api/endpoints";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import type { SpendingAnalytics } from "@/types/spending";

export interface DashboardDateFilter {
  dateFilter: string;
  customDateRange: { startDate: string; endDate: string };
}

interface QueryResult {
  data?: SpendingAnalytics;
  isLoading: boolean;
  error?: { data?: unknown };
}

export interface DashboardSpending {
  data: SpendingAnalytics | undefined;
  isLoading: boolean;
  /** A message, when the request failed. */
  error: string | undefined;
}

/** The params of the "Spending" tab's analytics request: a date range, and `scope: "all"` for an org admin. */
const spendingParamsFor = (
  { dateFilter, customDateRange }: DashboardDateFilter,
  isOrgAdmin: boolean
): Record<string, string> => {
  const next: Record<string, string> = isOrgAdmin ? { scope: "all" } : {};
  const today = getVietnamToday();

  if (dateFilter === "custom" && customDateRange.startDate && customDateRange.endDate) {
    next.startDate = customDateRange.startDate;
    next.endDate = customDateRange.endDate;
  } else if (dateFilter === "today") {
    next.startDate = today;
    next.endDate = today;
  } else if (dateFilter === "week") {
    next.startDate = getDateRangeByPeriod("thisWeek").start;
    next.endDate = today;
  } else if (dateFilter === "month") {
    next.startDate = getDateRangeByPeriod("thisMonth").start;
    next.endDate = today;
  }

  return next;
};

/** The spending analytics request of the dashboard's "Spending" tab; skipped unless that tab is open. */
export const useDashboardSpending = (filter: DashboardDateFilter, activeTab: string): DashboardSpending => {
  const { isAdmin: isOrgAdmin, canManageStore: canManage } = useAuthRole();
  const spendingParams = useMemo(
    () => spendingParamsFor(filter, isOrgAdmin),
    [filter.dateFilter, filter.customDateRange, isOrgAdmin] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const { data, isLoading, error } = useGetSpendingAnalyticsQuery(spendingParams, {
    skip: !canManage || activeTab !== "Spending",
  }) as QueryResult;

  const errorMessage =
    typeof error?.data === "string" ? error.data : error ? "Failed to load analytics" : undefined;

  return { data, isLoading, error: errorMessage };
};
