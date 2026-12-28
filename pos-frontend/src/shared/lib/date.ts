/**
 * Dates come in two kinds, and every function here takes exactly one of them:
 *
 * - An `Instant` is a moment in time, such as an ISO timestamp from the API. Functions that take
 *   one show it in Vietnam time, whatever timezone the device uses.
 * - A `CalendarDay` is a day without a time, as a "yyyy-MM-dd" string: week grids, date inputs,
 *   report ranges. It has no timezone, so no function here ever shifts it.
 *
 * `toCalendarDay` goes from an instant to its Vietnam day; `calendarDayToInstant` goes back.
 * Formatting functions return "" for missing or invalid input.
 */
import {
  addDays,
  addWeeks,
  eachDayOfInterval,
  endOfISOWeek,
  endOfMonth,
  endOfYear,
  format,
  getISOWeek,
  getISOWeekYear,
  isSameMonth,
  isValid,
  parseISO,
  startOfISOWeek,
  startOfMonth,
  startOfYear,
  subDays,
  subMonths,
  subWeeks,
  subYears,
} from "date-fns";
import { formatInTimeZone, fromZonedTime, getTimezoneOffset } from "date-fns-tz";

export const VIETNAM_TIMEZONE = "Asia/Ho_Chi_Minh";

export type Instant = Date | string | number;
export type CalendarDay = string;

export interface WeekInfo {
  year: number;
  week: number;
}

export interface DateRange {
  start: CalendarDay;
  end: CalendarDay;
}

export interface MonthGridDay {
  day: CalendarDay;
  inMonth: boolean;
}

const CALENDAR_DAY_FORMAT = "yyyy-MM-dd";
const CALENDAR_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const DATE_STYLES = {
  numeric: "d/M/yyyy", // 6/1/2027
  numericPadded: "dd/MM/yyyy", // 06/01/2027
  monthDay: "MMM d", // Jan 6
  monthDayYear: "MMM d, yyyy", // Jan 6, 2027
  longDate: "MMMM d, yyyy", // January 6, 2027
  longDatePadded: "MMMM dd, yyyy", // January 06, 2027
  weekdayMonthDay: "EEE, MMM d", // Wed, Jan 6
  weekdayMonthDayYear: "EEE, MMM d, yyyy", // Wed, Jan 6, 2027
  full: "EEEE, MMMM d, yyyy", // Wednesday, January 6, 2027
  weekdayShort: "EEE", // Wed
  weekdayLong: "EEEE", // Wednesday
  dayWeekday: "d EEE", // 6 Wed
  dayOfMonth: "d", // 6
  monthYear: "MMMM yyyy", // January 2027
  monthYearShort: "MMM yyyy", // Jan 2027
} as const;

export type DateStyle = keyof typeof DATE_STYLES;

export type DateTimeStyle = "numeric" | "long" | "timeFirst";

