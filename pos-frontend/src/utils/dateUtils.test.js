import { afterEach, describe, expect, test, vi } from "vitest";
import { getLocalDateString, getTodayDateVietnam, getWeekDates, getWeekInfo, navigateWeek } from "./dateUtils";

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
