import { expect, test } from "vitest";
import { categorySchema, toFormValues, toPayload } from "./categorySchema";
import type { CategoryFormInput } from "./categorySchema";

const details = { name: "Tea", description: "Hot and iced", color: "#285430", isActive: false };

const errors = (changes: Partial<CategoryFormInput>): unknown[] =>
  categorySchema.safeParse({ ...details, ...changes }).error?.issues.map(({ path, message }) => [path[0], message]) ??
  [];

test("a category goes through the form unchanged", () => {
  const values = toFormValues({ _id: "category-1", ...details });
  expect(toPayload(categorySchema.parse(values), "edit")).toEqual(details);
});

test("a new category is active and has the first color", () => {
  expect(toFormValues(null)).toEqual({ name: "", description: "", color: "#b73e3e", isActive: true });
});

test("the name has 2 to 50 characters, without the spaces around it", () => {
  expect(errors({ name: "  " })).toEqual([["name", "Category name is required"]]);
  expect(errors({ name: " T " })).toEqual([["name", "Category name must be at least 2 characters"]]);
  expect(errors({ name: "Te" })).toEqual([]);
  expect(errors({ name: ` ${"a".repeat(50)} ` })).toEqual([]);
  expect(errors({ name: "a".repeat(51) })).toEqual([["name", "Category name must be 50 characters or fewer"]]);
});

test("the description has at most 200 characters", () => {
  expect(errors({ description: "a".repeat(200) })).toEqual([]);
  expect(errors({ description: "a".repeat(201) })).toEqual([
    ["description", "Description must be 200 characters or fewer"],
  ]);
});

test("a blank description is left out of a create, and cleared by an update", () => {
  const values = categorySchema.parse({ ...details, name: " Tea ", description: " " });
  expect(toPayload(values, "create")).toEqual({ name: "Tea", color: "#285430", isActive: false });
  expect(toPayload(values, "edit")).toEqual({ ...details, description: "" });
});
