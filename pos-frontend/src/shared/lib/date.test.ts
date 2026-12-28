import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  calendarDayToInstant,
  formatCalendarDay,
  formatCalendarMonth,
  formatInstant,
  formatInstantDateTime,
  formatInstantLocal,
  getCurrentWeekInfo,
  getDateRangeByPeriod,
  getMonthGridDays,
  getVietnamHour,
  getVietnamToday,
  getVietnamWeekdayIndex,
  getWeekDays,
  getWeekInfo,
  getWeekRangeLabel,
  isShiftOver,
  navigateWeek,
  toCalendarDay,
  type DateStyle,
} from "@/shared/lib/date";

const DEVICE_TIMEZONES = [
  ["Asia/Ho_Chi_Minh", -420],
  ["Asia/Tokyo", -540],
  ["America/New_York", 300],
] as const;

const setNow = (instant: string): void => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(instant));
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe.each(DEVICE_TIMEZONES)("on a device set to %s", (timezone, winterOffset) => {
  beforeEach(() => {
    vi.stubEnv("TZ", timezone);
  });

  test("the timezone change took effect", () => {
    expect(new Date("2027-01-01T00:00:00.000Z").getTimezoneOffset()).toBe(winterOffset);
  });

  describe("instants are shown in Vietnam time", () => {
    const instant = "2027-01-05T18:04:09.000Z"; // 01:04:09 on Wednesday Jan 6 in Vietnam

    test.each<[DateStyle, string]>([
      ["numeric", "6/1/2027"],
      ["numericPadded", "06/01/2027"],
      ["monthDay", "Jan 6"],
      ["monthDayYear", "Jan 6, 2027"],
      ["longDate", "January 6, 2027"],
      ["longDatePadded", "January 06, 2027"],
      ["weekdayMonthDay", "Wed, Jan 6"],
      ["weekdayMonthDayYear", "Wed, Jan 6, 2027"],
      ["full", "Wednesday, January 6, 2027"],
      ["weekdayShort", "Wed"],
      ["weekdayLong", "Wednesday"],
      ["dayWeekday", "6 Wed"],
      ["dayOfMonth", "6"],
    ])("formatInstant %s", (style, expected) => {
      expect(formatInstant(instant, style)).toBe(expected);
      expect(formatInstant(new Date(instant), style)).toBe(expected);
    });

    test("formatInstantDateTime", () => {
      expect(formatInstantDateTime(instant, "numeric")).toBe("06/01/2027 01:04");
      expect(formatInstantDateTime(instant, "long")).toBe("January 06, 2027 at 01:04:09 AM");
      expect(formatInstantDateTime(instant, "timeFirst")).toBe("01:04:09 6/1/2027");
      expect(formatInstantDateTime("2027-01-05T05:00:00.000Z", "long")).toBe(
        "January 05, 2027 at 12:00:00 PM"
      );
    });

    test.each([
      ["date", {}],
      ["dateTime", { hour: "numeric", minute: "numeric", second: "numeric" }],
    ] as const)("formatInstantLocal %s looks like the browser's own format", (style, time) => {
      const clock = new Date("2027-01-06T01:04:09.000Z");
      const day = { year: "numeric", month: "numeric", day: "numeric" } as const;
      expect(formatInstantLocal(instant, style)).toBe(
        clock.toLocaleString(undefined, { ...day, ...time, timeZone: "UTC" })
      );
    });

    test("a Vietnam time that the device clock skips is not moved", () => {
      // 02:30 on Mar 8 in Vietnam; New York jumps from 02:00 to 03:00 that day.
      const skipped = "2026-03-07T19:30:00.000Z";
      expect(formatInstantDateTime(skipped, "numeric")).toBe("08/03/2026 02:30");
      expect(getVietnamHour(skipped)).toBe(2);
    });

    test("toCalendarDay gives the Vietnam day and keeps date-only strings", () => {
      expect(toCalendarDay("2026-12-30T16:59:59.999Z")).toBe("2026-12-30");
      expect(toCalendarDay("2026-12-30T17:00:00.000Z")).toBe("2026-12-31");
      expect(toCalendarDay("2026-12-31")).toBe("2026-12-31");
    });

    test("hour and weekday", () => {
      expect(getVietnamHour(instant)).toBe(1);
      expect(getVietnamWeekdayIndex(instant)).toBe(2);
      expect(getVietnamWeekdayIndex("2027-01-02T18:00:00.000Z")).toBe(6); // Sunday in Vietnam
      expect(getVietnamWeekdayIndex("2027-01-03T18:00:00.000Z")).toBe(0); // Monday in Vietnam
    });
  });

  test.each([undefined, null, "", "not a date"])("missing or invalid input %j", (value) => {
    expect(toCalendarDay(value)).toBe("");
    expect(formatInstant(value, "numeric")).toBe("");
    expect(formatInstantDateTime(value, "numeric")).toBe("");
    expect(formatInstantLocal(value, "date")).toBe("");
    expect(formatCalendarDay(value, "numeric")).toBe("");
    expect(getVietnamHour(value)).toBeNaN();
    expect(getVietnamWeekdayIndex(value)).toBeNaN();
  });

  describe("calendar days never shift", () => {
    test("formatCalendarDay", () => {
      expect(formatCalendarDay("2026-12-31", "numeric")).toBe("31/12/2026");
      expect(formatCalendarDay("2026-12-31", "full")).toBe("Thursday, December 31, 2026");
      expect(formatCalendarDay("2027-01-01", "dayWeekday")).toBe("1 Fri");
    });

    test("formatCalendarDay rejects timestamps, which are instants", () => {
      expect(formatCalendarDay("2026-12-31T17:00:00.000Z", "numeric")).toBe("");
    });

    test("formatCalendarMonth", () => {
      expect(formatCalendarMonth(2026, 12, "long")).toBe("December 2026");
      expect(formatCalendarMonth(2027, 1, "short")).toBe("Jan 2027");
    });

    test("calendarDayToInstant gives noon in Vietnam", () => {
      expect(calendarDayToInstant("2026-12-31")).toBe("2026-12-31T05:00:00.000Z");
    });

    test("month grid runs from Monday to Sunday", () => {
      const days = getMonthGridDays("2027-01-18");
      expect(days).toHaveLength(35);
      expect(days[0]).toEqual({ day: "2026-12-28", inMonth: false });
      expect(days[4]).toEqual({ day: "2027-01-01", inMonth: true });
      expect(days[34]).toEqual({ day: "2027-01-31", inMonth: true });
      expect(getMonthGridDays("2026-12-28").at(-1)).toEqual({ day: "2027-01-03", inMonth: false });
      // March contains the New York clock change.
      expect(new Set(getMonthGridDays("2026-03-01").map(({ day }) => day)).size).toBe(42);
    });
  });

  describe("ISO weeks", () => {
    test("Thursday decides the year", () => {
      expect(getWeekInfo("2025-12-29")).toEqual({ year: 2026, week: 1 });
      expect(getWeekInfo("2026-12-28")).toEqual({ year: 2026, week: 53 });
      expect(getWeekInfo("2027-01-01")).toEqual({ year: 2026, week: 53 });
      expect(getWeekInfo("2027-01-02")).toEqual({ year: 2026, week: 53 });
      expect(getWeekInfo("2027-01-03")).toEqual({ year: 2026, week: 53 });
      expect(getWeekInfo("2027-01-04")).toEqual({ year: 2027, week: 1 });
    });

    test("week 53 of 2026 covers Dec 28 to Jan 3", () => {
      expect(getWeekDays(2026, 53)).toEqual([
        "2026-12-28",
        "2026-12-29",
        "2026-12-30",
        "2026-12-31",
        "2027-01-01",
        "2027-01-02",
        "2027-01-03",
      ]);
      expect(getWeekRangeLabel(2026, 53)).toBe("Dec 28 - Jan 3");
    });

    test("navigateWeek visits week 53 only in 53-week years", () => {
      expect(navigateWeek(2026, 52, 1)).toEqual({ year: 2026, week: 53 });
      expect(navigateWeek(2026, 53, 1)).toEqual({ year: 2027, week: 1 });
      expect(navigateWeek(2027, 1, -1)).toEqual({ year: 2026, week: 53 });
      expect(navigateWeek(2025, 52, 1)).toEqual({ year: 2026, week: 1 });
      expect(navigateWeek(2026, 1, -1)).toEqual({ year: 2025, week: 52 });
    });

    test("the current week follows the Vietnam day", () => {
      setNow("2027-01-03T16:59:00.000Z"); // Sunday 23:59 in Vietnam
      expect(getCurrentWeekInfo()).toEqual({ year: 2026, week: 53 });
      setNow("2027-01-03T17:00:00.000Z"); // Monday 00:00 in Vietnam
      expect(getCurrentWeekInfo()).toEqual({ year: 2027, week: 1 });
    });
  });

  test("getVietnamToday returns the Vietnam date before 7:00 AM", () => {
    setNow("2026-12-24T18:00:00.000Z"); // 01:00 on Dec 25 in Vietnam
    expect(getVietnamToday()).toBe("2026-12-25");
  });

  test("isShiftOver compares with the Vietnam clock", () => {
    setNow("2027-01-02T18:30:00.000Z"); // 01:30 on Jan 3 in Vietnam
    expect(isShiftOver("2027-01-02", "23:00")).toBe(true);
    expect(isShiftOver("2027-01-03", "01:30")).toBe(true);
    expect(isShiftOver("2027-01-03", "1:30")).toBe(true);
    expect(isShiftOver("2027-01-03", "01:31")).toBe(false);
    expect(isShiftOver("2027-01-03", "9:00")).toBe(false);
    expect(isShiftOver("2027-01-04", "00:00")).toBe(false);
    expect(isShiftOver("", "10:00")).toBe(false);
    expect(isShiftOver("2027-01-02", undefined)).toBe(false);
  });

  describe("getDateRangeByPeriod", () => {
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
      ["unknown", "2026-12-26", "2026-12-26"],
    ])("%s on a Saturday", (period, start, end) => {
      setNow("2026-12-26T05:00:00.000Z");
      expect(getDateRangeByPeriod(period)).toEqual({ start, end });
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
    ])("%s on a Sunday, before 7:00 AM", (period, start, end) => {
      setNow("2027-01-02T18:30:00.000Z");
      expect(getDateRangeByPeriod(period)).toEqual({ start, end });
    });
  });
});

