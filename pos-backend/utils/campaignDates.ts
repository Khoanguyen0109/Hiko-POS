import createHttpError from "http-errors";
import { getEndOfDayVietnam, getStartOfDayVietnam } from "./dateUtils.js";

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Date-only input covers the full Vietnam day; exact timestamps are kept. */
export function parseCampaignDate(
  value: Date | string | null | undefined,
  boundary: "start" | "end"
): Date | undefined {
  if (value == null || value === "") return undefined;

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw createHttpError(400, "Invalid date value");
  }

  if (typeof value === "string" && DATE_ONLY_PATTERN.test(value)) {
    return boundary === "start" ? getStartOfDayVietnam(date) : getEndOfDayVietnam(date);
  }
  return date;
}
