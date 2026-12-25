import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  formatDate,
  formatDateForDisplayVietnam,
  formatDateForInputVietnam,
  formatVietnamDateOnly,
  formatVietnamTime,
  getCurrentWeekInfo,
  getDateRangeByPeriodVietnam,
  getDayName,
  getLocalDateString,
  getTodayDateVietnam,
  getWeekDates,
  getWeekInfo,
  getWeekRangeString,
  isShiftOver,
  navigateWeek,
  toVietnamTime,
} from "./dateUtils";
import {
  formatDate as formatLongDate,
  formatDateAndTime,
  formatDateForDisplay,
  formatPriceK,
  formatVND,
  getTodayDate,
} from "./index";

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

// Pins the text shown on a device set to Vietnam time. src/shared/lib/date.test.ts and
// money.test.ts carry the same expected values.
describe("output on a Vietnam device", () => {
  const lateEvening = "2027-01-05T18:04:09.000Z"; // 01:04:09 on Wednesday Jan 6 in Vietnam

  beforeEach(() => {
    vi.stubEnv("TZ", "Asia/Ho_Chi_Minh");
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-02T18:30:00.000Z")); // 01:30 on Sunday Jan 3 in Vietnam
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  test("dates and times", () => {
    expect(formatDate(lateEvening, "short")).toBe("Jan 6");
    expect(formatDate(lateEvening, "full")).toBe("Wednesday, January 6, 2027");
    expect(formatDate(lateEvening, "iso")).toBe("2027-01-06");
    expect(getDayName(lateEvening, "short")).toBe("Wed");
    expect(getDayName(lateEvening, "long")).toBe("Wednesday");
    expect(getLocalDateString(lateEvening)).toBe("2027-01-06");
    expect(getLocalDateString("2026-12-31")).toBe("2026-12-31");
    expect(formatDateForInputVietnam(lateEvening)).toBe("2027-01-06");
    expect(formatDateForInputVietnam(null)).toBe("");
    expect(formatDateForDisplayVietnam(lateEvening)).toBe("06/01/2027");
    expect(formatVietnamDateOnly(lateEvening)).toBe("06/01/2027");
    expect(formatVietnamTime(lateEvening)).toBe("06/01/2027 01:04");
    expect(formatVietnamTime(undefined)).toBe("");
    expect(formatLongDate(new Date(lateEvening))).toBe("January 06, 2027");
    expect(formatDateAndTime(lateEvening)).toBe("January 06, 2027 at 01:04:09 AM");
    expect(formatDateForDisplay("2026-12-31")).toBe("31/12/2026");
    expect(toVietnamTime(lateEvening).getHours()).toBe(1);
    expect(toVietnamTime(lateEvening).getDay()).toBe(3);
  });

  test("today, weeks and shifts", () => {
    expect(getTodayDate()).toBe("2027-01-03");
    expect(getCurrentWeekInfo()).toEqual({ year: 2026, week: 53 });
    expect(getWeekRangeString(2026, 53)).toBe("Dec 28 - Jan 3");
    expect(isShiftOver("2027-01-02", "23:00")).toBe(true);
    expect(isShiftOver("2027-01-03", "01:30")).toBe(true);
    expect(isShiftOver("2027-01-03", "01:31")).toBe(false);
    expect(isShiftOver("2027-01-04", "00:00")).toBe(false);
    expect(isShiftOver(null, "10:00")).toBe(false);
  });

  test.each([
    ["today", "2027-01-03", "2027-01-03"],
    ["yesterday", "2027-01-02", "2027-01-02"],
    ["last7days", "2026-12-28", "2027-01-03"],
    ["last30days", "2026-12-05", "2027-01-03"],
    ["thisWeek", "2026-12-28", "2027-01-03"],
    ["lastWeek", "2026-12-21", "2026-12-27"],
    ["thisMonth", "2027-01-01", "2027-01-03"],
    ["lastMonth", "2026-12-01", "2026-12-31"],
    ["thisYear", "2027-01-01", "2027-01-03"],
    ["lastYear", "2026-01-01", "2026-12-31"],
    ["unknown", "2027-01-03", "2027-01-03"],
  ])("range preset %s on a Sunday", (period, start, end) => {
    expect(getDateRangeByPeriodVietnam(period)).toEqual({ start, end });
  });

  test("money", () => {
    expect(formatVND(55000)).toBe("55.000\u00a0₫");
    expect(formatVND(0)).toBe("0\u00a0₫");
    expect(formatVND(-1500.6)).toBe("-1.501\u00a0₫");
    expect(formatVND(undefined)).toBe("0 ₫");
    expect(formatPriceK(55000)).toBe("55k");
    expect(formatPriceK(null)).toBe("0k");
  });
});
