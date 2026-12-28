import { describe, expect, test } from "vitest";
import {
  EXTRA_WORK_TYPE,
  EXTRA_WORK_TYPE_LABEL,
  SCHEDULE_VIEW_MODE,
  SCHEDULE_VIEW_MODE_LABEL,
} from "@/constants/schedule";
import { toOptions } from "@/shared/lib/options";

describe("extra work types", () => {
  test("match the values the backend stores", () => {
    expect(EXTRA_WORK_TYPE).toEqual({
      OVERTIME: "overtime",
      EXTRA_SHIFT: "extra_shift",
      EMERGENCY: "emergency",
      TRAINING: "training",
      EVENT: "event",
      OTHER: "other",
    });
  });

  test("keep the order and wording of the existing select", () => {
    expect(toOptions(EXTRA_WORK_TYPE_LABEL)).toEqual([
      { value: "overtime", label: "Overtime" },
      { value: "extra_shift", label: "Extra Shift" },
      { value: "emergency", label: "Emergency" },
      { value: "training", label: "Training" },
      { value: "event", label: "Special Event" },
      { value: "other", label: "Other" },
    ]);
  });
});

describe("schedule view modes", () => {
  test("keep the order and wording of the view switcher", () => {
    expect(SCHEDULE_VIEW_MODE).toEqual({
      COMPACT: "compact",
      FULL_WEEK: "fullWeek",
      CALENDAR: "calendar",
    });
    expect(toOptions(SCHEDULE_VIEW_MODE_LABEL)).toEqual([
      { value: "compact", label: "Compact" },
      { value: "fullWeek", label: "Full week" },
      { value: "calendar", label: "Calendar" },
    ]);
  });
});
