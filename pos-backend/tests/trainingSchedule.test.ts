import { describe, expect, it } from "@jest/globals";
import {
  addDaysToDateString,
  diffDateStrings,
  getCurrentDay,
  getDayDate,
  getDayStatus,
  getStoreToday,
  isDayOpen,
  isValidDateString,
} from "../utils/trainingSchedule.js";

describe("trainingSchedule date helpers", () => {
  it("adds days across month and year boundaries", () => {
    expect(addDaysToDateString("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDaysToDateString("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysToDateString("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDaysToDateString("2026-03-10", 0)).toBe("2026-03-10");
    expect(addDaysToDateString("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("diffs date strings in whole days", () => {
    expect(diffDateStrings("2026-03-10", "2026-03-10")).toBe(0);
    expect(diffDateStrings("2026-03-12", "2026-03-10")).toBe(2);
    expect(diffDateStrings("2026-03-08", "2026-03-10")).toBe(-2);
  });

  it("validates real YYYY-MM-DD dates", () => {
    expect(isValidDateString("2026-12-13")).toBe(true);
    expect(isValidDateString("2026-02-30")).toBe(false);
    expect(isValidDateString("2026-1-5")).toBe(false);
    expect(isValidDateString(null)).toBe(false);
  });

  it("computes store today in the store timezone", () => {
    const lateUtcEvening = new Date("2026-12-13T18:30:00Z");
    expect(getStoreToday("Asia/Ho_Chi_Minh", lateUtcEvening)).toBe("2026-12-14");
    expect(getStoreToday("UTC", lateUtcEvening)).toBe("2026-12-13");
    expect(getStoreToday(undefined, lateUtcEvening)).toBe("2026-12-14");
  });
});

describe("getDayDate / isDayOpen", () => {
  it("places day N on startDate + (N - 1)", () => {
    expect(getDayDate("2026-12-10", 1)).toBe("2026-12-10");
    expect(getDayDate("2026-12-10", 3)).toBe("2026-12-12");
  });

  it("returns null without a start date", () => {
    expect(getDayDate(null, 1)).toBeNull();
    expect(getDayDate(undefined, 2)).toBeNull();
  });

  it("opens a day on its date and keeps past days open", () => {
    expect(isDayOpen("2026-12-13", "2026-12-13")).toBe(true);
    expect(isDayOpen("2026-12-12", "2026-12-13")).toBe(true);
  });

  it("locks future days and days without a date", () => {
    expect(isDayOpen("2026-12-14", "2026-12-13")).toBe(false);
    expect(isDayOpen(null, "2026-12-13")).toBe(false);
  });
});

describe("getDayStatus", () => {
  const today = "2026-12-13";

  it("is locked before the day opens or without a start date", () => {
    expect(getDayStatus({ dayDate: "2026-12-14", today, totalItems: 2, checkedItems: 2 })).toBe("locked");
    expect(getDayStatus({ dayDate: null, today, totalItems: 2, checkedItems: 0 })).toBe("locked");
  });

  it("is done when every item is checked", () => {
    expect(getDayStatus({ dayDate: today, today, totalItems: 2, checkedItems: 2 })).toBe("done");
    expect(getDayStatus({ dayDate: "2026-12-10", today, totalItems: 1, checkedItems: 1 })).toBe("done");
  });

  it("is today on the current day while incomplete", () => {
    expect(getDayStatus({ dayDate: today, today, totalItems: 2, checkedItems: 1 })).toBe("today");
  });

  it("is open on past incomplete days", () => {
    expect(getDayStatus({ dayDate: "2026-12-12", today, totalItems: 2, checkedItems: 0 })).toBe("open");
  });

  it("is never done for a day with no items", () => {
    expect(getDayStatus({ dayDate: "2026-12-12", today, totalItems: 0, checkedItems: 0 })).toBe("open");
  });
});

describe("getCurrentDay", () => {
  it("returns the day number inside the plan", () => {
    expect(getCurrentDay("2026-12-13", "2026-12-13", 5)).toBe(1);
    expect(getCurrentDay("2026-12-10", "2026-12-13", 5)).toBe(4);
    expect(getCurrentDay("2026-12-09", "2026-12-13", 5)).toBe(5);
  });

  it("returns null before start, after the last day, or without a start date", () => {
    expect(getCurrentDay("2026-12-14", "2026-12-13", 5)).toBeNull();
    expect(getCurrentDay("2026-12-08", "2026-12-13", 5)).toBeNull();
    expect(getCurrentDay(null, "2026-12-13", 5)).toBeNull();
    expect(getCurrentDay("2026-12-13", "2026-12-13", 0)).toBeNull();
  });
});
