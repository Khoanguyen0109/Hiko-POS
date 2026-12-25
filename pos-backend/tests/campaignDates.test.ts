import { describe, expect, test } from "@jest/globals";
import { parseCampaignDate } from "../utils/campaignDates.js";

describe("parseCampaignDate", () => {
  test("starts at midnight in Vietnam", () => {
    expect(parseCampaignDate("2026-12-31", "start")?.toISOString()).toBe(
      "2026-12-30T17:00:00.000Z"
    );
  });

  test("ends at the last millisecond of the day in Vietnam", () => {
    expect(parseCampaignDate("2026-12-31", "end")?.toISOString()).toBe(
      "2026-12-31T16:59:59.999Z"
    );
  });

  test("keeps exact timestamps", () => {
    const timestamp = "2026-12-31T03:00:00.000Z";
    expect(parseCampaignDate(timestamp, "end")?.toISOString()).toBe(timestamp);
  });

  test("handles empty and invalid values", () => {
    expect(parseCampaignDate("", "start")).toBeUndefined();
    expect(parseCampaignDate(null, "end")).toBeUndefined();
    expect(() => parseCampaignDate("nope", "start")).toThrow("Invalid date value");
  });
});
