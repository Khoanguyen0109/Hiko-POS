import { formatInTimeZone } from "date-fns-tz";

export const DEFAULT_STORE_TIMEZONE = "Asia/Ho_Chi_Minh";

export const DATE_STRING_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export type TrainingDayStatus = "locked" | "open" | "today" | "done";

const toUtcMilliseconds = (dateString: string): number => {
  const [year, month, day] = dateString.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
};

/** True for a real calendar date in `YYYY-MM-DD` form (rejects e.g. 2026-02-30). */
export function isValidDateString(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_STRING_PATTERN.test(value)) {
    return false;
  }
  return new Date(toUtcMilliseconds(value)).toISOString().slice(0, 10) === value;
}

export function addDaysToDateString(dateString: string, days: number): string {
  return new Date(toUtcMilliseconds(dateString) + days * MILLISECONDS_PER_DAY)
    .toISOString()
    .slice(0, 10);
}

/** Whole days from `earlier` to `later` (negative when `later` is before `earlier`). */
export function diffDateStrings(later: string, earlier: string): number {
  return Math.round((toUtcMilliseconds(later) - toUtcMilliseconds(earlier)) / MILLISECONDS_PER_DAY);
}

export function getStoreToday(timezone?: string | null, now: Date = new Date()): string {
  return formatInTimeZone(now, timezone || DEFAULT_STORE_TIMEZONE, "yyyy-MM-dd");
}

/** Day N falls on startDate + (N - 1) days; null when training has not started. */
export function getDayDate(startDate: string | null | undefined, dayNumber: number): string | null {
  if (!startDate) {
    return null;
  }
  return addDaysToDateString(startDate, dayNumber - 1);
}

export function isDayOpen(dayDate: string | null, today: string): boolean {
  if (!dayDate) {
    return false;
  }
  return today >= dayDate;
}

export function getDayStatus(params: {
  dayDate: string | null;
  today: string;
  totalItems: number;
  checkedItems: number;
}): TrainingDayStatus {
  const { dayDate, today, totalItems, checkedItems } = params;
  if (!isDayOpen(dayDate, today)) {
    return "locked";
  }
  if (totalItems > 0 && checkedItems >= totalItems) {
    return "done";
  }
  if (dayDate === today) {
    return "today";
  }
  return "open";
}

export function getCurrentDay(
  startDate: string | null | undefined,
  today: string,
  maxDayNumber: number
): number | null {
  if (!startDate) {
    return null;
  }
  const dayNumber = diffDateStrings(today, startDate) + 1;
  if (dayNumber < 1 || dayNumber > maxDayNumber) {
    return null;
  }
  return dayNumber;
}
