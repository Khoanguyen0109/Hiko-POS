import { expect, test } from "vitest";
import { BRAND_PRIMARY } from "@/constants/colors";
import { shiftTemplateSchema, toFormValues, toPayload } from "./shiftTemplateSchema";
import type { ShiftTemplateFormInput } from "./shiftTemplateSchema";

const details = {
  name: "Morning Shift",
  shortName: "MORNING",
  startTime: "07:00",
  endTime: "12:30",
  color: "#FF6B6B",
  description: "Opens the store",
};

const errors = (changes: Partial<ShiftTemplateFormInput>): unknown[] =>
  shiftTemplateSchema.safeParse({ ...details, ...changes }).error?.issues.map(({ path, message }) => [path[0], message]) ??
  [];

test("a template goes through the form unchanged", () => {
  const template = { _id: "template-1", ...details, isActive: true };
  expect(toPayload(shiftTemplateSchema.parse(toFormValues(template)), "edit")).toEqual(details);
});

test("a new template has the brand color, and needs names and times", () => {
  expect(toFormValues(null).color).toBe(BRAND_PRIMARY);
  expect(errors(toFormValues(null))).toEqual([
    ["name", "Name is required"],
    ["shortName", "Short name is required"],
    ["startTime", "Start time is required"],
    ["endTime", "End time is required"],
  ]);
  expect(errors({ name: " ", shortName: " " })).toHaveLength(2);
});

test("a shift ends after it starts", () => {
  const error = [["endTime", "End time must be after start time"]];
  expect(errors({ endTime: "07:00" })).toEqual(error);
  expect(errors({ endTime: "06:59" })).toEqual(error);
  expect(errors({ endTime: "07:01" })).toEqual([]);
  expect(errors({ startTime: "7:00", endTime: "12:30" })).toEqual([]);
});

test("the order of the times is also checked while a name is missing", () => {
  expect(errors({ name: "", endTime: "06:00" })).toEqual([
    ["name", "Name is required"],
    ["endTime", "End time must be after start time"],
  ]);
});

test("an empty description is left out of a create, and cleared by an update", () => {
  const values = shiftTemplateSchema.parse({ ...details, description: "" });
  expect(toPayload(values, "create")).not.toHaveProperty("description");
  expect(toPayload(values, "edit")).toEqual({ ...details, description: "" });
});