describe("same text as the browser formatting it replaces, on a Vietnam device", () => {
  const instants = Array.from({ length: 12 }, (_, month) =>
    new Date(Date.UTC(2026, month, 3 + month, month * 2, 5, 9)).toISOString()
  );

  const replacements: [DateStyle, string, Intl.DateTimeFormatOptions][] = [
    ["numeric", "vi-VN", {}],
    ["monthDay", "en-US", { month: "short", day: "numeric" }],
    ["monthDayYear", "en-US", { year: "numeric", month: "short", day: "numeric" }],
    ["longDate", "en-US", { year: "numeric", month: "long", day: "numeric" }],
    ["weekdayMonthDay", "en-US", { weekday: "short", month: "short", day: "numeric" }],
    [
      "weekdayMonthDayYear",
      "en-US",
      { weekday: "short", month: "short", day: "numeric", year: "numeric" },
    ],
    ["full", "en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" }],
    ["weekdayShort", "en-US", { weekday: "short" }],
    ["weekdayLong", "en-US", { weekday: "long" }],
    ["dayWeekday", "en-US", { weekday: "short", day: "numeric" }],
    ["monthYear", "en-US", { year: "numeric", month: "long" }],
    ["monthYearShort", "en-US", { year: "numeric", month: "short" }],
  ];

  beforeEach(() => {
    vi.stubEnv("TZ", "Asia/Ho_Chi_Minh");
  });

  test.each(replacements)("%s", (style, locale, options) => {
    for (const instant of instants) {
      expect(formatInstant(instant, style)).toBe(
        new Date(instant).toLocaleDateString(locale, options)
      );
    }
  });

  test("date with time", () => {
    for (const instant of instants) {
      expect(formatInstantDateTime(instant, "timeFirst")).toBe(
        new Date(instant).toLocaleString("vi-VN")
      );
      expect(formatInstantDateTime(instant, "long")).toBe(
        new Date(instant).toLocaleString("en-US", {
          month: "long",
          day: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        })
      );
    }
  });
});