const LOCAL_STYLES = {
  date: { year: "numeric", month: "numeric", day: "numeric" }, // 1/6/2027 in American English
  dateTime: {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }, // 1/6/2027, 1:04:09 AM
  shortDateTime: { dateStyle: "short", timeStyle: "short" }, // 1/6/27, 1:04 AM
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

export type LocalStyle = keyof typeof LOCAL_STYLES;

const parseInstant = (instant: Instant | null | undefined): Date | null => {
  if (instant === null || instant === undefined || instant === "") return null;
  const date = new Date(instant);
  return isValid(date) ? date : null;
};

// Device-local midnight, so date-fns arithmetic and formatting stay on the same calendar day.
const parseCalendarDay = (day: CalendarDay | null | undefined): Date | null => {
  if (!day || !CALENDAR_DAY_PATTERN.test(day)) return null;
  const date = parseISO(day);
  return isValid(date) ? date : null;
};

const toDayString = (localDate: Date): CalendarDay => format(localDate, CALENDAR_DAY_FORMAT);

// formatInTimeZone goes through a device-local Date, which moves times inside the hour the device
// skips for daylight saving. Putting the Vietnam clock on a fixed winter day avoids that.
const formatVietnamClock = (date: Date, pattern: string): string => {
  const shifted = new Date(date.getTime() + getTimezoneOffset(VIETNAM_TIMEZONE, date));
  const clock = new Date(
    2000,
    0,
    1,
    shifted.getUTCHours(),
    shifted.getUTCMinutes(),
    shifted.getUTCSeconds()
  );
  return format(clock, pattern);
};

// ---- Instants, shown in Vietnam time ----

/** The Vietnam calendar day of an instant. A "yyyy-MM-dd" string comes back unchanged. */
export const toCalendarDay = (instant: Instant | null | undefined): CalendarDay => {
  const date = parseInstant(instant);
  return date ? formatInTimeZone(date, VIETNAM_TIMEZONE, CALENDAR_DAY_FORMAT) : "";
};

export const formatInstant = (instant: Instant | null | undefined, style: DateStyle): string =>
  formatCalendarDay(toCalendarDay(instant), style);

export const formatInstantDateTime = (
  instant: Instant | null | undefined,
  style: DateTimeStyle
): string => {
  const date = parseInstant(instant);
  if (!date) return "";

  switch (style) {
    case "numeric": // 06/01/2027 01:04
      return `${formatInstant(date, "numericPadded")} ${formatVietnamClock(date, "HH:mm")}`;
    case "long": // January 06, 2027 at 01:04:09 AM
      return `${formatInstant(date, "longDatePadded")} at ${formatVietnamClock(date, "hh:mm:ss a")}`;
    case "timeFirst": // 01:04:09 6/1/2027
      return `${formatVietnamClock(date, "HH:mm:ss")} ${formatInstant(date, "numeric")}`;
  }
};

/** In the date format of the device's language. Like every instant, it is in Vietnam time. */
export const formatInstantLocal = (instant: Instant | null | undefined, style: LocalStyle): string =>
  parseInstant(instant)?.toLocaleString(undefined, { ...LOCAL_STYLES[style], timeZone: VIETNAM_TIMEZONE }) ?? "";

/** Hour of the day in Vietnam, 0-23; NaN for invalid input. */
export const getVietnamHour = (instant: Instant | null | undefined): number => {
  const date = parseInstant(instant);
  return date ? Number(formatVietnamClock(date, "H")) : NaN;
};

/** Day of the week in Vietnam, 0 = Monday to 6 = Sunday; NaN for invalid input. */
export const getVietnamWeekdayIndex = (instant: Instant | null | undefined): number => {
  const date = parseInstant(instant);
  return date ? Number(formatInTimeZone(date, VIETNAM_TIMEZONE, "i")) - 1 : NaN;
};

/** Today's calendar day in Vietnam. */
export const getVietnamToday = (): CalendarDay => toCalendarDay(new Date());

// ---- Calendar days, never shifted ----

export const formatCalendarDay = (
  day: CalendarDay | null | undefined,
  style: DateStyle
): string => {
  const date = parseCalendarDay(day);
  return date ? format(date, DATE_STYLES[style]) : "";
};

/** Label for a month; `month` is 1-12, as the API sends it. */
export const formatCalendarMonth = (
  year: number,
  month: number,
  width: "long" | "short"
): string =>
  format(new Date(year, month - 1, 1), DATE_STYLES[width === "long" ? "monthYear" : "monthYearShort"]);

/** ISO timestamp for noon in Vietnam on the given day, for API fields that store an instant. */
export const calendarDayToInstant = (day: CalendarDay): string =>
  fromZonedTime(`${day}T12:00:00`, VIETNAM_TIMEZONE).toISOString();

/** ISO 8601 week; Jan 1-3 can belong to the last week of the previous year. */
export const getWeekInfo = (day: CalendarDay): WeekInfo => {
  const date = parseISO(day);
  return { year: getISOWeekYear(date), week: getISOWeek(date) };
};

export const getCurrentWeekInfo = (): WeekInfo => getWeekInfo(getVietnamToday());

/** The seven days of an ISO week, Monday first. */
export const getWeekDays = (year: number, week: number): CalendarDay[] => {
  // January 4 is always in ISO week 1.
  const monday = addWeeks(startOfISOWeek(new Date(year, 0, 4)), week - 1);
  return Array.from({ length: 7 }, (_, index) => toDayString(addDays(monday, index)));
};

export const navigateWeek = (year: number, week: number, direction: number): WeekInfo =>
  getWeekInfo(toDayString(addWeeks(parseISO(getWeekDays(year, week)[0]), direction)));

/** For example "Dec 28 - Jan 3". */
export const getWeekRangeLabel = (year: number, week: number): string => {
  const days = getWeekDays(year, week);
  return `${formatCalendarDay(days[0], "monthDay")} - ${formatCalendarDay(days[6], "monthDay")}`;
};

/** Full Monday-to-Sunday weeks covering the month that contains `day`. */
export const getMonthGridDays = (day: CalendarDay): MonthGridDay[] => {
  const month = parseISO(day);
  return eachDayOfInterval({
    start: startOfISOWeek(startOfMonth(month)),
    end: endOfISOWeek(endOfMonth(month)),
  }).map((date) => ({ day: toDayString(date), inMonth: isSameMonth(date, month) }));
};

/** Whether a shift ending at `endTime` ("HH:mm", Vietnam time) on `day` has ended. */
export const isShiftOver = (
  day: CalendarDay | null | undefined,
  endTime: string | null | undefined
): boolean => {
  if (!day || !endTime) return false;

  const now = new Date();
  const today = toCalendarDay(now);
  if (day !== today) return day < today;

  const [endHour, endMinute] = endTime.split(":").map(Number);
  const [hour, minute] = formatVietnamClock(now, "H:m").split(":").map(Number);
  return hour * 60 + minute >= endHour * 60 + endMinute;
};

/** Range for a report preset, ending today or earlier; unknown presets give today. */
export const getDateRangeByPeriod = (period: string): DateRange => {
  const today = parseISO(getVietnamToday());
  const range = (start: Date, end: Date): DateRange => ({
    start: toDayString(start),
    end: toDayString(end),
  });

  switch (period) {
    case "yesterday":
      return range(subDays(today, 1), subDays(today, 1));
    case "last7days":
      return range(subDays(today, 6), today);
    case "last30days":
      return range(subDays(today, 29), today);
    case "thisWeek":
      return range(startOfISOWeek(today), today);
    case "lastWeek": {
      const lastWeek = subWeeks(today, 1);
      return range(startOfISOWeek(lastWeek), endOfISOWeek(lastWeek));
    }
    case "thisMonth":
      return range(startOfMonth(today), today);
    case "lastMonth": {
      const lastMonth = subMonths(today, 1);
      return range(startOfMonth(lastMonth), endOfMonth(lastMonth));
    }
    case "thisYear":
      return range(startOfYear(today), today);
    case "lastYear": {
      const lastYear = subYears(today, 1);
      return range(startOfYear(lastYear), endOfYear(lastYear));
    }
    case "today":
    default:
      return range(today, today);
  }
};
