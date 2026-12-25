import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  getDateRangeByPeriodVietnam,
  getLocalDateString,
  getTodayDateVietnam,
  getWeekDates,
  getWeekInfo,
  navigateWeek,
} from "./dateUtils";

describe("getWeekInfo", () => {
  test("uses the ISO week year around New Year", () => {
    expect(getWeekInfo(new Date(2026, 11, 28, 12))).toEqual({ year: 2026, week: 53 });
    expect(getWeekInfo(new Date(2027, 0, 1, 12))).toEqual({ year: 2026, week: 53 });
    expect(getWeekInfo(new Date(2027, 0, 4, 12))).toEqual({ year: 2027, week: 1 });
    expect(getWeekInfo(new Date(2025, 11, 29, 12))).toEqual({ year: 2026, week: 1 });
  });
});

describe("navigateWeek", () => {
  test("visits week 53 in both directions", () => {
    expect(navigateWeek(2026, 52, 1)).toEqual({ year: 2026, week: 53 });
    expect(navigateWeek(2026, 53, 1)).toEqual({ year: 2027, week: 1 });
    expect(navigateWeek(2027, 1, -1)).toEqual({ year: 2026, week: 53 });
  });

  test("skips week 53 in 52-week years", () => {
    expect(navigateWeek(2025, 52, 1)).toEqual({ year: 2026, week: 1 });
    expect(navigateWeek(2026, 1, -1)).toEqual({ year: 2025, week: 52 });
  });

  test("week 53 of 2026 covers Dec 28 to Jan 3", () => {
    const dates = getWeekDates(2026, 53).map(getLocalDateString);
    expect(dates[0]).toBe("2026-12-28");
    expect(dates[6]).toBe("2027-01-03");
  });
});

describe("getTodayDateVietnam", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("returns the Vietnam date before 7:00 AM", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-24T18:00:00.000Z")); // 01:00 on Dec 25 in Vietnam
    expect(getTodayDateVietnam()).toBe("2026-12-25");
  });
});

describe("getDateRangeByPeriodVietnam", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-26T05:00:00.000Z")); // Saturday 12:00 in Vietnam
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  test("last30days covers 30 days including today", () => {
    const { start, end } = getDateRangeByPeriodVietnam("last30days");
    expect({ start, end }).toEqual({ start: "2026-11-27", end: "2026-12-26" });
    expect((Date.parse(end) - Date.parse(start)) / 86400000 + 1).toBe(30);
  });

  test.each([
    ["today", "2026-12-26", "2026-12-26"],
    ["yesterday", "2026-12-25", "2026-12-25"],
    ["last7days", "2026-12-20", "2026-12-26"],
    ["last30days", "2026-11-27", "2026-12-26"],
    ["thisWeek", "2026-12-21", "2026-12-26"],
    ["lastWeek", "2026-12-14", "2026-12-20"],
    ["thisMonth", "2026-12-01", "2026-12-26"],
    ["lastMonth", "2026-11-01", "2026-11-30"],
    ["thisYear", "2026-01-01", "2026-12-26"],
    ["lastYear", "2025-01-01", "2025-12-31"],
  ])("%s is correct on a device east of UTC+7", (period, start, end) => {
    vi.stubEnv("TZ", "Asia/Tokyo");
    expect(new Date().getTimezoneOffset()).toBe(-540); // the timezone change took effect
    expect(getDateRangeByPeriodVietnam(period)).toEqual({ start, end });
  });
});
