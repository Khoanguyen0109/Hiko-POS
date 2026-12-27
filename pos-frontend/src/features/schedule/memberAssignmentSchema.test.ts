import { expect, test } from "vitest";
import { hasSameMembers, toFormValues, toNewSchedule } from "./memberAssignmentSchema";

test("reads the members of a shift, populated or not", () => {
  expect(toFormValues({ date: "2026-12-27", assignedMembers: [{ member: "m1" }, { member: { _id: "m2" } }] })).toEqual({
    memberIds: ["m1", "m2"],
  });
  expect(toFormValues(null)).toEqual({ memberIds: [] });
});

test("compares members without their order", () => {
  expect(hasSameMembers(["m1", "m2"], ["m2", "m1"])).toBe(true);
  expect(hasSameMembers(["m1"], ["m2"])).toBe(false);
  expect(hasSameMembers(["m1"], [])).toBe(false);
});

test("plans a shift in its ISO week, and keeps a given week", () => {
  const values = { memberIds: ["m1"] };
  expect(toNewSchedule(values, { date: "2027-01-02" }, "t1")).toEqual({
    date: "2027-01-02",
    shiftTemplateId: "t1",
    memberIds: ["m1"],
    year: 2026,
    weekNumber: 53,
  });
  expect(toNewSchedule(values, { date: "2027-01-02", year: 2027, weekNumber: 1 }, "t1")).toMatchObject({
    year: 2027,
    weekNumber: 1,
  });
});
