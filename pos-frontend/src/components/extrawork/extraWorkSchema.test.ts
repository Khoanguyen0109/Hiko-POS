import { expect, test } from "vitest";
import type { Member } from "@/types/member";
import { canWorkIn, extraWorkSchema, toFormValues, toPayload } from "./extraWorkSchema";
import type { ExtraWorkFormInput } from "./extraWorkSchema";

const member = {
  _id: "m1",
  role: "User",
  isActive: true,
  salary: 25000,
  assignedStores: [
    { _id: "s1", isActive: true },
    { _id: "s2", isActive: false },
  ],
} as Member;
const start = { ...toFormValues({ member, memberId: "m1", storeId: "s1", date: "2026-12-24" }), durationHours: "2.5" };

const errors = (changes: Partial<ExtraWorkFormInput>): unknown[] =>
  extraWorkSchema.safeParse({ ...start, ...changes }).error?.issues.map(({ path, message }) => [path[0], message]) ?? [];

test("a moment late in the evening UTC is the next day in Vietnam", () => {
  expect(toFormValues({ date: "2026-12-24T18:00:00.000Z" }).date).toBe("2026-12-25");
});

test("sends numbers, and no rate when it is empty", () => {
  expect(toPayload(extraWorkSchema.parse(start))).toMatchObject({ durationHours: 2.5, hourlyRate: 25000 });
  expect(toPayload(extraWorkSchema.parse({ ...start, hourlyRate: "0" })).hourlyRate).toBe(0);
  expect(toPayload(extraWorkSchema.parse({ ...start, hourlyRate: "" }))).not.toHaveProperty("hourlyRate");
});

test("needs a member, a store, a date and a duration", () => {
  expect(errors({ memberId: "", storeId: "", date: "", durationHours: "" })).toEqual([
    ["memberId", "Select a member"],
    ["storeId", "Select a store"],
    ["date", "Enter a date"],
    ["durationHours", "Enter a duration"],
  ]);
});

test("a duration can be 0 or negative, a rate cannot be negative, and both have two decimals", () => {
  expect(errors({ durationHours: "0" })).toEqual([]);
  expect(errors({ durationHours: "-1.25" })).toEqual([]);
  expect(errors({ durationHours: "1.255", hourlyRate: "-1" })).toEqual([
    ["durationHours", "Duration can have at most 2 decimals"],
    ["hourlyRate", "Hourly rate cannot be negative"],
  ]);
  expect(errors({ hourlyRate: "0.001" })).toEqual([["hourlyRate", "Hourly rate can have at most 2 decimals"]]);
});

test("only active members of the store can work there, and never an admin", () => {
  expect(canWorkIn(member, "s1")).toBe(true);
  expect(canWorkIn(member, "s2")).toBe(false);
  expect(canWorkIn(member, "")).toBe(true);
  expect(canWorkIn({ ...member, role: "Admin" }, "s1")).toBe(false);
  expect(canWorkIn({ ...member, isActive: false }, "s1")).toBe(false);
});
